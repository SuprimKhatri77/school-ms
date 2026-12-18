package admissions

import (
	"context"
	"net/http"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

func staffPath(id string) string { return "/admin/applications/" + id }

// reviewSetup is an open round with one submitted application.
type reviewSetup struct {
	admin     db.User
	applicant db.User
	level     db.ProgramLevel
	year      db.AcademicYear
	round     roundDetail
	app       applicationDetail
}

func (e *testEnv) reviewSetup(base int) reviewSetup {
	e.t.Helper()
	admin := e.user(constants.RoleAdmin)
	_, levels := e.program("year", 2)
	year := e.year(base)
	round := e.openRound(admin, levels[0], year, standardFields())
	applicant := e.user()
	app := e.submitted(applicant, round)
	return reviewSetup{admin: admin, applicant: applicant, level: levels[0], year: year, round: round, app: app}
}

// section makes a section of the level and year, with a capacity when given.
func (e *testEnv) section(level db.ProgramLevel, year db.AcademicYear, capacity int32) db.Section {
	e.t.Helper()
	section, err := e.q.CreateSection(context.Background(), db.CreateSectionParams{
		ProgramLevelID: level.ID,
		AcademicYearID: year.ID,
		Name:           unique("S"),
		Capacity:       pgtype.Int4{Int32: capacity, Valid: capacity > 0},
	})
	require.NoError(e.t, err)
	return section
}

func (e *testEnv) staffDetail(admin db.User, id string) staffApplicationDetail {
	e.t.Helper()
	res := e.call(http.MethodGet, staffPath(id), nil, admin)
	requireStatus(e.t, res, http.StatusOK)
	return decodeData[staffApplicationDetail](e.t, res)
}

func (e *testEnv) accept(admin db.User, id string, body map[string]any) result {
	return e.call(http.MethodPost, staffPath(id)+"/accept", body, admin)
}

func (e *testEnv) decide(admin db.User, id, decision string) result {
	return e.call(http.MethodPost, staffPath(id)+"/decision", map[string]any{"decision": decision}, admin)
}

func TestStaffQueue(t *testing.T) {
	e := newTestEnv(t)
	s := e.reviewSetup(4400)
	other := e.openRound(s.admin, s.level, e.year(4401), standardFields())
	second := e.submitted(e.user(), other)
	draft := e.start(e.user(), s.round.ID)
	requireStatus(t, e.decide(s.admin, second.ID, statusShortlisted), http.StatusOK)

	list := func(query string) ([]staffApplicationSummary, result) {
		res := e.call(http.MethodGet, "/admin/applications"+query, nil, s.admin)
		requireStatus(t, res, http.StatusOK)
		return decodeData[[]staffApplicationSummary](t, res), res
	}
	ids := func(items []staffApplicationSummary) []string {
		out := []string{}
		for _, item := range items {
			out = append(out, item.ID)
		}
		return out
	}

	t.Run("filters by round and leaves drafts out", func(t *testing.T) {
		items, _ := list("?round_id=" + s.round.ID)
		require.Equal(t, []string{s.app.ID}, ids(items))
		assert.NotContains(t, ids(items), draft.ID)
		item := items[0]
		assert.Equal(t, s.applicant.Email, item.Applicant.Email)
		assert.Equal(t, s.round.Title, item.Round.Name)
		assert.Equal(t, "Sam Lovelace", *item.StudentName)
	})

	t.Run("filters by status", func(t *testing.T) {
		items, _ := list("?status=shortlisted&round_id=" + other.ID)
		require.Equal(t, []string{second.ID}, ids(items))
		items, _ = list("?status=submitted&round_id=" + other.ID)
		assert.Empty(t, items)
	})

	t.Run("rejects a draft filter and bad IDs", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, "/admin/applications?status=draft", nil, s.admin), http.StatusBadRequest)
		requireStatus(t, e.call(http.MethodGet, "/admin/applications?round_id=nope", nil, s.admin), http.StatusBadRequest)
	})

	t.Run("pages", func(t *testing.T) {
		_, res := list("?round_id=" + s.round.ID + "&limit=1")
		assert.Contains(t, res.Raw, `"total":1`)
	})
}

func TestStaffApplicationDetail(t *testing.T) {
	e := newTestEnv(t)
	s := e.reviewSetup(4410)

	detail := e.staffDetail(s.admin, s.app.ID)
	assert.Equal(t, statusSubmitted, detail.Status)
	assert.Equal(t, staffPerson{Name: s.applicant.Name, Email: s.applicant.Email}, detail.Applicant)
	assert.Equal(t, "Sunrise School", detail.Answers[fieldID(s.round, "Previous school")])
	require.Len(t, detail.Documents, 1)
	require.NotNil(t, detail.Documents[0].File)
	assert.Equal(t, "birth.pdf", detail.Documents[0].File.FileName)
	assert.Equal(t, []string{statusShortlisted, statusWaitlisted, statusRejected, statusAccepted}, detail.Decisions)
	assert.Equal(t, levelID(s.level), detail.Round.Level.ID)
	assert.Equal(t, id(s.year), detail.Round.Year.ID)
	assert.Nil(t, detail.Round.Term)
	assert.Nil(t, detail.Enrollment)
	require.Len(t, detail.Events, 1)
	assert.Equal(t, "submitted", detail.Events[0].Action)
	assert.Equal(t, s.applicant.Name, *detail.Events[0].ActorName)
	assert.NotContains(t, e.call(http.MethodGet, staffPath(s.app.ID), nil, s.admin).Raw, "storage_key")

	t.Run("a draft is the applicant's own", func(t *testing.T) {
		draft := e.start(e.user(), s.round.ID)
		requireStatus(t, e.call(http.MethodGet, staffPath(draft.ID), nil, s.admin), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodPost, staffPath(draft.ID)+"/notes", map[string]any{"note": "x"}, s.admin), http.StatusNotFound)
		requireStatus(t, e.decide(s.admin, draft.ID, statusRejected), http.StatusNotFound)
	})

	t.Run("unknown and malformed IDs", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, staffPath(missingID), nil, s.admin), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodGet, staffPath("nope"), nil, s.admin), http.StatusBadRequest)
	})
}

func TestStaffDocumentLink(t *testing.T) {
	e := newTestEnv(t)
	s := e.reviewSetup(4420)
	documentID := s.round.Documents[0].ID
	path := staffPath(s.app.ID) + "/documents/" + documentID + "/link"

	res := e.call(http.MethodGet, path, nil, s.admin)
	requireStatus(t, res, http.StatusOK)
	link := decodeData[uploads.Link](t, res)
	assert.Contains(t, link.URL, e.storageKey(s.app.ID, documentID))

	draft := e.start(e.user(), s.round.ID)
	requireStatus(t, e.upload(e.applicantOf(draft.ID), draft.ID, documentID, "b.pdf", samplePDF), http.StatusOK)
	requireStatus(t, e.call(http.MethodGet, staffPath(draft.ID)+"/documents/"+documentID+"/link", nil, s.admin), http.StatusNotFound)
	requireStatus(t, e.call(http.MethodGet, staffPath(s.app.ID)+"/documents/"+missingID+"/link", nil, s.admin), http.StatusNotFound)

	e.noFiles = true
	requireStatus(t, e.call(http.MethodGet, path, nil, s.admin), http.StatusServiceUnavailable, constants.StorageUnavailable)
}

// applicantOf loads the account an application belongs to.
func (e *testEnv) applicantOf(appID string) db.User {
	e.t.Helper()
	var userID pgtype.UUID
	require.NoError(e.t, e.tx.QueryRow(context.Background(), "SELECT applicant_id FROM applications WHERE id = $1", appID).Scan(&userID))
	user, err := e.q.GetUserByID(context.Background(), userID)
	require.NoError(e.t, err)
	return user
}

func TestAddNote(t *testing.T) {
	e := newTestEnv(t)
	s := e.reviewSetup(4430)

	res := e.call(http.MethodPost, staffPath(s.app.ID)+"/notes", map[string]any{"note": "  Called the guardian.  "}, s.admin)
	requireStatus(t, res, http.StatusCreated)
	detail := decodeData[staffApplicationDetail](t, res)
	last := detail.Events[len(detail.Events)-1]
	assert.Equal(t, "note", last.Action)
	assert.Equal(t, "Called the guardian.", *last.Note)
	assert.Equal(t, s.admin.Name, *last.ActorName)
	assert.Equal(t, statusSubmitted, detail.Status, "a note changes nothing else")

	res = e.call(http.MethodPost, staffPath(s.app.ID)+"/notes", map[string]any{"note": "   "}, s.admin)
	requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	assert.Contains(t, fieldErrorPaths(res), "note")
	requireStatus(t, e.call(http.MethodPost, staffPath(s.app.ID)+"/notes", map[string]any{"note": strings.Repeat("a", 2001)}, s.admin), http.StatusBadRequest)

	// The applicant sees the steps, never the notes.
	mine := e.call(http.MethodGet, applicationPath(s.app.ID), nil, s.applicant)
	requireStatus(t, mine, http.StatusOK)
	assert.NotContains(t, mine.Raw, "Called the guardian")
	assert.Len(t, decodeData[applicationDetail](t, mine).Events, 1)
}

func TestDecideApplication(t *testing.T) {
	e := newTestEnv(t)
	s := e.reviewSetup(4440)

	res := e.call(http.MethodPost, staffPath(s.app.ID)+"/decision",
		map[string]any{"decision": statusShortlisted, "note": "Strong interview"}, s.admin)
	requireStatus(t, res, http.StatusOK)
	detail := decodeData[staffApplicationDetail](t, res)
	assert.Equal(t, statusShortlisted, detail.Status)
	assert.Nil(t, detail.DecidedAt, "shortlisting isn't final")
	assert.Equal(t, []string{statusWaitlisted, statusRejected, statusAccepted}, detail.Decisions)
	last := detail.Events[len(detail.Events)-1]
	assert.Equal(t, statusShortlisted, last.Action)
	assert.Equal(t, "Strong interview", *last.Note)

	require.Len(t, e.mailer.sent, 2, "the submit confirmation, then the decision")
	msg := e.mailer.sent[1]
	assert.Equal(t, s.applicant.Email, msg.To)
	assert.Contains(t, msg.Subject, "shortlisted")
	assert.Contains(t, msg.Text, testFrontendURL+"/apply/"+s.app.ID)
	assert.NotContains(t, msg.Text, "Strong interview", "notes are for staff")

	// The applicant sees where it stands, without the note.
	mine := decodeData[applicationDetail](t, e.call(http.MethodGet, applicationPath(s.app.ID), nil, s.applicant))
	assert.Equal(t, statusShortlisted, mine.Status)
	assert.Equal(t, statusShortlisted, mine.Events[len(mine.Events)-1].Action)

	t.Run("the same decision twice", func(t *testing.T) {
		res := e.decide(s.admin, s.app.ID, statusShortlisted)
		requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		assert.Contains(t, res.Body.Message, "already shortlisted")
	})

	t.Run("waitlisted, then rejected, is final", func(t *testing.T) {
		requireStatus(t, e.decide(s.admin, s.app.ID, statusWaitlisted), http.StatusOK)
		res := e.decide(s.admin, s.app.ID, statusRejected)
		requireStatus(t, res, http.StatusOK)
		detail := decodeData[staffApplicationDetail](t, res)
		assert.NotNil(t, detail.DecidedAt)
		assert.Empty(t, detail.Decisions)
		assert.False(t, decodeData[applicationDetail](t, e.call(http.MethodGet, applicationPath(s.app.ID), nil, s.applicant)).Withdrawable)

		res = e.decide(s.admin, s.app.ID, statusShortlisted)
		requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		assert.Contains(t, res.Body.Message, "final decision")
		section := e.section(s.level, s.year, 0)
		requireStatus(t, e.accept(s.admin, s.app.ID, map[string]any{"section_id": utils.UUIDText(section.ID)}),
			http.StatusConflict, constants.ApplicationLocked)
	})

	t.Run("a withdrawn application", func(t *testing.T) {
		app := e.submitted(e.user(), s.round)
		requireStatus(t, e.call(http.MethodPost, applicationPath(app.ID)+"/withdraw", nil, e.applicantOf(app.ID)), http.StatusOK)
		res := e.decide(s.admin, app.ID, statusShortlisted)
		requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		assert.Contains(t, res.Body.Message, "withdrew")
	})

	t.Run("accepting needs its own endpoint", func(t *testing.T) {
		app := e.submitted(e.user(), s.round)
		requireStatus(t, e.decide(s.admin, app.ID, statusAccepted), http.StatusBadRequest)
		requireStatus(t, e.decide(s.admin, app.ID, "draft"), http.StatusBadRequest)
	})
}

func TestAcceptApplication(t *testing.T) {
	e := newTestEnv(t)
	s := e.reviewSetup(4450)
	section := e.section(s.level, s.year, 0)
	body := map[string]any{"section_id": utils.UUIDText(section.ID), "roll_number": "7", "note": "Welcome"}

	res := e.accept(s.admin, s.app.ID, body)
	requireStatus(t, res, http.StatusOK)
	detail := decodeData[staffApplicationDetail](t, res)
	assert.Equal(t, statusAccepted, detail.Status)
	assert.NotNil(t, detail.DecidedAt)
	assert.Empty(t, detail.Decisions)
	require.NotNil(t, detail.Enrollment)
	assert.Equal(t, section.Name, detail.Enrollment.Section.Name)
	assert.Equal(t, int32(1), detail.Round.Accepted)
	last := detail.Events[len(detail.Events)-1]
	assert.Equal(t, statusAccepted, last.Action)
	assert.Equal(t, "Welcome", *last.Note)

	t.Run("the account is a student, enrolled", func(t *testing.T) {
		assert.Contains(t, e.roles(s.applicant), constants.RoleStudent)
		assert.Contains(t, e.roles(s.applicant), constants.RoleApplicant, "they still see their applications")
		assert.Equal(t, 1, e.count(
			"SELECT COUNT(*) FROM user_role_events WHERE user_id = $1 AND action = 'granted' AND actor_id = $2 AND role = 'student'",
			s.applicant.ID, s.admin.ID))
		assert.Equal(t, 1, e.count(
			"SELECT COUNT(*) FROM enrollments e JOIN applications a ON a.enrollment_id = e.id WHERE a.id = $1 AND e.student_id = $2 AND e.section_id = $3 AND e.status = 'active' AND e.roll_number = '7'",
			s.app.ID, s.applicant.ID, section.ID))
		assert.Equal(t, []string{utils.UUIDText(s.applicant.ID)}, e.revoker.users, "the new role applies at once")
		// The year is far in the future, so the enrollment starts with it.
		assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM enrollments e JOIN applications a ON a.enrollment_id = e.id WHERE a.id = $1 AND e.enrolled_on = $2",
			s.app.ID, s.year.StartsOn))
	})

	t.Run("the applicant is told, with the section", func(t *testing.T) {
		msg := e.mailer.sent[len(e.mailer.sent)-1]
		assert.Equal(t, s.applicant.Email, msg.To)
		assert.Contains(t, msg.Subject, "accepted")
		assert.Contains(t, msg.Text, "section "+section.Name)
		assert.NotContains(t, msg.Text, "Welcome")
	})

	t.Run("an account that is already a student keeps its tokens", func(t *testing.T) {
		student := e.user(constants.RoleStudent)
		app := e.submitted(student, s.round)
		before := len(e.revoker.users)
		requireStatus(t, e.accept(s.admin, app.ID, map[string]any{"section_id": utils.UUIDText(e.section(s.level, s.year, 0).ID)}), http.StatusOK)
		assert.Len(t, e.revoker.users, before)
	})

	t.Run("only a section of the round's level and period", func(t *testing.T) {
		app := e.submitted(e.user(), s.round)
		_, otherLevels := e.program("year", 1)
		wrong := e.section(otherLevels[0], s.year, 0)
		requireStatus(t, e.accept(s.admin, app.ID, map[string]any{"section_id": utils.UUIDText(wrong.ID)}),
			http.StatusBadRequest, constants.SectionNotInRound)
		res := e.accept(s.admin, app.ID, map[string]any{"section_id": missingID})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Contains(t, fieldErrorPaths(res), "section_id")
		requireStatus(t, e.accept(s.admin, app.ID, map[string]any{}), http.StatusBadRequest)
		assert.Equal(t, statusSubmitted, e.staffDetail(s.admin, app.ID).Status, "nothing changed")
		assert.NotContains(t, e.roles(e.applicantOf(app.ID)), constants.RoleStudent)
	})

	t.Run("a full section", func(t *testing.T) {
		app := e.submitted(e.user(), s.round)
		full := e.section(s.level, s.year, 1)
		e.exec("INSERT INTO enrollments (student_id, section_id) VALUES ($1, $2)", e.user(constants.RoleStudent).ID, full.ID)
		requireStatus(t, e.accept(s.admin, app.ID, map[string]any{"section_id": utils.UUIDText(full.ID)}),
			http.StatusConflict, constants.SectionFull)
	})

	t.Run("a roll number taken in the section", func(t *testing.T) {
		app := e.submitted(e.user(), s.round)
		requireStatus(t, e.accept(s.admin, app.ID, body), http.StatusConflict, constants.AlreadyExists)
		assert.NotContains(t, e.roles(e.applicantOf(app.ID)), constants.RoleStudent, "rolled back with the enrollment")
	})

	t.Run("a student already in the program for the period", func(t *testing.T) {
		user := e.user()
		app := e.submitted(user, s.round)
		e.exec("UPDATE users SET roles = ARRAY['student'] WHERE id = $1", user.ID)
		e.exec("INSERT INTO enrollments (student_id, section_id) VALUES ($1, $2)", user.ID, e.section(s.level, s.year, 0).ID)
		requireStatus(t, e.accept(s.admin, app.ID, map[string]any{"section_id": utils.UUIDText(section.ID)}),
			http.StatusConflict, constants.AlreadyEnrolled)
	})
}

func TestRoundSeats(t *testing.T) {
	e := newTestEnv(t)
	s := e.reviewSetup(4460)
	e.exec("UPDATE admission_rounds SET seats = 1 WHERE id = $1", s.round.ID)
	section := e.section(s.level, s.year, 0)
	accept := func(appID string) result {
		return e.accept(s.admin, appID, map[string]any{"section_id": utils.UUIDText(section.ID)})
	}

	requireStatus(t, accept(s.app.ID), http.StatusOK)
	second := e.submitted(e.user(), s.round)
	requireStatus(t, accept(second.ID), http.StatusConflict, constants.RoundFull)
	assert.Equal(t, statusSubmitted, e.staffDetail(s.admin, second.ID).Status)

	t.Run("seats can't drop below the accepted", func(t *testing.T) {
		e.exec("UPDATE admission_rounds SET seats = 2 WHERE id = $1", s.round.ID)
		requireStatus(t, accept(second.ID), http.StatusOK)

		update := func(seats any) result {
			return e.call(http.MethodPut, roundPath(s.round.ID), e.roundBody(s.level, s.year, map[string]any{
				"title": s.round.Title, "opens_on": s.round.OpensOn, "closes_on": s.round.ClosesOn, "seats": seats,
			}), s.admin)
		}
		res := update(1)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Contains(t, fieldErrorPaths(res)["seats"], "2 applicants are accepted")
		requireStatus(t, update(2), http.StatusOK)
		requireStatus(t, update(5), http.StatusOK)
		requireStatus(t, update(nil), http.StatusOK)
	})
}

func TestAcceptChecksTheActorAndEndsImpersonations(t *testing.T) {
	e := newTestEnv(t)
	s := e.reviewSetup(4470)
	section := e.section(s.level, s.year, 0)
	body := map[string]any{"section_id": utils.UUIDText(section.ID)}

	t.Run("an admin demoted since their token was issued", func(t *testing.T) {
		demoted := e.user(constants.RoleAdmin)
		e.exec("UPDATE users SET roles = '{}' WHERE id = $1", demoted.ID)
		requireStatus(t, e.accept(demoted, s.app.ID, body), http.StatusForbidden, constants.Forbidden)
		assert.Equal(t, statusSubmitted, e.staffDetail(s.admin, s.app.ID).Status)
	})

	t.Run("sessions impersonating the new student end", func(t *testing.T) {
		var sessionID pgtype.UUID
		require.NoError(t, e.tx.QueryRow(context.Background(),
			"INSERT INTO impersonation_sessions (actor_id, target_id, reason, expires_at) VALUES ($1, $2, 'support', NOW() + INTERVAL '1 hour') RETURNING id",
			e.user(constants.RoleSuperAdmin).ID, s.applicant.ID).Scan(&sessionID))

		requireStatus(t, e.accept(s.admin, s.app.ID, body), http.StatusOK)
		assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM impersonation_sessions WHERE id = $1 AND end_reason = 'roles_changed'", sessionID))
		assert.Equal(t, []string{utils.UUIDText(sessionID)}, e.revoker.sessions)
	})
}

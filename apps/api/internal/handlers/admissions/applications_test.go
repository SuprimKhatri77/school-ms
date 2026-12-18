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
)

// standardFields is a form with one question of each kind.
func standardFields() []map[string]any {
	return []map[string]any{
		{"label": "Previous school", "kind": "text", "required": true},
		{"label": "About the student", "kind": "long_text"},
		{"label": "Siblings", "kind": "number"},
		{"label": "Last day at old school", "kind": "date"},
		{"label": "Shift", "kind": "choice", "options": []string{"Morning", "Day"}},
		{"label": "Needs transport", "kind": "yes_no"},
	}
}

// openRound makes a round that is open today, with the given questions.
func (e *testEnv) openRound(admin db.User, level db.ProgramLevel, year db.AcademicYear, fields []map[string]any) roundDetail {
	e.t.Helper()
	round := e.createRound(admin, e.roundBody(level, year, map[string]any{"opens_on": e.day(-1), "closes_on": e.day(10)}))
	res := e.call(http.MethodPut, roundPath(round.ID)+"/form",
		formBody(fields, []map[string]any{{"name": "Birth certificate", "required": true}}), admin)
	requireStatus(e.t, res, http.StatusOK)
	round = decodeData[roundDetail](e.t, res)
	requireStatus(e.t, e.call(http.MethodPost, roundPath(round.ID)+"/publish", nil, admin), http.StatusOK)
	return round
}

func fieldID(round roundDetail, label string) string {
	for _, f := range round.Fields {
		if f.Label == label {
			return f.ID
		}
	}
	panic("no field " + label)
}

func (e *testEnv) start(user db.User, roundID string) applicationDetail {
	e.t.Helper()
	res := e.call(http.MethodPost, "/admission-rounds/"+roundID+"/applications", nil, user)
	requireStatus(e.t, res, http.StatusCreated)
	return decodeData[applicationDetail](e.t, res)
}

func applicationPath(id string) string { return "/applications/" + id }

// answersFor is a full set of valid answers to standardFields.
func answersFor(round roundDetail) map[string]any {
	return map[string]any{
		fieldID(round, "Previous school"):        "Sunrise School",
		fieldID(round, "About the student"):      "Likes maths",
		fieldID(round, "Siblings"):               2,
		fieldID(round, "Last day at old school"): "2026-03-01",
		fieldID(round, "Shift"):                  "Day",
		fieldID(round, "Needs transport"):        false,
	}
}

func basics(answers map[string]any) map[string]any {
	return map[string]any{
		"student_name":   "Sam Lovelace",
		"date_of_birth":  "2015-05-05",
		"guardian_name":  "Ada Lovelace",
		"guardian_phone": "+977 (01) 555-1234",
		"address":        "Kathmandu",
		"answers":        answers,
	}
}

// with returns body with the keys of overrides replaced (nil deletes).
func with(body map[string]any, overrides map[string]any) map[string]any {
	out := map[string]any{}
	for k, v := range body {
		out[k] = v
	}
	for k, v := range overrides {
		if v == nil {
			delete(out, k)
		} else {
			out[k] = v
		}
	}
	return out
}

func (e *testEnv) save(user db.User, id string, body map[string]any) result {
	return e.call(http.MethodPut, applicationPath(id), body, user)
}

func (e *testEnv) submit(user db.User, id string) result {
	return e.call(http.MethodPost, applicationPath(id)+"/submit", nil, user)
}

// submitted makes a submitted application of user to the round.
func (e *testEnv) submitted(user db.User, round roundDetail) applicationDetail {
	e.t.Helper()
	app := e.start(user, round.ID)
	requireStatus(e.t, e.save(user, app.ID, basics(answersFor(round))), http.StatusOK)
	requireStatus(e.t, e.upload(user, app.ID, round.Documents[0].ID, "birth.pdf", samplePDF), http.StatusOK)
	res := e.submit(user, app.ID)
	requireStatus(e.t, res, http.StatusOK)
	return decodeData[applicationDetail](e.t, res)
}

func (e *testEnv) exec(sql string, args ...any) {
	e.t.Helper()
	_, err := e.tx.Exec(context.Background(), sql, args...)
	require.NoError(e.t, err)
}

// fieldErrorPaths maps each field error's path to its message.
func fieldErrorPaths(res result) map[string]string {
	out := map[string]string{}
	for _, fe := range res.Body.Errors {
		out[fe.Field] = fe.Message
	}
	return out
}

func (e *testEnv) roles(user db.User) []string {
	e.t.Helper()
	got, err := e.q.GetUserByID(context.Background(), user.ID)
	require.NoError(e.t, err)
	return got.Roles
}

func (e *testEnv) count(sql string, args ...any) int {
	e.t.Helper()
	var n int
	require.NoError(e.t, e.tx.QueryRow(context.Background(), sql, args...).Scan(&n))
	return n
}

func TestStartApplication(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4300)
	_, levels := e.program("year", 1)
	round := e.openRound(admin, levels[0], year, standardFields())
	startPath := "/admission-rounds/" + round.ID + "/applications"

	t.Run("starts a draft and makes the caller an applicant", func(t *testing.T) {
		user := e.user()
		res := e.call(http.MethodPost, startPath, nil, user)
		requireStatus(t, res, http.StatusCreated)
		app := decodeData[applicationDetail](t, res)
		assert.Equal(t, "draft", app.Status)
		assert.Equal(t, round.ID, app.Round.ID)
		assert.Equal(t, stateOpen, app.Round.State)
		assert.True(t, app.Editable)
		assert.False(t, app.Withdrawable)
		assert.Nil(t, app.StudentName)
		assert.Nil(t, app.SubmittedAt)
		assert.Empty(t, app.Answers)
		assert.Empty(t, app.Events)
		assert.Len(t, app.Fields, 6)
		require.Len(t, app.Documents, 1)

		assert.Equal(t, []string{constants.RoleApplicant}, e.roles(user))
		var action string
		var actor pgtype.UUID
		require.NoError(t, e.tx.QueryRow(context.Background(),
			"SELECT action, actor_id FROM user_role_events WHERE user_id = $1 AND role = 'applicant'", user.ID).Scan(&action, &actor))
		assert.Equal(t, "granted", action)
		assert.Equal(t, user.ID, actor)
	})

	t.Run("starting again returns the same application", func(t *testing.T) {
		user := e.user()
		first := e.start(user, round.ID)
		res := e.call(http.MethodPost, startPath, nil, user)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, first.ID, decodeData[applicationDetail](t, res).ID)
		assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM applications WHERE applicant_id = $1", user.ID))
		assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM user_role_events WHERE user_id = $1", user.ID))
	})

	t.Run("other roles are kept, and an applicant isn't granted the role again", func(t *testing.T) {
		student := e.user(constants.RoleStudent)
		e.start(student, round.ID)
		assert.Equal(t, []string{constants.RoleApplicant, constants.RoleStudent}, e.roles(student))

		applicant := e.user(constants.RoleApplicant)
		e.start(applicant, round.ID)
		assert.Equal(t, []string{constants.RoleApplicant}, e.roles(applicant))
		assert.Equal(t, 0, e.count("SELECT COUNT(*) FROM user_role_events WHERE user_id = $1", applicant.ID))
	})

	t.Run("a round that isn't open is refused or hidden, and nothing is granted", func(t *testing.T) {
		draft := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"opens_on": e.day(-1), "closes_on": e.day(10)}))
		upcoming := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"opens_on": e.day(2), "closes_on": e.day(10)}))
		closed := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"opens_on": e.day(-10), "closes_on": e.day(-1)}))
		for _, r := range []roundDetail{upcoming, closed} {
			requireStatus(t, e.call(http.MethodPost, roundPath(r.ID)+"/publish", nil, admin), http.StatusOK)
		}
		lastDay := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"opens_on": e.day(-10), "closes_on": e.day(0)}))
		requireStatus(t, e.call(http.MethodPost, roundPath(lastDay.ID)+"/publish", nil, admin), http.StatusOK)

		user := e.user()
		// An unpublished round is hidden from applicants, as on the public pages.
		requireStatus(t, e.call(http.MethodPost, "/admission-rounds/"+draft.ID+"/applications", nil, user), http.StatusNotFound, constants.NotFound)
		for _, r := range []roundDetail{upcoming, closed} {
			res := e.call(http.MethodPost, "/admission-rounds/"+r.ID+"/applications", nil, user)
			requireStatus(t, res, http.StatusConflict, constants.RoundNotOpen)
			assert.Equal(t, "This round isn't taking applications", res.Body.Message)
		}
		assert.Empty(t, e.roles(user))
		assert.Equal(t, 0, e.count("SELECT COUNT(*) FROM applications WHERE applicant_id = $1", user.ID))

		// The closing day is still open.
		e.start(user, lastDay.ID)
	})

	t.Run("an unknown round is 404 and a bad id is 400", func(t *testing.T) {
		user := e.user()
		requireStatus(t, e.call(http.MethodPost, "/admission-rounds/"+missingID+"/applications", nil, user), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPost, "/admission-rounds/nope/applications", nil, user), http.StatusBadRequest)
	})
}

func TestApplicantReads(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4310)
	_, levels := e.program("year", 1)
	roundA := e.openRound(admin, levels[0], year, standardFields())
	roundB := e.openRound(admin, levels[0], year, nil)
	user, other := e.user(), e.user()

	appA := e.start(user, roundA.ID)
	appB := e.start(user, roundB.ID)
	otherApp := e.start(other, roundA.ID)
	e.exec("UPDATE applications SET created_at = NOW() - INTERVAL '1 day' WHERE id = $1", appA.ID)

	t.Run("the list has only the caller's applications, newest first", func(t *testing.T) {
		res := e.call(http.MethodGet, "/applications", nil, user)
		requireStatus(t, res, http.StatusOK)
		items := decodeData[[]applicationSummary](t, res)
		require.Len(t, items, 2)
		assert.Equal(t, appB.ID, items[0].ID)
		assert.Equal(t, appA.ID, items[1].ID)
		assert.Equal(t, roundA.Title, items[1].Round.Title)
		assert.Equal(t, roundA.Program.Name, items[1].Round.Program.Name)
		assert.Equal(t, roundA.Level.Name, items[1].Round.Level.Name)
		assert.Equal(t, roundA.Year.Name, items[1].Round.Year.Name)
		assert.Nil(t, items[1].Round.Term)
		assert.Equal(t, stateOpen, items[1].Round.State)

		var raw []map[string]any
		decodeInto(t, res, &raw)
		assert.ElementsMatch(t, []string{"id", "status", "round", "student_name", "submitted_at", "decided_at", "updated_at"}, keys(raw[0]))

		none := decodeData[[]applicationSummary](t, e.call(http.MethodGet, "/applications", nil, e.user()))
		assert.Empty(t, none)
	})

	t.Run("the detail is the caller's alone", func(t *testing.T) {
		res := e.call(http.MethodGet, applicationPath(appA.ID), nil, user)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, appA.ID, decodeData[applicationDetail](t, res).ID)

		for _, id := range []string{otherApp.ID, missingID} {
			requireStatus(t, e.call(http.MethodGet, applicationPath(id), nil, user), http.StatusNotFound, constants.NotFound)
		}
		requireStatus(t, e.call(http.MethodGet, applicationPath("nope"), nil, user), http.StatusBadRequest)
	})

	t.Run("staff notes stay out of the events", func(t *testing.T) {
		e.exec("INSERT INTO application_events (application_id, actor_id, action, note) VALUES ($1, $2, 'note', 'Secret'), ($1, $2, 'shortlisted', NULL)", appA.ID, admin.ID)
		res := e.call(http.MethodGet, applicationPath(appA.ID), nil, user)
		assert.NotContains(t, res.Raw, "Secret")
		events := decodeData[applicationDetail](t, res).Events
		require.Len(t, events, 1)
		assert.Equal(t, "shortlisted", events[0].Action)
		var raw struct{ Events []map[string]any }
		decodeInto(t, res, &raw)
		assert.ElementsMatch(t, []string{"action", "created_at"}, keys(raw.Events[0]))
	})
}

func TestSaveApplication(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4320)
	_, levels := e.program("year", 1)
	round := e.openRound(admin, levels[0], year, standardFields())
	user := e.user()
	app := e.start(user, round.ID)
	school, story, siblings := fieldID(round, "Previous school"), fieldID(round, "About the student"), fieldID(round, "Siblings")
	lastDay, shift, transport := fieldID(round, "Last day at old school"), fieldID(round, "Shift"), fieldID(round, "Needs transport")

	t.Run("saves the details and an answer of each kind", func(t *testing.T) {
		res := e.save(user, app.ID, basics(answersFor(round)))
		requireStatus(t, res, http.StatusOK)
		got := decodeData[applicationDetail](t, res)
		require.NotNil(t, got.StudentName)
		assert.Equal(t, "Sam Lovelace", *got.StudentName)
		assert.Equal(t, "2015-05-05", *got.DateOfBirth)
		assert.Equal(t, "Ada Lovelace", *got.GuardianName)
		assert.Equal(t, "+977 (01) 555-1234", *got.GuardianPhone)
		assert.Equal(t, "Kathmandu", *got.Address)
		assert.Equal(t, map[string]any{
			school: "Sunrise School", story: "Likes maths", siblings: float64(2),
			lastDay: "2026-03-01", shift: "Day", transport: false,
		}, got.Answers)
		assert.Equal(t, "draft", got.Status)
	})

	t.Run("a save replaces what was there, and blank answers are dropped", func(t *testing.T) {
		res := e.save(user, app.ID, map[string]any{
			"student_name": "  Sam  ",
			"answers": map[string]any{
				school: "   ", story: nil, siblings: nil, lastDay: "", shift: "", transport: true,
			},
		})
		requireStatus(t, res, http.StatusOK)
		got := decodeData[applicationDetail](t, res)
		assert.Equal(t, "Sam", *got.StudentName)
		assert.Nil(t, got.DateOfBirth)
		assert.Nil(t, got.GuardianName)
		assert.Equal(t, map[string]any{transport: true}, got.Answers)

		cleared := decodeData[applicationDetail](t, e.save(user, app.ID, map[string]any{"student_name": "", "answers": map[string]any{}}))
		assert.Nil(t, cleared.StudentName)
		assert.Empty(t, cleared.Answers)
	})

	t.Run("required answers aren't checked on save", func(t *testing.T) {
		requireStatus(t, e.save(user, app.ID, map[string]any{"answers": map[string]any{}}), http.StatusOK)
	})

	t.Run("invalid details are field errors", func(t *testing.T) {
		long := func(n int) string { return strings.Repeat("a", n) }
		tomorrow := e.day(1)
		cases := map[string]struct {
			override map[string]any
			field    string
		}{
			"long student name":    {map[string]any{"student_name": long(121)}, "student_name"},
			"long guardian name":   {map[string]any{"guardian_name": long(121)}, "guardian_name"},
			"long phone":           {map[string]any{"guardian_phone": strings.Repeat("1", 31)}, "guardian_phone"},
			"letters in the phone": {map[string]any{"guardian_phone": "98a12"}, "guardian_phone"},
			"long address":         {map[string]any{"address": long(301)}, "address"},
			"bad date":             {map[string]any{"date_of_birth": "2015-13-01"}, "date_of_birth"},
			"date not a date":      {map[string]any{"date_of_birth": "yesterday"}, "date_of_birth"},
			"future date":          {map[string]any{"date_of_birth": tomorrow}, "date_of_birth"},
			"answers missing":      {map[string]any{"answers": nil}, "answers"},
		}
		for name, tc := range cases {
			t.Run(name, func(t *testing.T) {
				res := e.save(user, app.ID, with(basics(map[string]any{}), tc.override))
				requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
				assert.Contains(t, fieldErrorPaths(res), tc.field)
			})
		}
		// The limits themselves are fine, and so is today.
		res := e.save(user, app.ID, with(basics(map[string]any{}), map[string]any{
			"student_name": long(120), "guardian_phone": strings.Repeat("1", 30), "address": long(300), "date_of_birth": e.day(0),
		}))
		requireStatus(t, res, http.StatusOK)
	})

	t.Run("invalid answers are field errors at answers.<id>", func(t *testing.T) {
		unknown := "11111111-1111-4111-8111-111111111111"
		cases := map[string]struct {
			id    string
			value any
		}{
			"unknown field":        {unknown, "x"},
			"not an id":            {"nope", "x"},
			"long text":            {school, strings.Repeat("a", 201)},
			"text as number":       {school, 5},
			"text as bool":         {school, true},
			"long_text too long":   {story, strings.Repeat("a", 2001)},
			"long_text as list":    {story, []string{"a"}},
			"number as string":     {siblings, "5"},
			"number too big":       {siblings, 1000000001},
			"number too small":     {siblings, -1000000001},
			"date not a date":      {lastDay, "2026-02-31"},
			"date wrong format":    {lastDay, "01/03/2026"},
			"date as number":       {lastDay, 20260301},
			"choice not an option": {shift, "Evening"},
			"choice by case":       {shift, "morning"},
			"choice as number":     {shift, 1},
			"yes_no as string":     {transport, "yes"},
			"yes_no as number":     {transport, 1},
		}
		for name, tc := range cases {
			t.Run(name, func(t *testing.T) {
				res := e.save(user, app.ID, basics(map[string]any{tc.id: tc.value}))
				requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
				assert.Contains(t, fieldErrorPaths(res), "answers."+tc.id)
			})
		}

		// The limits are fine.
		res := e.save(user, app.ID, basics(map[string]any{
			school: strings.Repeat("é", 200), story: strings.Repeat("a", 2000), siblings: -1000000000, shift: "Morning",
		}))
		requireStatus(t, res, http.StatusOK)

		// Nothing was saved from a request with an error.
		bad := e.save(user, app.ID, basics(map[string]any{school: "Changed", shift: "Evening"}))
		requireStatus(t, bad, http.StatusBadRequest)
		got := decodeData[applicationDetail](t, e.call(http.MethodGet, applicationPath(app.ID), nil, user))
		assert.Equal(t, strings.Repeat("é", 200), got.Answers[school])
	})

	t.Run("someone else's application is 404", func(t *testing.T) {
		requireStatus(t, e.save(e.user(), app.ID, basics(map[string]any{})), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.save(user, missingID, basics(map[string]any{})), http.StatusNotFound)
	})

	t.Run("the body must be JSON", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPut, applicationPath(app.ID), "oops", user), http.StatusBadRequest)
	})

	t.Run("a submitted application is locked", func(t *testing.T) {
		other := e.user()
		sent := e.submitted(other, round)
		res := e.save(other, sent.ID, basics(answersFor(round)))
		requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		assert.Equal(t, "This application has been submitted and can't change", res.Body.Message)
	})

	t.Run("a draft is locked once the round has closed or stopped", func(t *testing.T) {
		own := e.user()
		draft := e.start(own, round.ID)

		e.exec("UPDATE admission_rounds SET opens_on = $2, closes_on = $3 WHERE id = $1", round.ID, e.day(-10), e.day(-1))
		res := e.save(own, draft.ID, basics(map[string]any{}))
		requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		assert.Equal(t, "This round has closed", res.Body.Message)
		detail := decodeData[applicationDetail](t, e.call(http.MethodGet, applicationPath(draft.ID), nil, own))
		assert.False(t, detail.Editable)
		assert.Equal(t, stateClosed, detail.Round.State)

		e.exec("UPDATE admission_rounds SET opens_on = $2, closes_on = $3, published_at = NULL WHERE id = $1", round.ID, e.day(-1), e.day(10))
		res = e.save(own, draft.ID, basics(map[string]any{}))
		requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		assert.Equal(t, "This round isn't taking applications", res.Body.Message)
	})
}

func TestSubmitApplication(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4330)
	_, levels := e.program("year", 1)

	t.Run("lists every missing basic and required answer", func(t *testing.T) {
		round := e.openRound(admin, levels[0], year, standardFields())
		user := e.user()
		app := e.start(user, round.ID)

		res := e.submit(user, app.ID)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, "Fill in the required answers and documents first", res.Body.Message)
		paths := fieldErrorPaths(res)
		assert.Len(t, paths, 7)
		for _, p := range []string{"student_name", "date_of_birth", "guardian_name", "guardian_phone", "address",
			"answers." + fieldID(round, "Previous school"), "documents." + round.Documents[0].ID} {
			assert.Contains(t, paths, p)
		}
		assert.Empty(t, e.mailer.sent)

		// Some of them filled in: only the rest are listed.
		requireStatus(t, e.save(user, app.ID, map[string]any{"student_name": "Sam", "address": "Kathmandu", "answers": map[string]any{}}), http.StatusOK)
		paths = fieldErrorPaths(e.submit(user, app.ID))
		assert.Len(t, paths, 5)
		assert.NotContains(t, paths, "student_name")
		assert.NotContains(t, paths, "address")
	})

	t.Run("submits, records the step and sends the confirmation", func(t *testing.T) {
		round := e.openRound(admin, levels[0], year, standardFields())
		user := e.user()
		app := e.start(user, round.ID)
		requireStatus(t, e.save(user, app.ID, basics(answersFor(round))), http.StatusOK)
		requireStatus(t, e.upload(user, app.ID, round.Documents[0].ID, "birth.pdf", samplePDF), http.StatusOK)

		res := e.submit(user, app.ID)
		requireStatus(t, res, http.StatusOK)
		got := decodeData[applicationDetail](t, res)
		assert.Equal(t, "submitted", got.Status)
		require.NotNil(t, got.SubmittedAt)
		assert.False(t, got.Editable)
		assert.True(t, got.Withdrawable)
		require.Len(t, got.Events, 1)
		assert.Equal(t, "submitted", got.Events[0].Action)
		assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM application_events WHERE application_id = $1 AND action = 'submitted' AND actor_id = $2", app.ID, user.ID))

		require.Len(t, e.mailer.sent, 1)
		assert.Equal(t, []string{"application confirmation email"}, e.jobs.names)
		msg := e.mailer.sent[0]
		assert.Equal(t, user.Email, msg.To)
		assert.Contains(t, msg.Text, testFrontendURL+"/apply/"+app.ID)
		assert.Contains(t, msg.HTML, testFrontendURL+"/apply/"+app.ID)
		assert.Contains(t, msg.Text, round.Title)
		assert.Contains(t, msg.Text, "Sam Lovelace")

		t.Run("a second submit is refused and sends nothing", func(t *testing.T) {
			res := e.submit(user, app.ID)
			requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
			assert.Equal(t, "This application has been submitted and can't change", res.Body.Message)
			assert.Len(t, e.mailer.sent, 1)
			assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM application_events WHERE application_id = $1", app.ID))
		})

		t.Run("the form can't change any more", func(t *testing.T) {
			res := e.call(http.MethodPut, roundPath(round.ID)+"/form", formBody(nil, nil), admin)
			requireStatus(t, res, http.StatusConflict, constants.FormLocked)
		})
	})

	t.Run("answers to removed questions are dropped, and ones that no longer fit count as unanswered", func(t *testing.T) {
		round := e.openRound(admin, levels[0], year, standardFields())
		user := e.user()
		app := e.start(user, round.ID)
		requireStatus(t, e.save(user, app.ID, basics(answersFor(round))), http.StatusOK)
		school, siblings, shift := fieldID(round, "Previous school"), fieldID(round, "Siblings"), fieldID(round, "Shift")

		// Drafts don't lock the form: remove most questions, turn Shift into a
		// number and Previous school (required) into a number too.
		newForm := formBody([]map[string]any{
			{"id": school, "label": "Previous school", "kind": "number", "required": true},
			{"id": siblings, "label": "Siblings", "kind": "number"},
			{"id": shift, "label": "Shift", "kind": "number"},
		}, nil)
		requireStatus(t, e.call(http.MethodPut, roundPath(round.ID)+"/form", newForm, admin), http.StatusOK)

		shown := decodeData[applicationDetail](t, e.call(http.MethodGet, applicationPath(app.ID), nil, user))
		assert.Equal(t, map[string]any{siblings: float64(2)}, shown.Answers)

		res := e.submit(user, app.ID)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, map[string]string{"answers." + school: "Previous school is required"}, fieldErrorPaths(res))

		requireStatus(t, e.save(user, app.ID, basics(map[string]any{school: 7, siblings: 2})), http.StatusOK)
		// A stale answer saved before the change is still in the row until submit.
		e.exec("UPDATE applications SET answers = answers || jsonb_build_object($2::text, 'gone', $3::text, 'Day') WHERE id = $1",
			app.ID, "22222222-2222-4222-8222-222222222222", shift)
		requireStatus(t, e.submit(user, app.ID), http.StatusOK)

		var stored string
		require.NoError(t, e.tx.QueryRow(context.Background(), "SELECT answers::text FROM applications WHERE id = $1", app.ID).Scan(&stored))
		assert.JSONEq(t, `{"`+school+`": 7, "`+siblings+`": 2}`, stored)
	})

	t.Run("a closed round, someone else's application and an unknown one", func(t *testing.T) {
		round := e.openRound(admin, levels[0], year, nil)
		user := e.user()
		app := e.start(user, round.ID)
		requireStatus(t, e.save(user, app.ID, basics(map[string]any{})), http.StatusOK)

		requireStatus(t, e.submit(e.user(), app.ID), http.StatusNotFound)
		requireStatus(t, e.submit(user, missingID), http.StatusNotFound)

		e.exec("UPDATE admission_rounds SET opens_on = $2, closes_on = $3 WHERE id = $1", round.ID, e.day(-10), e.day(-1))
		res := e.submit(user, app.ID)
		requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		assert.Equal(t, "This round has closed", res.Body.Message)
	})
}

func TestWithdrawApplication(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4340)
	_, levels := e.program("year", 1)
	round := e.openRound(admin, levels[0], year, standardFields())
	withdraw := func(user db.User, id string) result {
		return e.call(http.MethodPost, applicationPath(id)+"/withdraw", nil, user)
	}

	t.Run("a submitted application can be withdrawn", func(t *testing.T) {
		user := e.user()
		app := e.submitted(user, round)
		// A transaction has one clock; in real use the steps are apart.
		e.exec("UPDATE application_events SET created_at = NOW() - INTERVAL '1 hour' WHERE application_id = $1", app.ID)
		res := withdraw(user, app.ID)
		requireStatus(t, res, http.StatusOK)
		got := decodeData[applicationDetail](t, res)
		assert.Equal(t, "withdrawn", got.Status)
		assert.False(t, got.Withdrawable)
		require.Len(t, got.Events, 2)
		assert.Equal(t, "withdrawn", got.Events[1].Action)
		assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM application_events WHERE application_id = $1 AND action = 'withdrawn' AND actor_id = $2", app.ID, user.ID))

		again := withdraw(user, app.ID)
		requireStatus(t, again, http.StatusConflict, constants.ApplicationLocked)
		assert.Equal(t, "Only an application waiting for a decision can be withdrawn", again.Body.Message)
	})

	t.Run("shortlisted and waitlisted ones too", func(t *testing.T) {
		for _, status := range []string{"shortlisted", "waitlisted"} {
			user := e.user()
			app := e.submitted(user, round)
			e.exec("UPDATE applications SET status = $2 WHERE id = $1", app.ID, status)
			detail := decodeData[applicationDetail](t, e.call(http.MethodGet, applicationPath(app.ID), nil, user))
			assert.True(t, detail.Withdrawable, status)
			requireStatus(t, withdraw(user, app.ID), http.StatusOK)
		}
	})

	t.Run("a draft or a decided application can't be", func(t *testing.T) {
		user := e.user()
		draft := e.start(user, round.ID)
		requireStatus(t, withdraw(user, draft.ID), http.StatusConflict, constants.ApplicationLocked)

		for _, status := range []string{"accepted", "rejected"} {
			decided := e.submitted(e.user(), round)
			e.exec("UPDATE applications SET status = $2, decided_at = NOW() WHERE id = $1", decided.ID, status)
			var owner pgtype.UUID
			require.NoError(t, e.tx.QueryRow(context.Background(), "SELECT applicant_id FROM applications WHERE id = $1", decided.ID).Scan(&owner))
			res := e.call(http.MethodPost, applicationPath(decided.ID)+"/withdraw", nil, db.User{ID: owner})
			requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		}
	})

	t.Run("it works after the round has closed", func(t *testing.T) {
		user := e.user()
		app := e.submitted(user, round)
		e.exec("UPDATE admission_rounds SET opens_on = $2, closes_on = $3 WHERE id = $1", round.ID, e.day(-10), e.day(-1))
		requireStatus(t, withdraw(user, app.ID), http.StatusOK)
		e.exec("UPDATE admission_rounds SET opens_on = $2, closes_on = $3 WHERE id = $1", round.ID, e.day(-1), e.day(10))
	})

	t.Run("someone else's application is 404", func(t *testing.T) {
		app := e.submitted(e.user(), round)
		requireStatus(t, withdraw(e.user(), app.ID), http.StatusNotFound)
		requireStatus(t, withdraw(e.user(), missingID), http.StatusNotFound)
	})
}

func TestDeleteApplication(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4350)
	_, levels := e.program("year", 1)
	round := e.openRound(admin, levels[0], year, standardFields())
	del := func(user db.User, id string) result { return e.call(http.MethodDelete, applicationPath(id), nil, user) }

	t.Run("a draft is deleted with what hangs off it", func(t *testing.T) {
		user := e.user()
		app := e.start(user, round.ID)
		e.exec("INSERT INTO application_events (application_id, actor_id, action, note) VALUES ($1, $2, 'note', 'x')", app.ID, admin.ID)
		requireStatus(t, del(user, app.ID), http.StatusOK)
		requireStatus(t, e.call(http.MethodGet, applicationPath(app.ID), nil, user), http.StatusNotFound)
		assert.Equal(t, 0, e.count("SELECT COUNT(*) FROM application_events WHERE application_id = $1", app.ID))

		// The person can apply again.
		e.start(user, round.ID)
	})

	t.Run("anything past a draft stays", func(t *testing.T) {
		user := e.user()
		app := e.submitted(user, round)
		res := del(user, app.ID)
		requireStatus(t, res, http.StatusConflict, constants.ApplicationLocked)
		assert.Equal(t, "Only a draft can be deleted", res.Body.Message)
		assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM applications WHERE id = $1", app.ID))
	})

	t.Run("someone else's application is 404", func(t *testing.T) {
		app := e.start(e.user(), round.ID)
		requireStatus(t, del(e.user(), app.ID), http.StatusNotFound)
		requireStatus(t, del(e.user(), missingID), http.StatusNotFound)
		assert.Equal(t, 1, e.count("SELECT COUNT(*) FROM applications WHERE id = $1", app.ID))
	})
}

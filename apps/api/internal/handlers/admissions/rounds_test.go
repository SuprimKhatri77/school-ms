package admissions

import (
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

const roundsPath = "/admin/admission-rounds"

func roundPath(id string) string { return roundsPath + "/" + id }

func id(v db.AcademicYear) string      { return utils.UUIDText(v.ID) }
func levelID(v db.ProgramLevel) string { return utils.UUIDText(v.ID) }
func termID(v db.AcademicTerm) string  { return utils.UUIDText(v.ID) }

// roundBody is a valid create or update body for a yearly program's round.
func (e *testEnv) roundBody(level db.ProgramLevel, year db.AcademicYear, overrides map[string]any) map[string]any {
	body := map[string]any{
		"program_level_id": levelID(level),
		"academic_year_id": id(year),
		"title":            "Grade 1 intake",
		"opens_on":         e.day(1),
		"closes_on":        e.day(30),
	}
	for k, v := range overrides {
		if v == nil {
			delete(body, k)
		} else {
			body[k] = v
		}
	}
	return body
}

// createRound makes a round through the API and returns its detail.
func (e *testEnv) createRound(admin db.User, body map[string]any) roundDetail {
	e.t.Helper()
	res := e.call(http.MethodPost, roundsPath, body, admin)
	requireStatus(e.t, res, http.StatusCreated)
	return decodeData[roundDetail](e.t, res)
}

func TestCreateRound(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(3400)
	_, levels := e.program("year", 1)

	t.Run("a yearly round starts as a draft with an empty form", func(t *testing.T) {
		res := e.call(http.MethodPost, roundsPath, e.roundBody(levels[0], year, map[string]any{
			"description": "For new students", "seats": 40,
		}), admin)
		requireStatus(t, res, http.StatusCreated)
		got := decodeData[roundDetail](t, res)
		assert.Equal(t, "Grade 1 intake", got.Title)
		assert.Equal(t, stateDraft, got.State)
		assert.Nil(t, got.PublishedAt)
		assert.Nil(t, got.Term)
		assert.Equal(t, levelID(levels[0]), got.Level.ID)
		assert.Equal(t, id(year), got.Year.ID)
		require.NotNil(t, got.Seats)
		assert.EqualValues(t, 40, *got.Seats)
		require.NotNil(t, got.Description)
		assert.Equal(t, "For new students", *got.Description)
		assert.Empty(t, got.Fields)
		assert.Empty(t, got.Documents)
		assert.False(t, got.HasApplications)
		assert.False(t, got.FormLocked)

		var createdBy string
		require.NoError(t, e.tx.QueryRow(t.Context(), "SELECT created_by::text FROM admission_rounds WHERE id = $1", got.ID).Scan(&createdBy))
		assert.Equal(t, utils.UUIDText(admin.ID), createdBy)
	})

	t.Run("the title is trimmed and required", func(t *testing.T) {
		got := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"title": "  Padded  "}))
		assert.Equal(t, "Padded", got.Title)
		res := e.call(http.MethodPost, roundsPath, e.roundBody(levels[0], year, map[string]any{"title": "   "}), admin)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	})

	t.Run("closing before opening is INVALID_DATES; the same day is fine", func(t *testing.T) {
		res := e.call(http.MethodPost, roundsPath, e.roundBody(levels[0], year, map[string]any{
			"opens_on": e.day(5), "closes_on": e.day(4),
		}), admin)
		requireStatus(t, res, http.StatusBadRequest, constants.InvalidDates)
		assert.Equal(t, "The closing date can't be before the opening date", res.Body.Message)

		e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"opens_on": e.day(5), "closes_on": e.day(5)}))
	})

	t.Run("bad seats and dates are rejected", func(t *testing.T) {
		for _, overrides := range []map[string]any{
			{"seats": 0}, {"seats": 10001}, {"opens_on": "tomorrow"}, {"closes_on": nil}, {"program_level_id": "nope"},
		} {
			res := e.call(http.MethodPost, roundsPath, e.roundBody(levels[0], year, overrides), admin)
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		}
	})

	t.Run("a term-based program needs a term of the same year", func(t *testing.T) {
		_, termLevels := e.program("term", 1)
		term := e.term(year, 1)

		res := e.call(http.MethodPost, roundsPath, e.roundBody(termLevels[0], year, nil), admin)
		requireStatus(t, res, http.StatusBadRequest, constants.TermMismatch)
		assert.Equal(t, "This program advances by term, so choose a term", res.Body.Message)

		got := e.createRound(admin, e.roundBody(termLevels[0], year, map[string]any{"academic_term_id": termID(term)}))
		require.NotNil(t, got.Term)
		assert.Equal(t, termID(term), got.Term.ID)
	})

	t.Run("a yearly program takes no term", func(t *testing.T) {
		term := e.term(year, 2)
		res := e.call(http.MethodPost, roundsPath, e.roundBody(levels[0], year, map[string]any{"academic_term_id": termID(term)}), admin)
		requireStatus(t, res, http.StatusBadRequest, constants.TermMismatch)
		assert.Equal(t, "This program is yearly, so leave the term out", res.Body.Message)
	})

	t.Run("a term of another year is refused", func(t *testing.T) {
		_, termLevels := e.program("term", 1)
		otherTerm := e.term(e.year(3410), 1)
		res := e.call(http.MethodPost, roundsPath, e.roundBody(termLevels[0], year, map[string]any{"academic_term_id": termID(otherTerm)}), admin)
		requireStatus(t, res, http.StatusBadRequest, constants.TermMismatch)
		assert.Equal(t, "The term doesn't exist or belongs to a different academic year", res.Body.Message)
	})

	t.Run("an unknown level or year is INVALID_REFERENCE", func(t *testing.T) {
		res := e.call(http.MethodPost, roundsPath, e.roundBody(levels[0], year, map[string]any{"program_level_id": missingID}), admin)
		requireStatus(t, res, http.StatusBadRequest, constants.InvalidReference)
		assert.Equal(t, "The level doesn't exist", res.Body.Message)

		res = e.call(http.MethodPost, roundsPath, e.roundBody(levels[0], year, map[string]any{"academic_year_id": missingID}), admin)
		requireStatus(t, res, http.StatusBadRequest, constants.InvalidReference)
		assert.Equal(t, "The academic year doesn't exist", res.Body.Message)
	})
}

func TestListRounds(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(3500)
	_, levels := e.program("year", 1)

	draft := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"title": "B draft", "opens_on": e.day(-10), "closes_on": e.day(10)}))
	upcoming := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"title": "A upcoming", "opens_on": e.day(5), "closes_on": e.day(15)}))
	open := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"title": "C open", "opens_on": e.day(-5), "closes_on": e.day(5)}))
	closed := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"title": "D closed", "opens_on": e.day(-20), "closes_on": e.day(-1)}))
	for _, r := range []roundDetail{upcoming, open, closed} {
		requireStatus(t, e.call(http.MethodPost, roundPath(r.ID)+"/publish", nil, admin), http.StatusOK)
	}
	// A submitted, a withdrawn, a draft and an accepted application.
	e.apply(open.ID, "submitted")
	e.apply(open.ID, "withdrawn")
	e.apply(open.ID, "draft")
	e.apply(open.ID, "accepted")

	t.Run("states follow the dates and publication", func(t *testing.T) {
		res := e.call(http.MethodGet, roundsPath+"?year_id="+id(year), nil, admin)
		requireStatus(t, res, http.StatusOK)
		items := decodeData[[]roundSummary](t, res)
		got := map[string]roundSummary{}
		var order []string
		for _, item := range items {
			got[item.Title] = item
			order = append(order, item.Title)
		}
		assert.Equal(t, stateDraft, got["B draft"].State)
		assert.Equal(t, stateUpcoming, got["A upcoming"].State)
		assert.Equal(t, stateOpen, got["C open"].State)
		assert.Equal(t, stateClosed, got["D closed"].State)
		assert.Equal(t, []string{"A upcoming", "C open", "B draft", "D closed"}, order, "newest opening first")
		assert.Equal(t, roundCounts{Applied: 2, Accepted: 1}, got["C open"].Counts)
		assert.Equal(t, roundCounts{}, got["B draft"].Counts)
		assert.NotNil(t, got["C open"].PublishedAt)
		assert.Nil(t, got["B draft"].PublishedAt)
		assert.Equal(t, draft.ID, got["B draft"].ID)
	})

	t.Run("pages and totals", func(t *testing.T) {
		res := e.call(http.MethodGet, roundsPath+"?year_id="+id(year)+"&limit=3&page=2", nil, admin)
		requireStatus(t, res, http.StatusOK)
		assert.Len(t, decodeData[[]roundSummary](t, res), 1)
		assert.EqualValues(t, 4, res.Body.Meta.(map[string]any)["total"])
		assert.EqualValues(t, 2, res.Body.Meta.(map[string]any)["total_pages"])
	})

	t.Run("the year filter excludes other years", func(t *testing.T) {
		res := e.call(http.MethodGet, roundsPath+"?year_id="+missingID, nil, admin)
		requireStatus(t, res, http.StatusOK)
		assert.Empty(t, decodeData[[]roundSummary](t, res))
	})

	t.Run("bad query values are rejected", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, roundsPath+"?year_id=nope", nil, admin), http.StatusBadRequest)
		requireStatus(t, e.call(http.MethodGet, roundsPath+"?limit=1000", nil, admin), http.StatusBadRequest)
	})
}

func TestGetRound(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(3600)
	_, levels := e.program("year", 1)
	round := e.createRound(admin, e.roundBody(levels[0], year, nil))
	e.apply(round.ID, "draft")
	e.apply(round.ID, "draft")
	e.apply(round.ID, "shortlisted")

	res := e.call(http.MethodGet, roundPath(round.ID), nil, admin)
	requireStatus(t, res, http.StatusOK)
	got := decodeData[roundDetail](t, res)
	assert.Equal(t, statusCounts{Draft: 2, Shortlisted: 1}, got.StatusCounts)
	assert.True(t, got.HasApplications)
	assert.True(t, got.FormLocked)
	assert.Equal(t, roundCounts{Applied: 1}, got.Counts)

	requireStatus(t, e.call(http.MethodGet, roundPath(missingID), nil, admin), http.StatusNotFound, constants.NotFound)
	requireStatus(t, e.call(http.MethodGet, roundPath("nope"), nil, admin), http.StatusBadRequest)

	t.Run("only drafts do not lock the form", func(t *testing.T) {
		other := e.createRound(admin, e.roundBody(levels[0], year, nil))
		e.apply(other.ID, "draft")
		got := decodeData[roundDetail](t, e.call(http.MethodGet, roundPath(other.ID), nil, admin))
		assert.True(t, got.HasApplications)
		assert.False(t, got.FormLocked)
	})
}

func TestUpdateRound(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year, otherYear := e.year(3700), e.year(3710)
	_, levels := e.program("year", 2)

	t.Run("everything can change before anyone applies", func(t *testing.T) {
		round := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"seats": 10, "description": "old"}))
		res := e.call(http.MethodPut, roundPath(round.ID), e.roundBody(levels[1], otherYear, map[string]any{"title": "Renamed"}), admin)
		requireStatus(t, res, http.StatusOK)
		got := decodeData[roundDetail](t, res)
		assert.Equal(t, "Renamed", got.Title)
		assert.Equal(t, levelID(levels[1]), got.Level.ID)
		assert.Equal(t, id(otherYear), got.Year.ID)
		assert.Nil(t, got.Seats, "fields left out are cleared")
		assert.Nil(t, got.Description)
	})

	t.Run("with applications the level, year and term stay", func(t *testing.T) {
		round := e.createRound(admin, e.roundBody(levels[0], year, nil))
		e.apply(round.ID, "draft")

		res := e.call(http.MethodPut, roundPath(round.ID), e.roundBody(levels[1], year, nil), admin)
		requireStatus(t, res, http.StatusConflict, constants.RoundPeriodLocked)
		assert.Equal(t, "People have applied to this round, so its level, year and term can't change", res.Body.Message)
		requireStatus(t, e.call(http.MethodPut, roundPath(round.ID), e.roundBody(levels[0], otherYear, nil), admin),
			http.StatusConflict, constants.RoundPeriodLocked)

		res = e.call(http.MethodPut, roundPath(round.ID), e.roundBody(levels[0], year, map[string]any{
			"title": "Still editable", "opens_on": e.day(2), "closes_on": e.day(40), "seats": 5,
		}), admin)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Still editable", decodeData[roundDetail](t, res).Title)
	})

	t.Run("dates, missing rounds and term rules", func(t *testing.T) {
		round := e.createRound(admin, e.roundBody(levels[0], year, nil))
		requireStatus(t, e.call(http.MethodPut, roundPath(round.ID), e.roundBody(levels[0], year, map[string]any{
			"opens_on": e.day(9), "closes_on": e.day(8),
		}), admin), http.StatusBadRequest, constants.InvalidDates)
		requireStatus(t, e.call(http.MethodPut, roundPath(missingID), e.roundBody(levels[0], year, nil), admin),
			http.StatusNotFound, constants.NotFound)
		res := e.call(http.MethodPut, roundPath(round.ID), e.roundBody(levels[0], year, map[string]any{
			"academic_term_id": termID(e.term(year, 1)),
		}), admin)
		requireStatus(t, res, http.StatusBadRequest, constants.TermMismatch)
	})
}

func TestDeleteRound(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(3800)
	_, levels := e.program("year", 1)

	t.Run("a round nobody applied to is deleted with its form", func(t *testing.T) {
		round := e.createRound(admin, e.roundBody(levels[0], year, nil))
		requireStatus(t, e.call(http.MethodPut, roundPath(round.ID)+"/form", formBody(
			[]map[string]any{{"label": "Q", "kind": "text"}}, []map[string]any{{"name": "D"}}), admin), http.StatusOK)
		res := e.call(http.MethodDelete, roundPath(round.ID), nil, admin)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Admission round deleted", res.Body.Message)
		requireStatus(t, e.call(http.MethodGet, roundPath(round.ID), nil, admin), http.StatusNotFound)

		var left int
		require.NoError(t, e.tx.QueryRow(t.Context(), "SELECT COUNT(*) FROM admission_round_fields WHERE round_id = $1", round.ID).Scan(&left))
		assert.Zero(t, left)
	})

	t.Run("a round with any application is IN_USE", func(t *testing.T) {
		for _, status := range []string{"draft", "withdrawn", "submitted"} {
			round := e.createRound(admin, e.roundBody(levels[0], year, nil))
			e.apply(round.ID, status)
			res := e.call(http.MethodDelete, roundPath(round.ID), nil, admin)
			requireStatus(t, res, http.StatusConflict, constants.InUse)
			assert.Equal(t, "People have applied to this round; it can't be deleted", res.Body.Message)
			requireStatus(t, e.call(http.MethodGet, roundPath(round.ID), nil, admin), http.StatusOK)
		}
	})

	t.Run("a missing round is 404", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodDelete, roundPath(missingID), nil, admin), http.StatusNotFound, constants.NotFound)
	})
}

func TestPublishRound(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(3900)
	_, levels := e.program("year", 1)
	round := e.createRound(admin, e.roundBody(levels[0], year, nil))

	t.Run("publishing is idempotent", func(t *testing.T) {
		first := decodeData[roundDetail](t, e.call(http.MethodPost, roundPath(round.ID)+"/publish", nil, admin))
		require.NotNil(t, first.PublishedAt)
		assert.Equal(t, stateUpcoming, first.State)
		again := decodeData[roundDetail](t, e.call(http.MethodPost, roundPath(round.ID)+"/publish", nil, admin))
		assert.Equal(t, first.PublishedAt, again.PublishedAt, "the first publication time stays")
	})

	t.Run("unpublishing returns it to a draft", func(t *testing.T) {
		got := decodeData[roundDetail](t, e.call(http.MethodPost, roundPath(round.ID)+"/unpublish", nil, admin))
		assert.Nil(t, got.PublishedAt)
		assert.Equal(t, stateDraft, got.State)
		requireStatus(t, e.call(http.MethodPost, roundPath(round.ID)+"/unpublish", nil, admin), http.StatusOK)
	})

	t.Run("with an application it stays published", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPost, roundPath(round.ID)+"/publish", nil, admin), http.StatusOK)
		e.apply(round.ID, "draft")
		res := e.call(http.MethodPost, roundPath(round.ID)+"/unpublish", nil, admin)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
		assert.Equal(t, "People have applied to this round, so it stays published", res.Body.Message)
		got := decodeData[roundDetail](t, e.call(http.MethodGet, roundPath(round.ID), nil, admin))
		assert.NotNil(t, got.PublishedAt)
	})

	t.Run("a missing round is 404", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPost, roundPath(missingID)+"/publish", nil, admin), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodPost, roundPath(missingID)+"/unpublish", nil, admin), http.StatusNotFound)
	})
}

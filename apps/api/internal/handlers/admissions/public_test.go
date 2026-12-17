package admissions

import (
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
)

func TestPublicRounds(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4200)
	_, levels := e.program("year", 1)

	mk := func(title string, opens, closes int, publish bool) roundDetail {
		round := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{
			"title": title, "opens_on": e.day(opens), "closes_on": e.day(closes), "seats": 25, "description": "About " + title,
		}))
		if publish {
			requireStatus(t, e.call(http.MethodPost, roundPath(round.ID)+"/publish", nil, admin), http.StatusOK)
		}
		return round
	}
	draft := mk("Pub draft", 1, 10, false)
	upcoming := mk("Pub upcoming", 3, 10, true)
	open := mk("Pub open", -3, 0, true) // closes today: still open
	closed := mk("Pub closed", -10, -1, true)

	requireStatus(t, e.call(http.MethodPut, roundPath(open.ID)+"/form", formBody(
		[]map[string]any{{"label": "Shift", "kind": "choice", "options": []string{"Morning", "Day"}, "required": true}},
		[]map[string]any{{"name": "Birth certificate", "required": true}}), admin), http.StatusOK)
	e.apply(open.ID, "submitted")

	t.Run("the list shows published rounds that haven't closed, soonest first", func(t *testing.T) {
		res := e.call(http.MethodGet, "/admission-rounds", nil)
		requireStatus(t, res, http.StatusOK)
		var titles []string
		states := map[string]string{}
		for _, item := range decodeData[[]publicRound](t, res) {
			titles = append(titles, item.Title)
			states[item.Title] = item.State
			assert.NotEqual(t, draft.ID, item.ID)
			assert.NotEqual(t, closed.ID, item.ID)
		}
		// Other rows from the dev database may be in the list; ours keep their order.
		assert.Contains(t, titles, "Pub upcoming")
		assert.Contains(t, titles, "Pub open")
		assert.NotContains(t, titles, "Pub draft")
		assert.NotContains(t, titles, "Pub closed")
		assert.Less(t, indexOf(titles, "Pub open"), indexOf(titles, "Pub upcoming"))
		assert.Equal(t, stateUpcoming, states["Pub upcoming"])
		assert.Equal(t, stateOpen, states["Pub open"])
	})

	t.Run("items carry names only, no counts or other IDs", func(t *testing.T) {
		res := e.call(http.MethodGet, "/admission-rounds", nil)
		var raw []map[string]any
		decodeInto(t, res, &raw)
		for _, item := range raw {
			if item["title"] != "Pub open" {
				continue
			}
			assert.ElementsMatch(t, []string{"id", "title", "description", "program", "level", "year", "term", "opens_on", "closes_on", "seats", "state"}, keys(item))
			assert.Equal(t, []string{"name"}, keys(item["program"].(map[string]any)))
			assert.Equal(t, []string{"name"}, keys(item["level"].(map[string]any)))
			assert.Equal(t, []string{"name"}, keys(item["year"].(map[string]any)))
			return
		}
		t.Fatal("round missing from the public list")
	})

	t.Run("the detail has the form", func(t *testing.T) {
		res := e.call(http.MethodGet, "/admission-rounds/"+open.ID, nil)
		requireStatus(t, res, http.StatusOK)
		got := decodeData[publicRoundDetail](t, res)
		assert.Equal(t, "Pub open", got.Title)
		assert.Equal(t, stateOpen, got.State)
		require.Len(t, got.Fields, 1)
		assert.Equal(t, []string{"Morning", "Day"}, got.Fields[0].Options)
		assert.True(t, got.Fields[0].Required)
		require.Len(t, got.Documents, 1)
		assert.Equal(t, "Birth certificate", got.Documents[0].Name)

		up := decodeData[publicRoundDetail](t, e.call(http.MethodGet, "/admission-rounds/"+upcoming.ID, nil))
		assert.Equal(t, stateUpcoming, up.State)
		assert.Empty(t, up.Fields)
	})

	t.Run("a draft, a closed round and an unknown one are not found", func(t *testing.T) {
		for _, id := range []string{draft.ID, closed.ID, missingID} {
			res := e.call(http.MethodGet, "/admission-rounds/"+id, nil)
			requireStatus(t, res, http.StatusNotFound, constants.NotFound)
			assert.Equal(t, "Admission round not found", res.Body.Message)
		}
		requireStatus(t, e.call(http.MethodGet, "/admission-rounds/nope", nil), http.StatusBadRequest)
	})

	t.Run("unpublished again, a round leaves the public list", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPost, roundPath(upcoming.ID)+"/unpublish", nil, admin), http.StatusOK)
		requireStatus(t, e.call(http.MethodGet, "/admission-rounds/"+upcoming.ID, nil), http.StatusNotFound)
	})
}

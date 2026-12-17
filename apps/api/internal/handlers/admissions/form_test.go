package admissions

import (
	"net/http"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
)

func formBody(fields, documents []map[string]any) map[string]any {
	if fields == nil {
		fields = []map[string]any{}
	}
	if documents == nil {
		documents = []map[string]any{}
	}
	return map[string]any{"fields": fields, "documents": documents}
}

func labels(fields []roundField) []string {
	out := make([]string, len(fields))
	for i, f := range fields {
		out[i] = f.Label
	}
	return out
}

func TestSetRoundForm(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4000)
	_, levels := e.program("year", 1)
	round := e.createRound(admin, e.roundBody(levels[0], year, nil))
	path := roundPath(round.ID) + "/form"
	put := func(body map[string]any) result { return e.call(http.MethodPut, path, body, admin) }

	var first roundDetail
	t.Run("new items are inserted in order", func(t *testing.T) {
		res := put(formBody(
			[]map[string]any{
				{"label": "Previous school", "kind": "text", "required": true, "help": "Name of the school"},
				{"label": "Shift", "kind": "choice", "options": []string{"Morning", "Day"}},
				{"label": "Notes", "kind": "long_text"},
			},
			[]map[string]any{{"name": "Birth certificate", "required": true}, {"name": "Photo", "help": "Passport size"}},
		))
		requireStatus(t, res, http.StatusOK)
		first = decodeData[roundDetail](t, res)
		assert.Equal(t, []string{"Previous school", "Shift", "Notes"}, labels(first.Fields))
		assert.EqualValues(t, 1, first.Fields[0].Position)
		assert.EqualValues(t, 3, first.Fields[2].Position)
		assert.True(t, first.Fields[0].Required)
		require.NotNil(t, first.Fields[0].Help)
		assert.Equal(t, []string{"Morning", "Day"}, first.Fields[1].Options)
		assert.Equal(t, []string{}, first.Fields[0].Options)
		require.Len(t, first.Documents, 2)
		assert.Equal(t, "Birth certificate", first.Documents[0].Name)
		assert.Nil(t, first.Documents[0].Help)
	})

	t.Run("items with an id are edited in place, reordered, and missing ones deleted", func(t *testing.T) {
		f := first.Fields
		res := put(formBody(
			[]map[string]any{
				// Notes moves to the front, Previous school is renamed, Shift is dropped, one is added.
				{"id": f[2].ID, "label": "Notes", "kind": "long_text"},
				{"id": f[0].ID, "label": "School before", "kind": "text"},
				{"label": "Age", "kind": "number", "required": true},
			},
			[]map[string]any{{"id": first.Documents[1].ID, "name": "Photo"}},
		))
		requireStatus(t, res, http.StatusOK)
		got := decodeData[roundDetail](t, res)
		assert.Equal(t, []string{"Notes", "School before", "Age"}, labels(got.Fields))
		assert.Equal(t, f[2].ID, got.Fields[0].ID, "ids are kept")
		assert.Equal(t, f[0].ID, got.Fields[1].ID)
		assert.False(t, got.Fields[1].Required, "fields left out of the body reset")
		require.Len(t, got.Documents, 1)
		assert.Equal(t, first.Documents[1].ID, got.Documents[0].ID)
		assert.EqualValues(t, 1, got.Documents[0].Position)
		assert.Nil(t, got.Documents[0].Help, "help left out is cleared")
		first = got
	})

	t.Run("two items swap positions in one request", func(t *testing.T) {
		a, b := first.Fields[0], first.Fields[1]
		res := put(formBody([]map[string]any{
			{"id": b.ID, "label": b.Label, "kind": b.Kind},
			{"id": a.ID, "label": a.Label, "kind": a.Kind},
			{"id": first.Fields[2].ID, "label": "Age", "kind": "number"},
		}, nil))
		requireStatus(t, res, http.StatusOK)
		got := decodeData[roundDetail](t, res)
		assert.Equal(t, []string{b.Label, a.Label, "Age"}, labels(got.Fields))
		assert.Empty(t, got.Documents, "an empty list removes them all")
		first = got
	})

	t.Run("an id from another round is refused and nothing changes", func(t *testing.T) {
		other := e.createRound(admin, e.roundBody(levels[0], year, nil))
		res := e.call(http.MethodPut, roundPath(other.ID)+"/form", formBody(
			[]map[string]any{{"label": "Mine", "kind": "text"}}, []map[string]any{{"name": "Doc"}}), admin)
		requireStatus(t, res, http.StatusOK)
		foreign := decodeData[roundDetail](t, res)

		requireStatus(t, put(formBody([]map[string]any{{"id": foreign.Fields[0].ID, "label": "Stolen", "kind": "text"}}, nil)),
			http.StatusBadRequest, constants.InvalidReference)
		requireStatus(t, put(formBody(nil, []map[string]any{{"id": foreign.Documents[0].ID, "name": "Stolen"}})),
			http.StatusBadRequest, constants.InvalidReference)
		requireStatus(t, put(formBody([]map[string]any{{"id": missingID, "label": "Gone", "kind": "text"}}, nil)),
			http.StatusBadRequest, constants.InvalidReference)

		got := decodeData[roundDetail](t, e.call(http.MethodGet, path[:len(path)-len("/form")], nil, admin))
		assert.Equal(t, labels(first.Fields), labels(got.Fields), "the failed request changed nothing")
		unchanged := decodeData[roundDetail](t, e.call(http.MethodGet, roundPath(other.ID), nil, admin))
		assert.Equal(t, []string{"Mine"}, labels(unchanged.Fields))
	})

	t.Run("an id listed twice is refused", func(t *testing.T) {
		id := first.Fields[0].ID
		requireStatus(t, put(formBody([]map[string]any{
			{"id": id, "label": "One", "kind": "text"}, {"id": id, "label": "Two", "kind": "text"},
		}, nil)), http.StatusBadRequest, constants.ValidationFailed)
	})

	t.Run("choice questions need 1 to 30 distinct options, others none", func(t *testing.T) {
		cases := []struct {
			name  string
			field map[string]any
			path  string
		}{
			{"no options", map[string]any{"label": "Q", "kind": "choice"}, "fields[0].options"},
			{"empty list", map[string]any{"label": "Q", "kind": "choice", "options": []string{}}, "fields[0].options"},
			{"duplicates ignoring case", map[string]any{"label": "Q", "kind": "choice", "options": []string{"Yes", "yes "}}, "fields[0].options"},
			{"options on a text question", map[string]any{"label": "Q", "kind": "text", "options": []string{"A"}}, "fields[0].options"},
		}
		for _, tc := range cases {
			res := put(formBody([]map[string]any{tc.field}, nil))
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
			require.NotEmpty(t, res.Body.Errors, tc.name)
			assert.Equal(t, tc.path, res.Body.Errors[0].Field, tc.name)
		}

		thirtyOne := make([]string, 31)
		for i := range thirtyOne {
			thirtyOne[i] = strings.Repeat("o", i+1)
		}
		requireStatus(t, put(formBody([]map[string]any{{"label": "Q", "kind": "choice", "options": thirtyOne}}, nil)),
			http.StatusBadRequest, constants.ValidationFailed)
		requireStatus(t, put(formBody([]map[string]any{{"label": "Q", "kind": "choice", "options": []string{strings.Repeat("x", 81)}}}, nil)),
			http.StatusBadRequest, constants.ValidationFailed)
		requireStatus(t, put(formBody([]map[string]any{{"label": "Q", "kind": "choice", "options": []string{"A", "  "}}}, nil)),
			http.StatusBadRequest, constants.ValidationFailed)

		thirty := thirtyOne[:30]
		requireStatus(t, put(formBody([]map[string]any{{"label": "Q", "kind": "choice", "options": thirty}}, nil)), http.StatusOK)
	})

	t.Run("labels and names are unique ignoring case", func(t *testing.T) {
		res := put(formBody([]map[string]any{{"label": "Name", "kind": "text"}, {"label": "NAME ", "kind": "text"}}, nil))
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, "fields[1].label", res.Body.Errors[0].Field)

		res = put(formBody(nil, []map[string]any{{"name": "Photo"}, {"name": "photo"}}))
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, "documents[1].name", res.Body.Errors[0].Field)
	})

	t.Run("limits and kinds are validated", func(t *testing.T) {
		thirtyOne := make([]map[string]any, 31)
		for i := range thirtyOne {
			thirtyOne[i] = map[string]any{"label": strings.Repeat("l", i+1), "kind": "text"}
		}
		requireStatus(t, put(formBody(thirtyOne, nil)), http.StatusBadRequest, constants.ValidationFailed)

		docs := make([]map[string]any, 16)
		for i := range docs {
			docs[i] = map[string]any{"name": strings.Repeat("d", i+1)}
		}
		requireStatus(t, put(formBody(nil, docs)), http.StatusBadRequest, constants.ValidationFailed)

		requireStatus(t, put(formBody([]map[string]any{{"label": "Q", "kind": "file"}}, nil)), http.StatusBadRequest, constants.ValidationFailed)
		requireStatus(t, put(formBody([]map[string]any{{"label": " ", "kind": "text"}}, nil)), http.StatusBadRequest, constants.ValidationFailed)
		requireStatus(t, put(formBody([]map[string]any{{"label": strings.Repeat("l", 121), "kind": "text"}}, nil)), http.StatusBadRequest, constants.ValidationFailed)
		requireStatus(t, put(formBody([]map[string]any{{"label": "Q", "kind": "text", "help": strings.Repeat("h", 301)}}, nil)), http.StatusBadRequest, constants.ValidationFailed)
		requireStatus(t, put(map[string]any{"fields": []any{}}), http.StatusBadRequest, constants.ValidationFailed)
	})

	t.Run("a missing round is 404", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPut, roundPath(missingID)+"/form", formBody(nil, nil), admin), http.StatusNotFound)
	})
}

func TestRoundFormLocks(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4100)
	_, levels := e.program("year", 1)

	t.Run("drafts don't lock the form", func(t *testing.T) {
		round := e.createRound(admin, e.roundBody(levels[0], year, nil))
		e.apply(round.ID, "draft")
		requireStatus(t, e.call(http.MethodPut, roundPath(round.ID)+"/form",
			formBody([]map[string]any{{"label": "Q", "kind": "text"}}, nil), admin), http.StatusOK)
	})

	for _, status := range []string{"submitted", "shortlisted", "waitlisted", "accepted", "rejected", "withdrawn"} {
		t.Run(status+" applications lock it", func(t *testing.T) {
			round := e.createRound(admin, e.roundBody(levels[0], year, nil))
			requireStatus(t, e.call(http.MethodPut, roundPath(round.ID)+"/form",
				formBody([]map[string]any{{"label": "Q", "kind": "text"}}, nil), admin), http.StatusOK)
			e.apply(round.ID, status)

			res := e.call(http.MethodPut, roundPath(round.ID)+"/form",
				formBody([]map[string]any{{"label": "Changed", "kind": "text"}}, nil), admin)
			requireStatus(t, res, http.StatusConflict, constants.FormLocked)
			assert.Equal(t, "Someone has applied, so the form can't change any more", res.Body.Message)
			got := decodeData[roundDetail](t, e.call(http.MethodGet, roundPath(round.ID), nil, admin))
			assert.Equal(t, []string{"Q"}, labels(got.Fields))
			assert.True(t, got.FormLocked)
		})
	}
}

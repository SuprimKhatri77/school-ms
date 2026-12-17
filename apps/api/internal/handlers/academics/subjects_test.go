package academics

import (
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

func TestSubjects(t *testing.T) {
	e := newTestEnv(t)
	code := unique("MATH")

	t.Run("create upper-cases the code and defaults to active", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/subjects", map[string]any{
			"code": " " + code + " ", "name": "Mathematics", "credit_hours": 3,
		})
		requireStatus(t, res, http.StatusCreated)
		got := decodeData[subject](t, res)
		assert.Equal(t, code, got.Code)
		assert.Equal(t, "Mathematics", got.Name)
		assert.True(t, got.IsActive)
		require.NotNil(t, got.CreditHours)
		assert.InDelta(t, 3.0, *got.CreditHours, 0.001)
		assert.Nil(t, got.Description)
	})

	t.Run("a code differing only by case is a duplicate", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/subjects", map[string]any{"code": lower(code), "name": "Maths again"})
		requireStatus(t, res, http.StatusConflict, constants.AlreadyExists)
	})

	t.Run("invalid bodies are a 400 with field errors", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/subjects", map[string]any{"code": "MATH 101", "name": "", "credit_hours": 0.0})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		fields := map[string]bool{}
		for _, fe := range res.Body.Errors {
			fields[fe.Field] = true
		}
		assert.True(t, fields["code"] && fields["name"], res.Raw)
	})

	t.Run("credit hours below one decimal place are a 400, not a database error", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/subjects", map[string]any{"code": unique("S"), "name": "Tiny", "credit_hours": 0.04})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		require.Len(t, res.Body.Errors, 1, res.Raw)
		assert.Equal(t, "credit_hours", res.Body.Errors[0].Field)
	})

	t.Run("a NUL character in text is a 400, not a database error", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/subjects", map[string]any{"code": unique("S"), "name": "a\x00b"})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		requireStatus(t, e.call(http.MethodGet, "/admin/subjects?q=%00", nil), http.StatusBadRequest, constants.InvalidQueryParam)
	})

	existing := e.subject()
	path := "/admin/subjects/" + utils.UUIDText(existing.ID)

	t.Run("get, update and clear optional fields", func(t *testing.T) {
		res := e.call(http.MethodGet, path, nil)
		requireStatus(t, res, http.StatusOK)

		res = e.call(http.MethodPut, path, map[string]any{
			"code": existing.Code, "name": "Renamed", "description": "  ", "is_active": false,
		})
		requireStatus(t, res, http.StatusOK)
		got := decodeData[subject](t, res)
		assert.Equal(t, "Renamed", got.Name)
		assert.False(t, got.IsActive)
		assert.Nil(t, got.Description, "a blank description is stored as none")
		assert.Nil(t, got.CreditHours)
	})

	t.Run("list searches code and name, filters by active, and pages", func(t *testing.T) {
		res := e.call(http.MethodGet, "/admin/subjects?q="+code+"&limit=5", nil)
		requireStatus(t, res, http.StatusOK)
		items := decodeData[[]subject](t, res)
		require.Len(t, items, 1)
		assert.Equal(t, code, items[0].Code)
		meta, ok := res.Body.Meta.(map[string]any)
		require.True(t, ok, res.Raw)
		assert.EqualValues(t, 1, meta["total"])

		res = e.call(http.MethodGet, "/admin/subjects?q="+existing.Code+"&is_active=true", nil)
		requireStatus(t, res, http.StatusOK)
		assert.Empty(t, decodeData[[]subject](t, res), "the subject was made inactive")

		res = e.call(http.MethodGet, "/admin/subjects?limit=500", nil)
		requireStatus(t, res, http.StatusBadRequest, constants.InvalidQueryParam)
	})

	t.Run("a percent sign in the search matches itself", func(t *testing.T) {
		res := e.call(http.MethodGet, "/admin/subjects?q=%25", nil)
		requireStatus(t, res, http.StatusOK)
		assert.Empty(t, decodeData[[]subject](t, res))
	})

	t.Run("missing and malformed ids", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, "/admin/subjects/"+missingID, nil), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPut, "/admin/subjects/"+missingID, map[string]any{"code": unique("X"), "name": "X"}), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodDelete, "/admin/subjects/"+missingID, nil), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodGet, "/admin/subjects/nope", nil), http.StatusBadRequest, constants.InvalidIDFormat)
	})

	t.Run("a subject in a curriculum can't be deleted", func(t *testing.T) {
		_, levels := e.program("year", 1)
		used := e.subject()
		require.NoError(t, e.q.InsertCurriculumSubjects(t.Context(), insertCurriculum(levels[0].ID, used.ID)))

		res := e.call(http.MethodDelete, "/admin/subjects/"+utils.UUIDText(used.ID), nil)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
	})

	t.Run("delete", func(t *testing.T) {
		res := e.call(http.MethodDelete, path, nil)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, response.Body{Success: true, Message: "Subject deleted"}, res.Body)
		requireStatus(t, e.call(http.MethodGet, path, nil), http.StatusNotFound)
	})
}

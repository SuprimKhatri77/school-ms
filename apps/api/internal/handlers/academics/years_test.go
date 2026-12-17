package academics

import (
	"context"
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

func yearBody(name, starts, ends string) map[string]any {
	return map[string]any{"name": name, "starts_on": starts, "ends_on": ends}
}

func TestAcademicYears(t *testing.T) {
	e := newTestEnv(t)
	name := unique("Y")

	var created academicYearDetail
	t.Run("create returns the year with no terms", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/academic-years", yearBody(name, "3100-01-01", "3100-12-31"))
		requireStatus(t, res, http.StatusCreated)
		created = decodeData[academicYearDetail](t, res)
		assert.Equal(t, "3100-01-01", created.StartsOn)
		assert.False(t, created.IsCurrent)
		assert.NotNil(t, created.Terms)
		assert.Empty(t, created.Terms)
	})
	path := "/admin/academic-years/" + created.ID

	t.Run("end before start is INVALID_DATES", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/academic-years", yearBody(unique("Y"), "3200-12-31", "3200-01-01"))
		requireStatus(t, res, http.StatusBadRequest, constants.InvalidDates)
	})

	t.Run("an overlapping year is DATES_OVERLAP", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/academic-years", yearBody(unique("Y"), "3100-06-01", "3101-05-31"))
		requireStatus(t, res, http.StatusConflict, constants.DatesOverlap)
	})

	t.Run("a name differing only by case is a duplicate", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/academic-years", yearBody(lower(name), "3300-01-01", "3300-12-31"))
		requireStatus(t, res, http.StatusConflict, constants.AlreadyExists)
	})

	t.Run("get, update and list", func(t *testing.T) {
		res := e.call(http.MethodGet, path, nil)
		requireStatus(t, res, http.StatusOK)

		res = e.call(http.MethodPut, path, yearBody(name, "3100-01-01", "3101-01-31"))
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "3101-01-31", decodeData[academicYearDetail](t, res).EndsOn)

		res = e.call(http.MethodGet, "/admin/academic-years", nil)
		requireStatus(t, res, http.StatusOK)
		found := false
		for _, y := range decodeData[[]academicYearListItem](t, res) {
			if y.ID == created.ID {
				found = true
				assert.Equal(t, 0, y.TermCount)
			}
		}
		assert.True(t, found)
	})

	t.Run("make-current leaves exactly one current year", func(t *testing.T) {
		other := e.year(3400)
		res := e.call(http.MethodPost, path+"/make-current", nil)
		requireStatus(t, res, http.StatusOK)
		assert.True(t, decodeData[academicYearDetail](t, res).IsCurrent)

		res = e.call(http.MethodPost, "/admin/academic-years/"+utils.UUIDText(other.ID)+"/make-current", nil)
		requireStatus(t, res, http.StatusOK)

		var n int
		require.NoError(t, e.tx.QueryRow(context.Background(), "SELECT COUNT(*) FROM academic_years WHERE is_current").Scan(&n))
		assert.Equal(t, 1, n)
		current, err := e.q.GetCurrentAcademicYear(context.Background())
		require.NoError(t, err)
		assert.Equal(t, other.ID, current.ID)
	})

	t.Run("missing and malformed ids", func(t *testing.T) {
		missing := "/admin/academic-years/" + missingID
		requireStatus(t, e.call(http.MethodGet, missing, nil), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPut, missing, yearBody(unique("Y"), "3500-01-01", "3500-12-31")), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodDelete, missing, nil), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPost, missing+"/make-current", nil), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPost, missing+"/terms", yearBody("T", "3500-01-01", "3500-02-01")), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodGet, "/admin/academic-years/nope", nil), http.StatusBadRequest, constants.InvalidIDFormat)
		requireStatus(t, e.call(http.MethodPut, "/admin/academic-terms/"+missingID, yearBody("T", "3500-01-01", "3500-02-01")), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodDelete, "/admin/academic-terms/"+missingID, nil), http.StatusNotFound, constants.NotFound)
	})
}

func TestAcademicTerms(t *testing.T) {
	e := newTestEnv(t)
	year := e.year(3100)
	yearPath := "/admin/academic-years/" + utils.UUIDText(year.ID)

	var first academicTerm
	t.Run("create a term and see it in the year", func(t *testing.T) {
		res := e.call(http.MethodPost, yearPath+"/terms", yearBody("First term", "3100-01-01", "3100-05-31"))
		requireStatus(t, res, http.StatusCreated)
		first = decodeData[academicTerm](t, res)
		assert.Equal(t, utils.UUIDText(year.ID), first.AcademicYearID)

		res = e.call(http.MethodGet, yearPath, nil)
		requireStatus(t, res, http.StatusOK)
		assert.Len(t, decodeData[academicYearDetail](t, res).Terms, 1)
	})
	termPath := "/admin/academic-terms/" + first.ID

	t.Run("a term outside the year is DATES_OUTSIDE_YEAR", func(t *testing.T) {
		res := e.call(http.MethodPost, yearPath+"/terms", yearBody("Late", "3100-12-01", "3101-01-31"))
		requireStatus(t, res, http.StatusBadRequest, constants.DatesOutsideYear)
	})

	t.Run("overlapping terms are DATES_OVERLAP", func(t *testing.T) {
		res := e.call(http.MethodPost, yearPath+"/terms", yearBody("Overlap", "3100-05-01", "3100-08-31"))
		requireStatus(t, res, http.StatusConflict, constants.DatesOverlap)
	})

	t.Run("end before start is INVALID_DATES", func(t *testing.T) {
		res := e.call(http.MethodPost, yearPath+"/terms", yearBody("Backwards", "3100-08-31", "3100-08-01"))
		requireStatus(t, res, http.StatusBadRequest, constants.InvalidDates)
	})

	t.Run("update a term", func(t *testing.T) {
		res := e.call(http.MethodPut, termPath, yearBody("Spring", "3100-01-01", "3100-06-30"))
		requireStatus(t, res, http.StatusOK)
		got := decodeData[academicTerm](t, res)
		assert.Equal(t, "Spring", got.Name)
		assert.Equal(t, "3100-06-30", got.EndsOn)
	})

	t.Run("shrinking the year past a term is DATES_OUTSIDE_YEAR", func(t *testing.T) {
		res := e.call(http.MethodPut, yearPath, yearBody(year.Name, "3100-03-01", "3100-12-31"))
		requireStatus(t, res, http.StatusBadRequest, constants.DatesOutsideYear)
	})

	t.Run("delete a term", func(t *testing.T) {
		res := e.call(http.MethodDelete, termPath, nil)
		requireStatus(t, res, http.StatusOK)
		requireStatus(t, e.call(http.MethodDelete, termPath, nil), http.StatusNotFound)
	})
}

func TestAcademicYearDeletes(t *testing.T) {
	e := newTestEnv(t)

	t.Run("a year with a section is IN_USE", func(t *testing.T) {
		year := e.year(3200)
		_, levels := e.program("year", 1)
		e.section(levels[0], year, db.AcademicTerm{})
		res := e.call(http.MethodDelete, "/admin/academic-years/"+utils.UUIDText(year.ID), nil)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
	})

	t.Run("a year with an admission round is IN_USE", func(t *testing.T) {
		year := e.year(3250)
		_, levels := e.program("year", 1)
		e.round(levels[0], year, db.AcademicTerm{})
		res := e.call(http.MethodDelete, "/admin/academic-years/"+utils.UUIDText(year.ID), nil)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
		assert.Contains(t, res.Body.Message, "admission rounds")
	})

	t.Run("a term with an admission round is IN_USE", func(t *testing.T) {
		year := e.year(3350)
		term := e.term(year, 1)
		_, levels := e.program("term", 1)
		e.round(levels[0], year, term)
		res := e.call(http.MethodDelete, "/admin/academic-terms/"+utils.UUIDText(term.ID), nil)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
	})

	t.Run("a term with a section is IN_USE", func(t *testing.T) {
		year := e.year(3300)
		term := e.term(year, 1)
		_, levels := e.program("term", 1)
		e.section(levels[0], year, term)
		res := e.call(http.MethodDelete, "/admin/academic-terms/"+utils.UUIDText(term.ID), nil)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
	})

	t.Run("deleting a year deletes its terms", func(t *testing.T) {
		year := e.year(3100)
		term := e.term(year, 1)
		res := e.call(http.MethodDelete, "/admin/academic-years/"+utils.UUIDText(year.ID), nil)
		requireStatus(t, res, http.StatusOK)
		_, err := e.q.GetAcademicTerm(context.Background(), term.ID)
		require.Error(t, err)
	})
}

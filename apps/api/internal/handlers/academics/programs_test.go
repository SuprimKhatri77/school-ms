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

func programPath(p db.Program) string { return "/admin/programs/" + utils.UUIDText(p.ID) }

func levelNames(p programDetail) []string {
	names := make([]string, 0, len(p.Levels))
	for _, l := range p.Levels {
		names = append(names, l.Name)
	}
	return names
}

func levelBody(id, name string) map[string]any {
	if id == "" {
		return map[string]any{"name": name}
	}
	return map[string]any{"id": id, "name": name}
}

func (e *testEnv) programDetail(p db.Program) programDetail {
	e.t.Helper()
	res := e.call(http.MethodGet, programPath(p), nil)
	requireStatus(e.t, res, http.StatusOK)
	return decodeData[programDetail](e.t, res)
}

func TestProgramCreateAndGet(t *testing.T) {
	e := newTestEnv(t)
	code := unique("BSC")

	t.Run("create with levels numbers them from 1", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/programs", map[string]any{
			"code": lower(code), "name": "Bachelor of Science", "advances_by": "term",
			"levels": []map[string]any{{"name": "Semester 1"}, {"name": "Semester 2"}, {"name": "Semester 3"}},
		})
		requireStatus(t, res, http.StatusCreated)
		got := decodeData[programDetail](t, res)
		assert.Equal(t, code, got.Code)
		assert.True(t, got.IsActive)
		assert.Equal(t, "term", got.AdvancesBy)
		require.Len(t, got.Levels, 3)
		for i, l := range got.Levels {
			assert.Equal(t, i+1, l.Position)
			assert.NotNil(t, l.Subjects)
		}

		res = e.call(http.MethodGet, "/admin/programs/"+got.ID, nil)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, []string{"Semester 1", "Semester 2", "Semester 3"}, levelNames(decodeData[programDetail](t, res)))
	})

	t.Run("create without levels", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/programs", map[string]any{
			"code": unique("NOLV"), "name": "No levels", "advances_by": "year",
		})
		requireStatus(t, res, http.StatusCreated)
		got := decodeData[programDetail](t, res)
		assert.NotNil(t, got.Levels)
		assert.Empty(t, got.Levels)
	})

	t.Run("level names must differ ignoring case", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/programs", map[string]any{
			"code": unique("DUPL"), "name": "Dup levels", "advances_by": "year",
			"levels": []map[string]any{{"name": "Grade 1"}, {"name": "grade 1"}},
		})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	})

	t.Run("a code differing only by case is a duplicate", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/programs", map[string]any{
			"code": lower(code), "name": "Again", "advances_by": "year",
		})
		requireStatus(t, res, http.StatusConflict, constants.AlreadyExists)
	})

	t.Run("invalid bodies are a 400", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/programs", map[string]any{
			"code": unique("BAD"), "name": "Bad", "advances_by": "month",
		})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	})

	t.Run("list includes level counts", func(t *testing.T) {
		p, _ := e.program("year", 2)
		res := e.call(http.MethodGet, "/admin/programs", nil)
		requireStatus(t, res, http.StatusOK)
		found := false
		for _, item := range decodeData[[]programListItem](t, res) {
			if item.ID == utils.UUIDText(p.ID) {
				found = true
				assert.Equal(t, 2, item.LevelCount)
			}
		}
		assert.True(t, found)
	})

	t.Run("missing and malformed IDs", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, "/admin/programs/"+missingID, nil), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodGet, "/admin/programs/nope", nil), http.StatusBadRequest, constants.InvalidIDFormat)
		requireStatus(t, e.call(http.MethodPut, "/admin/programs/"+missingID, map[string]any{
			"code": unique("X"), "name": "X", "advances_by": "year",
		}), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodDelete, "/admin/programs/"+missingID, nil), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPut, "/admin/programs/"+missingID+"/levels", map[string]any{
			"levels": []map[string]any{{"name": "A"}},
		}), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPut, "/admin/program-levels/"+missingID+"/subjects", map[string]any{
			"subjects": []any{},
		}), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.call(http.MethodPut, "/admin/program-levels/nope/subjects", map[string]any{
			"subjects": []any{},
		}), http.StatusBadRequest, constants.InvalidIDFormat)
	})
}

func TestProgramUpdate(t *testing.T) {
	e := newTestEnv(t)

	t.Run("update fields and switch advances_by without sections", func(t *testing.T) {
		p, _ := e.program("year", 1)
		res := e.call(http.MethodPut, programPath(p), map[string]any{
			"code": lower(p.Code), "name": "Renamed", "description": "About it", "advances_by": "term", "is_active": false,
		})
		requireStatus(t, res, http.StatusOK)
		got := decodeData[programDetail](t, res)
		assert.Equal(t, p.Code, got.Code)
		assert.Equal(t, "Renamed", got.Name)
		require.NotNil(t, got.Description)
		assert.Equal(t, "term", got.AdvancesBy)
		assert.False(t, got.IsActive)
		assert.Len(t, got.Levels, 1)
	})

	t.Run("advances_by is locked once an admission round exists", func(t *testing.T) {
		p, levels := e.program("year", 1)
		e.round(levels[0], e.year(3201), db.AcademicTerm{})
		res := e.call(http.MethodPut, programPath(p), map[string]any{
			"code": p.Code, "name": p.Name, "advances_by": "term",
		})
		requireStatus(t, res, http.StatusConflict, constants.AdvancesByLocked)
		assert.Equal(t, "This program has sections or admission rounds, so it can't switch between yearly and term-based", res.Body.Message)
	})

	t.Run("advances_by is locked once a section exists", func(t *testing.T) {
		p, levels := e.program("year", 1)
		e.section(levels[0], e.year(3200), db.AcademicTerm{})
		res := e.call(http.MethodPut, programPath(p), map[string]any{
			"code": p.Code, "name": p.Name, "advances_by": "term",
		})
		requireStatus(t, res, http.StatusConflict, constants.AdvancesByLocked)

		res = e.call(http.MethodPut, programPath(p), map[string]any{
			"code": p.Code, "name": "Still editable", "advances_by": "year",
		})
		requireStatus(t, res, http.StatusOK)
	})
}

func TestProgramSetLevels(t *testing.T) {
	e := newTestEnv(t)

	t.Run("reorder, swap names, add and remove", func(t *testing.T) {
		p, levels := e.program("year", 3)
		id := func(i int) string { return utils.UUIDText(levels[i].ID) }
		a, b, c := levels[0].Name, levels[1].Name, levels[2].Name

		res := e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody(id(2), c), levelBody(id(1), b), levelBody(id(0), a)},
		})
		requireStatus(t, res, http.StatusOK)
		got := decodeData[programDetail](t, res)
		assert.Equal(t, []string{c, b, a}, levelNames(got))
		assert.Equal(t, id(2), got.Levels[0].ID)

		res = e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody(id(2), a), levelBody(id(1), c), levelBody(id(0), b)},
		})
		requireStatus(t, res, http.StatusOK)
		got = decodeData[programDetail](t, res)
		assert.Equal(t, []string{a, c, b}, levelNames(got))
		assert.Equal(t, id(2), got.Levels[0].ID)

		res = e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody(id(0), "First"), levelBody("", "Brand new")},
		})
		requireStatus(t, res, http.StatusOK)
		got = decodeData[programDetail](t, res)
		require.Len(t, got.Levels, 2)
		assert.Equal(t, []string{"First", "Brand new"}, levelNames(got))
		assert.Equal(t, 2, got.Levels[1].Position)
		assert.Equal(t, id(0), got.Levels[0].ID)
	})

	t.Run("removing a level removes its curriculum", func(t *testing.T) {
		p, levels := e.program("year", 2)
		s := e.subject()
		require.NoError(t, e.q.InsertCurriculumSubjects(context.Background(), insertCurriculum(levels[1].ID, s.ID)))
		res := e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody(utils.UUIDText(levels[0].ID), levels[0].Name)},
		})
		requireStatus(t, res, http.StatusOK)
		assert.Len(t, decodeData[programDetail](t, res).Levels, 1)
		rows, err := e.q.ListProgramCurriculum(context.Background(), p.ID)
		require.NoError(t, err)
		assert.Empty(t, rows)
	})

	t.Run("a level with sections can't be removed", func(t *testing.T) {
		p, levels := e.program("year", 2)
		e.section(levels[1], e.year(3210), db.AcademicTerm{})
		before := e.programDetail(p)
		res := e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody(utils.UUIDText(levels[0].ID), "Renamed")},
		})
		requireStatus(t, res, http.StatusConflict, constants.InUse)
		assert.Equal(t, before, e.programDetail(p))
	})

	t.Run("a level with an admission round can't be removed", func(t *testing.T) {
		p, levels := e.program("year", 2)
		e.round(levels[1], e.year(3211), db.AcademicTerm{})
		before := e.programDetail(p)
		res := e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody(utils.UUIDText(levels[0].ID), "Renamed")},
		})
		requireStatus(t, res, http.StatusConflict, constants.InUse)
		assert.Contains(t, res.Body.Message, "admission rounds")
		assert.Equal(t, before, e.programDetail(p))
	})

	t.Run("a level of another program is rejected", func(t *testing.T) {
		p, _ := e.program("year", 1)
		_, other := e.program("year", 1)
		res := e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody(utils.UUIDText(other[0].ID), "Stolen")},
		})
		requireStatus(t, res, http.StatusBadRequest, constants.InvalidReference)
	})

	t.Run("duplicate names, repeated IDs and empty lists are rejected", func(t *testing.T) {
		p, levels := e.program("year", 1)
		id := utils.UUIDText(levels[0].ID)
		res := e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody("", "Same"), levelBody("", "SAME")},
		})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		res = e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{
			"levels": []map[string]any{levelBody(id, "One"), levelBody(id, "Two")},
		})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		res = e.call(http.MethodPut, programPath(p)+"/levels", map[string]any{"levels": []any{}})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	})
}

func TestProgramCurriculum(t *testing.T) {
	e := newTestEnv(t)
	p, levels := e.program("year", 2)
	path := "/admin/program-levels/" + utils.UUIDText(levels[0].ID) + "/subjects"
	s1, s2 := e.subject(), e.subject()

	subjectsOf := func(res result) []curriculumSubject {
		requireStatus(t, res, http.StatusOK)
		return decodeData[programDetail](t, res).Levels[0].Subjects
	}

	t.Run("set with an elective, then replace, then clear", func(t *testing.T) {
		got := subjectsOf(e.call(http.MethodPut, path, map[string]any{"subjects": []map[string]any{
			{"subject_id": utils.UUIDText(s1.ID)},
			{"subject_id": utils.UUIDText(s2.ID), "is_elective": true},
		}}))
		require.Len(t, got, 2)
		for _, s := range got {
			assert.Equal(t, s.SubjectID == utils.UUIDText(s2.ID), s.IsElective)
		}

		got = subjectsOf(e.call(http.MethodPut, path, map[string]any{"subjects": []map[string]any{
			{"subject_id": utils.UUIDText(s2.ID)},
		}}))
		require.Len(t, got, 1)
		assert.Equal(t, s2.Code, got[0].Code)
		assert.False(t, got[0].IsElective)

		got = subjectsOf(e.call(http.MethodPut, path, map[string]any{"subjects": []any{}}))
		assert.NotNil(t, got)
		assert.Empty(t, got)
	})

	t.Run("unknown and duplicate subjects are rejected", func(t *testing.T) {
		res := e.call(http.MethodPut, path, map[string]any{"subjects": []map[string]any{{"subject_id": missingID}}})
		requireStatus(t, res, http.StatusBadRequest, constants.InvalidReference)

		res = e.call(http.MethodPut, path, map[string]any{"subjects": []map[string]any{
			{"subject_id": utils.UUIDText(s1.ID)}, {"subject_id": utils.UUIDText(s1.ID)},
		}})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	})

	t.Run("a program with a curriculum can't be deleted while it has sections, but can otherwise", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPut, path, map[string]any{"subjects": []map[string]any{
			{"subject_id": utils.UUIDText(s1.ID)},
		}}), http.StatusOK)

		withSections, secLevels := e.program("year", 1)
		e.section(secLevels[0], e.year(3220), db.AcademicTerm{})
		requireStatus(t, e.call(http.MethodDelete, programPath(withSections), nil), http.StatusConflict, constants.InUse)
		requireStatus(t, e.call(http.MethodGet, programPath(withSections), nil), http.StatusOK)

		withRound, roundLevels := e.program("year", 1)
		e.round(roundLevels[0], e.year(3221), db.AcademicTerm{})
		requireStatus(t, e.call(http.MethodDelete, programPath(withRound), nil), http.StatusConflict, constants.InUse)
		requireStatus(t, e.call(http.MethodGet, programPath(withRound), nil), http.StatusOK)

		requireStatus(t, e.call(http.MethodDelete, programPath(p), nil), http.StatusOK)
		requireStatus(t, e.call(http.MethodGet, programPath(p), nil), http.StatusNotFound, constants.NotFound)
		_, err := e.q.GetProgramLevel(context.Background(), levels[0].ID)
		assert.Error(t, err, "levels go with the program")
	})
}

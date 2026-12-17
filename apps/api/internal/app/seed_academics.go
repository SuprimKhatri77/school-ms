package app

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	bs "github.com/suprimkhatri77/go-bs"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// The sample academic structure: a school running Nursery to Grade 12 by year,
// and a university program running eight semesters. Development only, so the
// dashboards have something to show.

type sampleSubject struct {
	code, name string
	credits    float64 // 0 for none
}

var schoolSubjects = []sampleSubject{
	{"ENG", "English", 0},
	{"NEP", "Nepali", 0},
	{"MATH", "Mathematics", 0},
	{"SCI", "Science", 0},
	{"SOC", "Social Studies", 0},
	{"COMP", "Computer Science", 0},
}

var csitSubjects = []sampleSubject{
	{"CSC109", "Introduction to Information Technology", 3},
	{"CSC110", "C Programming", 3},
	{"CSC111", "Digital Logic", 3},
	{"MTH112", "Mathematics I", 3},
	{"PHY113", "Physics", 3},
}

// sampleAcademics are the people the sample sections use.
type sampleAcademics struct {
	teacherID pgtype.UUID
	studentID pgtype.UUID
}

// seedSampleAcademics adds the sample structure to an empty database. If any
// of it was already set up, by an earlier seed or by hand, it changes nothing.
func seedSampleAcademics(ctx context.Context, conn database.TxStarter, people sampleAcademics, now time.Time) error {
	return database.InTx(ctx, conn, func(q *db.Queries) error {
		if exists, err := academicDataExists(ctx, q); err != nil || exists {
			if exists {
				slog.Info("academic data already exists, skipping the sample academic structure")
			}
			return err
		}

		if _, err := q.UpsertInstitution(ctx, db.UpsertInstitutionParams{
			Name:      "Sample Academy",
			ShortName: text("SA"),
			Kind:      "college",
			Email:     text("office@example.com"),
			Timezone:  "Asia/Kathmandu",
			Calendar:  "bs",
			Currency:  "NPR",
		}); err != nil {
			return fmt.Errorf("institution: %w", err)
		}

		year, terms, err := seedCurrentYear(ctx, q, now)
		if err != nil {
			return err
		}

		subjects := map[string]db.Subject{}
		for _, s := range append(append([]sampleSubject{}, schoolSubjects...), csitSubjects...) {
			params := db.CreateSubjectParams{Code: s.code, Name: s.name, IsActive: true}
			if s.credits > 0 {
				if err := params.CreditHours.Scan(strconv.FormatFloat(s.credits, 'f', -1, 64)); err != nil {
					return err
				}
			}
			subject, err := q.CreateSubject(ctx, params)
			if err != nil {
				return fmt.Errorf("subject %s: %w", s.code, err)
			}
			subjects[s.code] = subject
		}

		// School: Nursery, LKG, UKG, then Grade 1 to 12. The youngest study
		// three subjects; computing starts in Grade 4.
		school, err := q.CreateProgram(ctx, db.CreateProgramParams{
			Code: "SCHOOL", Name: "School (Nursery–Grade 12)", AdvancesBy: "year", IsActive: true,
		})
		if err != nil {
			return fmt.Errorf("school program: %w", err)
		}
		schoolLevels := []string{"Nursery", "LKG", "UKG"}
		for grade := 1; grade <= 12; grade++ {
			schoolLevels = append(schoolLevels, fmt.Sprintf("Grade %d", grade))
		}
		var grade5 db.ProgramLevel
		for i, name := range schoolLevels {
			level, err := q.CreateProgramLevel(ctx, db.CreateProgramLevelParams{ProgramID: school.ID, Position: int16(i + 1), Name: name})
			if err != nil {
				return fmt.Errorf("level %s: %w", name, err)
			}
			codes := []string{"ENG", "NEP", "MATH"}
			if i >= 3 {
				codes = append(codes, "SCI", "SOC")
			}
			if i >= 6 {
				codes = append(codes, "COMP")
			}
			if err := insertSampleCurriculum(ctx, q, level.ID, subjects, codes...); err != nil {
				return err
			}
			if name == "Grade 5" {
				grade5 = level
			}
		}

		// University: BSc CSIT, eight semesters, a curriculum for the first.
		csit, err := q.CreateProgram(ctx, db.CreateProgramParams{
			Code: "BSC-CSIT", Name: "BSc Computer Science and IT", AdvancesBy: "term", IsActive: true,
		})
		if err != nil {
			return fmt.Errorf("csit program: %w", err)
		}
		var semester1 db.ProgramLevel
		for i := 1; i <= 8; i++ {
			level, err := q.CreateProgramLevel(ctx, db.CreateProgramLevelParams{
				ProgramID: csit.ID, Position: int16(i), Name: fmt.Sprintf("Semester %d", i),
			})
			if err != nil {
				return fmt.Errorf("semester %d: %w", i, err)
			}
			if i == 1 {
				semester1 = level
			}
		}
		csitCodes := make([]string, 0, len(csitSubjects))
		for _, s := range csitSubjects {
			csitCodes = append(csitCodes, s.code)
		}
		if err := insertSampleCurriculum(ctx, q, semester1.ID, subjects, csitCodes...); err != nil {
			return err
		}

		// One section of each, with the demo teacher teaching and the demo
		// student enrolled in Grade 5.
		section5A, err := createSampleSection(ctx, q, db.CreateSectionParams{
			ProgramLevelID: grade5.ID, AcademicYearID: year.ID, Name: "A",
			ClassTeacherID: people.teacherID, Capacity: pgtype.Int4{Int32: 40, Valid: true},
		})
		if err != nil {
			return err
		}
		sectionCSIT, err := createSampleSection(ctx, q, db.CreateSectionParams{
			ProgramLevelID: semester1.ID, AcademicYearID: year.ID, AcademicTermID: terms[0].ID, Name: "A",
			Capacity: pgtype.Int4{Int32: 48, Valid: true},
		})
		if err != nil {
			return err
		}
		if err := assignSampleTeacher(ctx, q, section5A, subjects["MATH"], people.teacherID); err != nil {
			return err
		}
		if err := assignSampleTeacher(ctx, q, sectionCSIT, subjects["CSC110"], people.teacherID); err != nil {
			return err
		}
		if _, err := q.CreateEnrollment(ctx, db.CreateEnrollmentParams{
			StudentID: people.studentID, SectionID: section5A.ID, RollNumber: text("1"), EnrolledOn: year.StartsOn,
		}); err != nil {
			return fmt.Errorf("enrollment: %w", err)
		}

		slog.Info("seeded sample academic structure", "academic_year", year.Name, "programs", 2)
		return nil
	})
}

// academicDataExists reports whether the institution, any academic year,
// program or subject is already set up.
func academicDataExists(ctx context.Context, q *db.Queries) (bool, error) {
	if _, err := q.GetInstitution(ctx); err == nil {
		return true, nil
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return false, fmt.Errorf("institution: %w", err)
	}
	years, err := q.ListAcademicYears(ctx)
	if err != nil {
		return false, fmt.Errorf("list academic years: %w", err)
	}
	programs, err := q.ListPrograms(ctx)
	if err != nil {
		return false, fmt.Errorf("list programs: %w", err)
	}
	subjects, err := q.CountSubjects(ctx, db.CountSubjectsParams{})
	if err != nil {
		return false, fmt.Errorf("count subjects: %w", err)
	}
	return len(years) > 0 || len(programs) > 0 || subjects > 0, nil
}

// nepalTime is Nepal Standard Time, UTC+05:45 with no daylight saving, so the
// seed picks the year by the date in Nepal whatever the server's zone.
var nepalTime = time.FixedZone("NPT", (5*60+45)*60)

// seedCurrentYear creates the academic year around now and makes it current.
// Nepali school years follow the Bikram Sambat year, Baisakh 1 to the end of
// Chaitra, and are named by it; the two terms split at Kartik 1.
func seedCurrentYear(ctx context.Context, q *db.Queries, now time.Time) (db.AcademicYear, []db.AcademicTerm, error) {
	today, err := bs.ADToBS(now.In(nepalTime))
	if err != nil {
		return db.AcademicYear{}, nil, fmt.Errorf("today in BS: %w", err)
	}
	var start, midpoint, next time.Time
	for _, d := range []struct {
		out       *time.Time
		year, mon int
	}{
		{&start, today.Year, 1},    // Baisakh 1
		{&midpoint, today.Year, 7}, // Kartik 1
		{&next, today.Year + 1, 1}, // next Baisakh 1
	} {
		if *d.out, err = bs.BSToAD(bs.Date{Year: d.year, Month: d.mon, Day: 1}); err != nil {
			return db.AcademicYear{}, nil, fmt.Errorf("BS %d-%02d-01: %w", d.year, d.mon, err)
		}
	}
	end := next.AddDate(0, 0, -1)

	year, err := q.CreateAcademicYear(ctx, db.CreateAcademicYearParams{
		Name:     strconv.Itoa(today.Year),
		StartsOn: date(start),
		EndsOn:   date(end),
	})
	if err != nil {
		return db.AcademicYear{}, nil, fmt.Errorf("academic year: %w", err)
	}
	if err := q.ClearCurrentAcademicYear(ctx, year.ID); err != nil {
		return db.AcademicYear{}, nil, err
	}
	if year, err = q.SetCurrentAcademicYear(ctx, year.ID); err != nil {
		return db.AcademicYear{}, nil, err
	}

	terms := make([]db.AcademicTerm, 0, 2)
	for _, t := range []struct {
		name       string
		start, end time.Time
	}{
		{"First term", start, midpoint.AddDate(0, 0, -1)},
		{"Second term", midpoint, end},
	} {
		term, err := q.CreateAcademicTerm(ctx, db.CreateAcademicTermParams{
			AcademicYearID: year.ID, Name: t.name, StartsOn: date(t.start), EndsOn: date(t.end),
		})
		if err != nil {
			return db.AcademicYear{}, nil, fmt.Errorf("term %s: %w", t.name, err)
		}
		terms = append(terms, term)
	}
	return year, terms, nil
}

func insertSampleCurriculum(ctx context.Context, q *db.Queries, levelID pgtype.UUID, subjects map[string]db.Subject, codes ...string) error {
	ids := make([]pgtype.UUID, 0, len(codes))
	for _, code := range codes {
		ids = append(ids, subjects[code].ID)
	}
	if err := q.InsertCurriculumSubjects(ctx, db.InsertCurriculumSubjectsParams{
		ProgramLevelID: levelID, SubjectIds: ids, IsElectives: make([]bool, len(ids)),
	}); err != nil {
		return fmt.Errorf("curriculum: %w", err)
	}
	return nil
}

func createSampleSection(ctx context.Context, q *db.Queries, params db.CreateSectionParams) (db.Section, error) {
	section, err := q.CreateSection(ctx, params)
	if err != nil {
		return db.Section{}, fmt.Errorf("section: %w", err)
	}
	if err := q.CreateCoursesFromCurriculum(ctx, db.CreateCoursesFromCurriculumParams{
		SectionID: section.ID, ProgramLevelID: section.ProgramLevelID,
	}); err != nil {
		return db.Section{}, fmt.Errorf("courses: %w", err)
	}
	return section, nil
}

// assignSampleTeacher makes the teacher the lead of the section's course in
// subject.
func assignSampleTeacher(ctx context.Context, q *db.Queries, section db.Section, subject db.Subject, teacherID pgtype.UUID) error {
	courses, err := q.ListCoursesBySections(ctx, []pgtype.UUID{section.ID})
	if err != nil {
		return err
	}
	for _, c := range courses {
		if c.SubjectID == subject.ID {
			return q.InsertCourseTeachers(ctx, db.InsertCourseTeachersParams{
				CourseID: c.ID, TeacherIds: []pgtype.UUID{teacherID}, IsLeads: []bool{true},
			})
		}
	}
	return fmt.Errorf("section has no %s course", subject.Code)
}

func text(s string) pgtype.Text { return pgtype.Text{String: s, Valid: true} }

func date(t time.Time) pgtype.Date { return pgtype.Date{Time: t, Valid: true} }

package admissions

import (
	"math"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

// Longest answers, and the largest number, a form field takes.
const (
	maxTextAnswer     = 200
	maxLongTextAnswer = 2000
	maxNumberAnswer   = 1e9
)

// cleanAnswer checks one answer against its field. It returns the value to
// store and whether the field is answered: null and blank text are not, and
// are dropped. A non-empty message means the answer doesn't fit the field.
// Required-ness is not checked here.
func cleanAnswer(f db.ListRoundFieldsRow, value any) (cleaned any, answered bool, message string) {
	if value == nil {
		return nil, false, ""
	}
	switch f.Kind {
	case "text", "long_text":
		text, ok := value.(string)
		if !ok {
			return nil, false, "Answer with text"
		}
		text = strings.TrimSpace(text)
		if strings.ContainsRune(text, 0) {
			return nil, false, "The answer has a character that isn't allowed"
		}
		limit := maxTextAnswer
		if f.Kind == "long_text" {
			limit = maxLongTextAnswer
		}
		if utf8.RuneCountInString(text) > limit {
			return nil, false, "The answer is too long"
		}
		return text, text != "", ""
	case "number":
		number, ok := value.(float64)
		if !ok || math.IsNaN(number) || math.IsInf(number, 0) || math.Abs(number) > maxNumberAnswer {
			return nil, false, "Enter a number"
		}
		return number, true, ""
	case "date":
		text, ok := value.(string)
		if !ok {
			return nil, false, "Enter a date as YYYY-MM-DD"
		}
		if text == "" {
			return nil, false, ""
		}
		if _, err := time.Parse(time.DateOnly, text); err != nil {
			return nil, false, "Enter a date as YYYY-MM-DD"
		}
		return text, true, ""
	case kindChoice:
		text, ok := value.(string)
		if !ok {
			return nil, false, "Choose one of the choices"
		}
		if text == "" {
			return nil, false, ""
		}
		if !slices.Contains(f.Options, text) {
			return nil, false, "Choose one of the choices"
		}
		return text, true, ""
	case "yes_no":
		answer, ok := value.(bool)
		if !ok {
			return nil, false, "Answer yes or no"
		}
		return answer, true, ""
	}
	return nil, false, "This question can't be answered"
}

// fieldsByID indexes a round's fields by their ID text.
func fieldsByID(fields []db.ListRoundFieldsRow) map[string]db.ListRoundFieldsRow {
	byID := make(map[string]db.ListRoundFieldsRow, len(fields))
	for _, f := range fields {
		byID[utils.UUIDText(f.ID)] = f
	}
	return byID
}

// keepFittingAnswers returns the answers that are for a field still on the form
// and still fit it. Stored answers go through it on submit and when shown, since
// the form may have changed while the application was a draft: an answer to a
// removed question, or one that no longer fits its question (the kind or the
// choices changed), counts as not answered.
func keepFittingAnswers(fields []db.ListRoundFieldsRow, stored map[string]any) map[string]any {
	byID := fieldsByID(fields)
	kept := make(map[string]any, len(stored))
	for id, value := range stored {
		f, known := byID[id]
		if !known {
			continue
		}
		if cleaned, answered, message := cleanAnswer(f, value); answered && message == "" {
			kept[id] = cleaned
		}
	}
	return kept
}

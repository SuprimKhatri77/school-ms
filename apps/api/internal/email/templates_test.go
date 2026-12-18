package email

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPasswordResetEmail(t *testing.T) {
	url := "https://app.example.com/auth/reset-password#token=abc-123_DEF"
	msg, err := PasswordResetEmail("ada@example.com", "Ada", url, time.Hour)
	require.NoError(t, err)

	assert.Equal(t, "ada@example.com", msg.To)
	assert.Contains(t, msg.Text, url, "text is missing the link")
	assert.Contains(t, msg.HTML, "#token=abc-123_DEF", "html is missing the link")
	for _, body := range []string{msg.Text, msg.HTML} {
		assert.Contains(t, body, "60 minutes", "body is missing the expiry")
	}
}

func TestVerificationEmail(t *testing.T) {
	url := "https://app.example.com/auth/verify-email#token=abc-123_DEF"
	msg, err := VerificationEmail("ada@example.com", "Ada", url, 24*time.Hour)
	require.NoError(t, err)

	assert.Equal(t, "ada@example.com", msg.To)
	assert.Contains(t, msg.Subject, "Verify")
	assert.Contains(t, msg.Text, url, "text is missing the link")
	assert.Contains(t, msg.HTML, "#token=abc-123_DEF", "html is missing the link")
	for _, body := range []string{msg.Text, msg.HTML} {
		assert.Contains(t, body, "24 hours", "body is missing the expiry")
	}
}

func TestEmailsEscapeNamesInHTML(t *testing.T) {
	name := `<script>alert(1)</script>`

	reset, err := PasswordResetEmail("a@example.com", name, "https://example.com", time.Hour)
	require.NoError(t, err)
	changed, err := PasswordChangedEmail("a@example.com", name)
	require.NoError(t, err)
	exists, err := AccountExistsEmail("a@example.com", name, "https://example.com/login", "https://example.com/reset")
	require.NoError(t, err)

	for _, html := range []string{reset.HTML, changed.HTML, exists.HTML} {
		assert.NotContains(t, html, "<script>", "name was not escaped")
	}
}

func TestPasswordChangedEmail(t *testing.T) {
	msg, err := PasswordChangedEmail("ada@example.com", "Ada")
	require.NoError(t, err)
	assert.Contains(t, msg.Subject, "changed")
	assert.Contains(t, msg.Text, "logged out")
}

func TestAccountExistsEmail(t *testing.T) {
	login, reset := "https://app.example.com/auth/login", "https://app.example.com/auth/forgot-password"
	msg, err := AccountExistsEmail("ada@example.com", "Ada", login, reset)
	require.NoError(t, err)

	assert.Equal(t, "ada@example.com", msg.To)
	assert.Contains(t, msg.Subject, "already have")
	for _, body := range []string{msg.Text, msg.HTML} {
		assert.Contains(t, body, login, "body is missing the login link")
		assert.Contains(t, body, reset, "body is missing the reset link")
	}
}

func TestAccountPendingEmail(t *testing.T) {
	link := "https://app.example.com/auth/reset-password#token=abc"
	msg, err := AccountPendingEmail("ada@example.com", link, time.Hour)
	require.NoError(t, err)

	assert.Equal(t, "ada@example.com", msg.To)
	assert.Contains(t, msg.Subject, "Finish setting up")
	for _, body := range []string{msg.Text, msg.HTML} {
		assert.Contains(t, body, link, "body is missing the link")
		assert.Contains(t, body, "60 minutes")
	}
}

func TestApplicationSubmittedEmail(t *testing.T) {
	link := "https://app.example.com/apply/3b1f"
	msg, err := ApplicationSubmittedEmail("ada@example.com", "Ada", "Grade 1 intake", "Sam Lovelace", link)
	require.NoError(t, err)

	assert.Equal(t, "ada@example.com", msg.To)
	assert.Contains(t, msg.Subject, "received")
	for _, body := range []string{msg.Text, msg.HTML} {
		assert.Contains(t, body, link, "body is missing the link")
		assert.Contains(t, body, "Grade 1 intake")
		assert.Contains(t, body, "Sam Lovelace")
	}

	hostile, err := ApplicationSubmittedEmail("a@example.com", "Ada", "<b>Round</b>", `<script>alert(1)</script>`, link)
	require.NoError(t, err)
	assert.NotContains(t, hostile.HTML, "<script>")
	assert.NotContains(t, hostile.HTML, "<b>Round</b>")
	assert.NotContains(t, hostile.Subject, "Round")
}

func TestApplicationDecisionEmail(t *testing.T) {
	url := "https://app.example.com/apply/123"
	for _, decision := range []string{DecisionShortlisted, DecisionWaitlisted, DecisionRejected, DecisionAccepted} {
		msg, err := ApplicationDecisionEmail("ada@example.com", "Ada", decision, "Grade 1 <2026>", `Sam "<b>"`, "A & B", url)
		require.NoError(t, err, decision)
		assert.Equal(t, "ada@example.com", msg.To)
		assert.NotContains(t, msg.Subject, "Grade 1", "people's text stays out of the subject")
		assert.Contains(t, msg.Text, url, decision)
		assert.Contains(t, msg.Text, "Grade 1 <2026>", decision)
		assert.Contains(t, msg.HTML, `href="https://app.example.com/apply/123"`, decision)
		assert.NotContains(t, msg.HTML, "<b>", "names are escaped in HTML")
		assert.Contains(t, msg.HTML, "Grade 1 &lt;2026&gt;", decision)
	}
	accepted, err := ApplicationDecisionEmail("a@example.com", "Ada", DecisionAccepted, "Grade 1", "Sam", "Blue", url)
	require.NoError(t, err)
	assert.Contains(t, accepted.Text, "section Blue")

	_, err = ApplicationDecisionEmail("a@example.com", "Ada", "submitted", "Grade 1", "Sam", "", url)
	require.Error(t, err)
}

func TestGradeReturnedEmail(t *testing.T) {
	url := "https://app.example.com/student/assignments/123"
	line := "Score: 16.2 out of 20 (18 before the late penalty)."

	returned, err := GradeReturnedEmail("ada@example.com", "Ada <b>", "Essay <1>", `Maths & "Co"`, line, url, false)
	require.NoError(t, err)
	assert.Equal(t, "ada@example.com", returned.To)
	assert.Equal(t, "School MS: your work on an assignment is returned", returned.Subject)
	assert.Contains(t, returned.Text, "Your work on Essay <1> (Maths & \"Co\") has been returned.")
	assert.Contains(t, returned.Text, line)
	assert.Contains(t, returned.Text, url)
	assert.Contains(t, returned.HTML, `href="https://app.example.com/student/assignments/123"`)
	assert.NotContains(t, returned.HTML, "<b>", "names are escaped in HTML")
	assert.Contains(t, returned.HTML, "Essay &lt;1&gt;")
	assert.Contains(t, returned.HTML, "Maths &amp;")

	updated, err := GradeReturnedEmail("ada@example.com", "Ada", "Essay", "Maths", "Your teacher left feedback.", url, true)
	require.NoError(t, err)
	assert.Equal(t, "School MS: your grade was updated", updated.Subject)
	assert.Contains(t, updated.Text, "Your grade for Essay (Maths) was updated.")
	assert.Contains(t, updated.HTML, "Your teacher left feedback.")
	assert.NotContains(t, updated.Subject, "Essay", "people's text stays out of the subject")
}

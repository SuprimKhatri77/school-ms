package email

import (
	"bytes"
	"fmt"
	"html/template"
	"time"
)

// AppName appears in the sender name and in email content.
const AppName = "School MS"

var passwordResetHTML = template.Must(template.New("password_reset").Parse(`<p>Hi {{.Name}},</p>
<p>We received a request to reset your {{.AppName}} password.</p>
<p><a href="{{.URL}}">Reset your password</a></p>
<p>This link works once and expires in {{.Minutes}} minutes. If you didn't ask for this, you can ignore this email and your password won't change.</p>
`))

var passwordChangedHTML = template.Must(template.New("password_changed").Parse(`<p>Hi {{.Name}},</p>
<p>Your {{.AppName}} password was just changed, and you've been logged out on all devices.</p>
<p>If this wasn't you, reset your password right away and contact support.</p>
`))

var verificationHTML = template.Must(template.New("email_verification").Parse(`<p>Hi {{.Name}},</p>
<p>Confirm this is your email address to finish setting up your {{.AppName}} account.</p>
<p><a href="{{.URL}}">Verify your email</a></p>
<p>This link expires in {{.Hours}} hours. If you didn't create an account, you can ignore this email.</p>
`))

var accountExistsHTML = template.Must(template.New("account_exists").Parse(`<p>Hi {{.Name}},</p>
<p>Someone tried to create a {{.AppName}} account with this email address, which already has one.</p>
<p>If it was you, <a href="{{.URL}}">log in</a>, or <a href="{{.ResetURL}}">reset your password</a> if you've forgotten it.</p>
<p>If it wasn't you, you can ignore this email. Nothing about your account has changed.</p>
`))

// accountPendingHTML greets no one by name: the name on an unverified account
// was typed by whoever started it, who may not own the address.
var accountPendingHTML = template.Must(template.New("account_pending").Parse(`<p>Hello,</p>
<p>Someone tried to create a {{.AppName}} account with this email address. An account for it was started before but never verified.</p>
<p>If it was you, <a href="{{.URL}}">set your password</a> to finish setting it up.</p>
<p>This link works once and expires in {{.Minutes}} minutes. If it wasn't you, you can ignore this email.</p>
`))

var applicationSubmittedHTML = template.Must(template.New("application_submitted").Parse(`<p>Hi {{.Name}},</p>
<p>We received the application for {{.Student}} to {{.Round}}.</p>
<p>The school will review it and get in touch. You can follow it, and withdraw it before a decision, <a href="{{.URL}}">on your application page</a>.</p>
`))

type templateData struct {
	AppName  string
	Name     string
	URL      string
	ResetURL string
	Minutes  int
	Hours    int
	Student  string
	Round    string
}

// PasswordResetEmail builds the email containing a reset link.
func PasswordResetEmail(to, name, resetURL string, validFor time.Duration) (Message, error) {
	minutes := int(validFor.Minutes())
	html, err := render(passwordResetHTML, templateData{AppName: AppName, Name: name, URL: resetURL, Minutes: minutes})
	if err != nil {
		return Message{}, err
	}
	return Message{
		To:      to,
		Subject: fmt.Sprintf("Reset your %s password", AppName),
		Text: fmt.Sprintf(
			"Hi %s,\n\nWe received a request to reset your %s password. Open this link to continue:\n\n%s\n\nThis link works once and expires in %d minutes. If you didn't ask for this, you can ignore this email and your password won't change.\n",
			name, AppName, resetURL, minutes,
		),
		HTML: html,
	}, nil
}

// PasswordChangedEmail builds the notice sent after a successful reset, so the
// owner of the account finds out if someone else did it.
func PasswordChangedEmail(to, name string) (Message, error) {
	html, err := render(passwordChangedHTML, templateData{AppName: AppName, Name: name})
	if err != nil {
		return Message{}, err
	}
	return Message{
		To:      to,
		Subject: fmt.Sprintf("Your %s password was changed", AppName),
		Text: fmt.Sprintf(
			"Hi %s,\n\nYour %s password was just changed, and you've been logged out on all devices.\n\nIf this wasn't you, reset your password right away and contact support.\n",
			name, AppName,
		),
		HTML: html,
	}, nil
}

// VerificationEmail builds the email containing a link that confirms the
// address belongs to the person who registered.
func VerificationEmail(to, name, verifyURL string, validFor time.Duration) (Message, error) {
	hours := int(validFor.Hours())
	html, err := render(verificationHTML, templateData{AppName: AppName, Name: name, URL: verifyURL, Hours: hours})
	if err != nil {
		return Message{}, err
	}
	return Message{
		To:      to,
		Subject: fmt.Sprintf("Verify your email for %s", AppName),
		Text: fmt.Sprintf(
			"Hi %s,\n\nConfirm this is your email address to finish setting up your %s account. Open this link:\n\n%s\n\nThis link expires in %d hours. If you didn't create an account, you can ignore this email.\n",
			name, AppName, verifyURL, hours,
		),
		HTML: html,
	}, nil
}

// AccountExistsEmail is sent instead of an error when someone registers with an
// address that already has an account, so the register form can't be used to
// find out who has one.
func AccountExistsEmail(to, name, loginURL, resetURL string) (Message, error) {
	html, err := render(accountExistsHTML, templateData{AppName: AppName, Name: name, URL: loginURL, ResetURL: resetURL})
	if err != nil {
		return Message{}, err
	}
	return Message{
		To:      to,
		Subject: fmt.Sprintf("You already have a %s account", AppName),
		Text: fmt.Sprintf(
			"Hi %s,\n\nSomeone tried to create a %s account with this email address, which already has one.\n\nIf it was you, log in:\n\n%s\n\nor reset your password if you've forgotten it:\n\n%s\n\nIf it wasn't you, you can ignore this email. Nothing about your account has changed.\n",
			name, AppName, loginURL, resetURL,
		),
		HTML: html,
	}, nil
}

// AccountPendingEmail answers a registration for an address whose account was
// never verified. Its link sets a new password, so whoever started the account
// can't keep a password the owner didn't choose.
func AccountPendingEmail(to, setPasswordURL string, validFor time.Duration) (Message, error) {
	minutes := int(validFor.Minutes())
	html, err := render(accountPendingHTML, templateData{AppName: AppName, URL: setPasswordURL, Minutes: minutes})
	if err != nil {
		return Message{}, err
	}
	return Message{
		To:      to,
		Subject: fmt.Sprintf("Finish setting up your %s account", AppName),
		Text: fmt.Sprintf(
			"Hello,\n\nSomeone tried to create a %s account with this email address. An account for it was started before but never verified.\n\nIf it was you, set your password to finish setting it up:\n\n%s\n\nThis link works once and expires in %d minutes. If it wasn't you, you can ignore this email.\n",
			AppName, setPasswordURL, minutes,
		),
		HTML: html,
	}, nil
}

// ApplicationSubmittedEmail confirms a submitted application. The subject is
// fixed: the round title and student name are typed by people, and stay in the
// body, where the HTML version escapes them.
func ApplicationSubmittedEmail(to, name, roundTitle, studentName, applicationURL string) (Message, error) {
	html, err := render(applicationSubmittedHTML, templateData{
		AppName: AppName, Name: name, URL: applicationURL, Student: studentName, Round: roundTitle,
	})
	if err != nil {
		return Message{}, err
	}
	return Message{
		To:      to,
		Subject: fmt.Sprintf("%s: we received your application", AppName),
		Text: fmt.Sprintf(
			"Hi %s,\n\nWe received the application for %s to %s.\n\nThe school will review it and get in touch. You can follow it, and withdraw it before a decision, here:\n\n%s\n",
			name, studentName, roundTitle, applicationURL,
		),
		HTML: html,
	}, nil
}

func render(tmpl *template.Template, data templateData) (string, error) {
	var buf bytes.Buffer
	if err := tmpl.Execute(&buf, data); err != nil {
		return "", fmt.Errorf("render %s email: %w", tmpl.Name(), err)
	}
	return buf.String(), nil
}

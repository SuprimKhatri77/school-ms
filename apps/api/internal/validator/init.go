package validator

import (
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
)

var once sync.Once

// ImageHost serves every image the app shows (Cloudinary). The web app's CSP
// allows images from it alone.
const ImageHost = "res.cloudinary.com"

// personNamePattern allows letters and combining marks in any script, separated
// by spaces or the punctuation found in real names (O'Brien, Mary-Jane, J. Smith).
var personNamePattern = regexp.MustCompile(`^[\p{L}\p{M}]+(?:[ '’.\-]+[\p{L}\p{M}]+)*\.?$`)

// shortCodePattern is a code people type, such as a program (BSC-CSIT) or
// subject (MATH-101) code: letters, digits and hyphens, up to 20, not starting
// with a hyphen. Either case passes; handlers store it upper-cased.
var shortCodePattern = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9-]{0,19}$`)

// ianaZonePattern is an Area/Location zone name. Go's own timezone check
// (time.LoadLocation) also takes names browsers reject, such as "Factory",
// "posixrules", "EST5EDT" and "posix/...", and a stored one of those breaks
// every page that shows a date, since Intl.DateTimeFormat throws on it.
var ianaZonePattern = regexp.MustCompile(`^(?:Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific|Etc)/[A-Za-z0-9_+-]+(?:/[A-Za-z0-9_+-]+)*$`)

func Init() {
	once.Do(func() {
		v, ok := binding.Validator.Engine().(*validator.Validate)
		if !ok {
			return
		}

		_ = v.RegisterValidation("person_name", func(fl validator.FieldLevel) bool {
			return personNamePattern.MatchString(fl.Field().String())
		})

		// max_bytes limits encoded length. bcrypt rejects passwords over 72 bytes,
		// which max= can't catch because it counts characters.
		_ = v.RegisterValidation("max_bytes", func(fl validator.FieldLevel) bool {
			limit, err := strconv.Atoi(fl.Param())
			if err != nil {
				return false
			}
			return len(fl.Field().String()) <= limit
		})

		_ = v.RegisterValidation("date_format", func(fl validator.FieldLevel) bool {
			_, err := time.Parse("2006-01-02", fl.Field().String())
			return err == nil
		})

		_ = v.RegisterValidation("short_code", func(fl validator.FieldLevel) bool {
			return shortCodePattern.MatchString(fl.Field().String())
		})

		_ = v.RegisterValidation("iana_timezone", func(fl validator.FieldLevel) bool {
			name := fl.Field().String()
			if name != "UTC" && !ianaZonePattern.MatchString(name) {
				return false
			}
			_, err := time.LoadLocation(name)
			return err == nil
		})

		// https_url is an absolute https URL with a host: http would be mixed
		// content on the site, and other schemes (javascript:) aren't links.
		_ = v.RegisterValidation("https_url", func(fl validator.FieldLevel) bool {
			u, err := url.Parse(fl.Field().String())
			return err == nil && u.Scheme == "https" && u.Host != "" && u.User == nil
		})

		// image_url is an https URL on the image host the web app's CSP allows
		// (img-src), so a stored image actually shows. Hosts compare without
		// case, and the only port allowed is https's own, as browsers (and the
		// web app's check) see it.
		_ = v.RegisterValidation("image_url", func(fl validator.FieldLevel) bool {
			u, err := url.Parse(fl.Field().String())
			return err == nil && u.Scheme == "https" && u.User == nil &&
				strings.EqualFold(u.Hostname(), ImageHost) && (u.Port() == "" || u.Port() == "443")
		})

		_ = v.RegisterValidation("not_blank", func(fl validator.FieldLevel) bool {
			return strings.TrimSpace(fl.Field().String()) != ""
		})
	})
}

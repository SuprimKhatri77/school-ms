package academics

import (
	"context"
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
)

func TestInstitution(t *testing.T) {
	e := newTestEnv(t)
	// A dev database may already hold the settings.
	_, err := e.tx.Exec(context.Background(), "DELETE FROM institution")
	require.NoError(t, err)

	body := func(overrides map[string]any) map[string]any {
		b := map[string]any{
			"name": "Everest School", "kind": "school",
			"timezone": "Asia/Kathmandu", "calendar": "bs", "currency": "NPR",
		}
		for k, v := range overrides {
			b[k] = v
		}
		return b
	}

	t.Run("not configured is a 404 on both routes", func(t *testing.T) {
		for _, path := range []string{"/institution", "/admin/institution"} {
			res := e.call(http.MethodGet, path, nil)
			requireStatus(t, res, http.StatusNotFound, constants.InstitutionNotConfigured)
		}
	})

	t.Run("put creates the settings", func(t *testing.T) {
		res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{
			"short_name": "Everest", "email": "Office@Everest.test", "phone": " ",
		}))
		requireStatus(t, res, http.StatusOK)
		got := decodeData[institution](t, res)
		assert.Equal(t, "Everest School", got.Name)
		require.NotNil(t, got.Email)
		assert.Equal(t, "office@everest.test", *got.Email)
		assert.Nil(t, got.Phone, "a blank phone is stored as none")
	})

	t.Run("both get routes return it", func(t *testing.T) {
		for _, path := range []string{"/institution", "/admin/institution"} {
			res := e.call(http.MethodGet, path, nil)
			requireStatus(t, res, http.StatusOK)
			got := decodeData[institution](t, res)
			assert.Equal(t, "Everest School", got.Name)
			assert.Equal(t, "NPR", got.Currency)
			assert.Equal(t, "bs", got.Calendar)
		}
	})

	t.Run("put again updates the one row", func(t *testing.T) {
		res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{
			"name": "Everest College", "kind": "college", "currency": "USD", "calendar": "ad",
		}))
		requireStatus(t, res, http.StatusOK)
		got := decodeData[institution](t, res)
		assert.Equal(t, "Everest College", got.Name)
		assert.Equal(t, "ad", got.Calendar)
		assert.Nil(t, got.Email, "fields left out are cleared")

		var n int
		require.NoError(t, e.tx.QueryRow(context.Background(), "SELECT COUNT(*) FROM institution").Scan(&n))
		assert.Equal(t, 1, n)
	})

	t.Run("invalid values are a 400", func(t *testing.T) {
		for field, value := range map[string]any{
			"timezone": "Mars/Olympus", "currency": "npr", "kind": "academy", "email": "nope",
			"calendar": "lunar",
		} {
			res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{field: value}))
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		}
	})

	t.Run("the logo must be an https link on the image host", func(t *testing.T) {
		for _, logo := range []string{
			"https://example.com/logo.png", "http://res.cloudinary.com/demo/logo.png",
			"javascript:alert(1)", "https://user:pass@res.cloudinary.com/demo/logo.png", "https://",
		} {
			res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{"logo_url": logo}))
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		}
		for _, logo := range []string{"https://res.cloudinary.com:8443/demo/logo.png", "https://user@res.cloudinary.com/demo/logo.png"} {
			res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{"logo_url": logo}))
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		}
		// The same values the web app's schema accepts.
		for _, logo := range []string{
			"https://res.cloudinary.com/demo/image/upload/logo.png",
			"https://RES.CLOUDINARY.COM/demo/logo.png",
			"https://res.cloudinary.com:443/demo/logo.png",
		} {
			res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{"logo_url": logo}))
			requireStatus(t, res, http.StatusOK)
		}
	})

	t.Run("a removed website field is ignored", func(t *testing.T) {
		// Unknown JSON keys aren't rejected, so an old client still saves.
		res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{"website": "https://everest.test"}))
		requireStatus(t, res, http.StatusOK)
		assert.NotContains(t, res.Raw, "website")
	})

	t.Run("zones Go knows but browsers don't are a 400", func(t *testing.T) {
		// A stored one breaks every page that shows a date (Intl throws on it).
		for _, zone := range []string{"Factory", "posixrules", "EST5EDT", "posix/Asia/Kathmandu", "Local", "../etc"} {
			res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{"timezone": zone}))
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		}
		for _, zone := range []string{"UTC", "Asia/Kathmandu", "America/Argentina/Buenos_Aires", "Etc/GMT+5"} {
			res := e.call(http.MethodPut, "/admin/institution", body(map[string]any{"timezone": zone}))
			requireStatus(t, res, http.StatusOK)
		}
	})
}

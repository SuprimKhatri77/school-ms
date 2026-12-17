package validator

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
)

type bindRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Name     string `json:"name" binding:"required"`
	Password string `json:"password" trim:"-" binding:"required"`
	Count    int    `json:"count"`
}

// bind runs BindJSON on body and returns what it bound and the response.
func bind(t *testing.T, body string) (*bindRequest, *httptest.ResponseRecorder) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodPost, "/", bytes.NewBufferString(body))
	c.Request.Header.Set("Content-Type", "application/json")
	req, ok := BindJSON[bindRequest](c)
	assert.Equal(t, ok, req != nil)
	return req, w
}

func TestBindJSON(t *testing.T) {
	t.Run("trims strings before validating them", func(t *testing.T) {
		req, w := bind(t, `{"email":"  ada@example.com ","name":" Ada ","password":" secret ","count":3}`)

		require.NotNil(t, req, w.Body.String())
		assert.Equal(t, "ada@example.com", req.Email)
		assert.Equal(t, "Ada", req.Name)
		assert.Equal(t, " secret ", req.Password, "trim:\"-\" fields keep their spaces")
		assert.Equal(t, 3, req.Count)
	})

	t.Run("trims optional fields and nested items too", func(t *testing.T) {
		type item struct {
			Name   string `json:"name"`
			Secret string `json:"secret" trim:"-"`
		}
		type nestedRequest struct {
			Note  *string  `json:"note"`
			None  *string  `json:"none"`
			Items []item   `json:"items"`
			Tags  []string `json:"tags"`
		}
		gin.SetMode(gin.TestMode)
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Request = httptest.NewRequest(http.MethodPost, "/", strings.NewReader(
			`{"note":" hi ","items":[{"name":" Grade 1 ","secret":" s "}],"tags":[" a "]}`))
		c.Request.Header.Set("Content-Type", "application/json")

		req, ok := BindJSON[nestedRequest](c)
		require.True(t, ok, w.Body.String())
		require.NotNil(t, req.Note)
		assert.Equal(t, "hi", *req.Note)
		assert.Nil(t, req.None)
		assert.Equal(t, []item{{Name: "Grade 1", Secret: " s "}}, req.Items)
		assert.Equal(t, []string{"a"}, req.Tags)
	})

	t.Run("a value of only spaces counts as missing", func(t *testing.T) {
		req, w := bind(t, `{"email":"ada@example.com","name":"   ","password":"secret"}`)

		assert.Nil(t, req)
		require.Equal(t, http.StatusBadRequest, w.Code)
		var res response.Body
		require.NoError(t, json.Unmarshal(w.Body.Bytes(), &res))
		assert.Equal(t, constants.ValidationFailed, res.Code)
		if assert.Len(t, res.Errors, 1) {
			assert.Equal(t, "name", res.Errors[0].Field)
		}
	})

	t.Run("malformed and empty bodies are a 400", func(t *testing.T) {
		for _, body := range []string{`{"email":`, ``, `[]`} {
			req, w := bind(t, body)
			assert.Nil(t, req, "%q", body)
			assert.Equal(t, http.StatusBadRequest, w.Code, "%q", body)
		}
	})

	t.Run("a NUL character in any text is a 400", func(t *testing.T) {
		for _, body := range []string{
			`{"email":"ada@example.com","name":"a\u0000b","password":"secret"}`,
			`{"email":"ada@example.com","name":"Ada","password":"se\u0000cret"}`,
		} {
			req, w := bind(t, body)
			assert.Nil(t, req, body)
			require.Equal(t, http.StatusBadRequest, w.Code, body)
			var res response.Body
			require.NoError(t, json.Unmarshal(w.Body.Bytes(), &res))
			assert.Equal(t, constants.ValidationFailed, res.Code)
			if assert.Len(t, res.Errors, 1) {
				assert.Equal(t, "INVALID_CHARACTERS", res.Errors[0].Code)
			}
		}
	})

	t.Run("a body over the limit is a 413", func(t *testing.T) {
		gin.SetMode(gin.TestMode)
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Request = httptest.NewRequest(http.MethodPost, "/", strings.NewReader(`{"email":"`+strings.Repeat("a", 64)+`"}`))
		c.Request.Header.Set("Content-Type", "application/json")
		c.Request.Body = http.MaxBytesReader(w, c.Request.Body, 16)

		req, ok := BindJSON[bindRequest](c)
		assert.False(t, ok)
		assert.Nil(t, req)
		assert.Equal(t, http.StatusRequestEntityTooLarge, w.Code)
	})
}

func TestBindQueryRejectsNUL(t *testing.T) {
	type listQuery struct {
		Q string `form:"q"`
	}
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/?q=a%00b", nil)

	query, ok := BindQuery[listQuery](c)
	assert.False(t, ok)
	assert.Nil(t, query)
	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.Contains(t, w.Body.String(), constants.InvalidQueryParam)
}

func TestBindJSONRefusesBodiesThatAreNotJSON(t *testing.T) {
	type body struct {
		Email string `json:"email" binding:"required,email"`
	}
	for _, contentType := range []string{"", "text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x"} {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Request = httptest.NewRequest(http.MethodPost, "/", strings.NewReader(`{"email":"ada@example.com"}`))
		if contentType != "" {
			c.Request.Header.Set("Content-Type", contentType)
		}

		_, ok := BindJSON[body](c)
		assert.False(t, ok, "%q", contentType)
		assert.Equal(t, http.StatusUnsupportedMediaType, w.Code, "%q", contentType)
		assert.Contains(t, w.Body.String(), constants.UnsupportedMediaType, "%q", contentType)
	}

	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodPost, "/", strings.NewReader(`{"email":"ada@example.com"}`))
	c.Request.Header.Set("Content-Type", "application/json; charset=utf-8")
	_, ok := BindJSON[body](c)
	assert.True(t, ok, "JSON with a charset is fine")
}

package cloudinary

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"strings"
	"time"

	"github.com/cloudinary/cloudinary-go/v2"
	"github.com/cloudinary/cloudinary-go/v2/api"
	"github.com/cloudinary/cloudinary-go/v2/api/uploader"
)

// ErrRejected is a file Cloudinary refused because it isn't the kind of file
// its content claims (a broken PDF, an image it can't read), or stored as a
// different format than the caller found.
var ErrRejected = errors.New("cloudinary: file rejected")

// rejectedFileMessages start Cloudinary's answers about the file itself. Other
// "Invalid ..." answers (a bad signature or cloud name) are setup problems and
// must not read as the user's fault.
var rejectedFileMessages = []string{"Invalid image file", "Invalid PDF file"}

// Private files are "authenticated" image assets. Cloudinary keeps PDFs as
// images too, and checks that each file is what it claims while storing it.
const (
	privateType         = "authenticated"
	privateResourceType = "image"
)

type Client struct {
	cld *cloudinary.Cloudinary
}

func New(cloudName, apiKey, apiSecret string) (*Client, error) {
	if cloudName == "" || apiKey == "" || apiSecret == "" {
		return nil, fmt.Errorf("cloudinary: missing required credentials")
	}

	cld, err := cloudinary.NewFromParams(cloudName, apiKey, apiSecret)
	if err != nil {
		return nil, err
	}
	return &Client{cld: cld}, nil
}

func (c *Client) UploadImage(ctx context.Context, file any, folder string) (string, string, error) {
	resp, err := c.cld.Upload.Upload(ctx, file, uploader.UploadParams{
		Folder:       folder,
		ResourceType: "image",
	})
	if err != nil {
		return "", "", err
	}
	slog.Debug("cloudinary response", "full", fmt.Sprintf("%+v", resp))

	return resp.SecureURL, resp.PublicID, nil
}

func (c *Client) DeleteImage(ctx context.Context, publicID string) error {
	_, err := c.cld.Upload.Destroy(ctx, uploader.DestroyParams{
		PublicID: publicID,
	})
	return err
}

// PutPrivate stores body under key as a private asset. It can only be fetched
// through a signed link that expires (PrivateURL); its public URL is refused.
// An asset already under key is never replaced. format is what the caller
// found the file to be, as Cloudinary names it ("pdf", "jpg", "png", "webp");
// a file Cloudinary reads as anything else is ErrRejected, and the caller
// deletes what was stored.
func (c *Client) PutPrivate(ctx context.Context, key string, body io.Reader, format string) error {
	overwrite := false
	res, err := c.cld.Upload.Upload(ctx, body, uploader.UploadParams{
		PublicID:     key,
		ResourceType: privateResourceType,
		Type:         api.Authenticated,
		Overwrite:    &overwrite,
	})
	if err != nil {
		return fmt.Errorf("cloudinary: upload: %w", err)
	}
	if msg := res.Error.Message; msg != "" {
		for _, prefix := range rejectedFileMessages {
			if strings.HasPrefix(msg, prefix) {
				return fmt.Errorf("%w: %s", ErrRejected, msg)
			}
		}
		return fmt.Errorf("cloudinary: upload: %s", msg)
	}
	if res.PublicID != key || res.Type != privateType || res.ResourceType != privateResourceType {
		return fmt.Errorf("cloudinary: upload stored %s/%s %q, want %s/%s %q",
			res.ResourceType, res.Type, res.PublicID, privateResourceType, privateType, key)
	}
	if res.Format != format {
		return fmt.Errorf("%w: stored as %q, sent as %q", ErrRejected, res.Format, format)
	}
	return nil
}

// DeletePrivate deletes the private asset under key. One that isn't there
// counts as deleted.
func (c *Client) DeletePrivate(ctx context.Context, key string) error {
	res, err := c.cld.Upload.Destroy(ctx, uploader.DestroyParams{
		PublicID:     key,
		ResourceType: privateResourceType,
		Type:         privateType,
	})
	if err != nil {
		return fmt.Errorf("cloudinary: destroy: %w", err)
	}
	switch {
	case res.Result == "ok" || res.Result == "not found":
		return nil
	case res.Error.Message != "":
		return fmt.Errorf("cloudinary: destroy: %s", res.Error.Message)
	default:
		return fmt.Errorf("cloudinary: destroy: result %q", res.Result)
	}
}

// PrivateURL returns a signed link to the private asset under key that stops
// working at expiresAt. The file is served inline from api.cloudinary.com.
func (c *Client) PrivateURL(key string, expiresAt time.Time) (string, error) {
	return c.cld.Upload.PrivateDownloadURL(uploader.PrivateDownloadURLParams{
		PublicID:     key,
		DeliveryType: privateType,
		ResourceType: privateResourceType,
		ExpiresAt:    &expiresAt,
	})
}

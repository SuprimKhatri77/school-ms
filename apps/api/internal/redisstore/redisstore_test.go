package redisstore

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
)

func TestCutoffFromStored(t *testing.T) {
	now := time.UnixMilli(time.Now().UnixMilli())
	assert.True(t, now.Equal(cutoffFromStored(now.UnixMilli())), "milliseconds")
	assert.True(t, time.Unix(now.Unix(), 0).Equal(cutoffFromStored(now.Unix())), "seconds from before the change")
}

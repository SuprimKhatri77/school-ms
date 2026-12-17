package ratelimit

import (
	"sync"
	"time"
)

// memoryMaxKeys bounds the fallback's memory. Past it, expired windows are
// dropped, and if that frees less than a tenth of the room, all of them:
// briefly forgetting counts beats running out of memory under a flood of
// distinct keys, or sweeping the whole map again on every new key.
const memoryMaxKeys = 100_000

// memoryLowWater is the most keys a sweep may leave behind.
const memoryLowWater = memoryMaxKeys * 9 / 10

// fallback counts while Redis can't be reached. Each API instance counts on
// its own, so during an outage the limits apply per instance.
var fallback = newMemoryLimiter(time.Now)

// memoryLimiter is a fixed-window counter held in this process.
type memoryLimiter struct {
	mu      sync.Mutex
	now     func() time.Time
	windows map[string]memoryWindow
}

type memoryWindow struct {
	count   int
	resetAt time.Time
}

func newMemoryLimiter(now func() time.Time) *memoryLimiter {
	return &memoryLimiter{now: now, windows: make(map[string]memoryWindow)}
}

// Allow counts a hit against key and reports whether it is within limit, and
// if not, how long until the window resets.
func (m *memoryLimiter) Allow(key string, limit int, window time.Duration) (bool, time.Duration) {
	m.mu.Lock()
	defer m.mu.Unlock()

	now := m.now()
	w, ok := m.windows[key]
	if !ok || !now.Before(w.resetAt) {
		if !ok && len(m.windows) >= memoryMaxKeys {
			m.sweep(now)
		}
		w = memoryWindow{resetAt: now.Add(window)}
	}
	w.count++
	m.windows[key] = w
	if w.count > limit {
		return false, w.resetAt.Sub(now)
	}
	return true, 0
}

// Clear forgets key's count.
func (m *memoryLimiter) Clear(key string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.windows, key)
}

func (m *memoryLimiter) sweep(now time.Time) {
	for key, w := range m.windows {
		if !now.Before(w.resetAt) {
			delete(m.windows, key)
		}
	}
	if len(m.windows) > memoryLowWater {
		clear(m.windows)
	}
}

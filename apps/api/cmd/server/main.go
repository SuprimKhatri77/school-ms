package main

import (
	"context"
	"log/slog"
	"os"

	"github.com/suprimkhatri77/school-ms/api/internal/app"
)

func main() {
	ctx := context.Background()

	a, err := app.New(ctx)
	if err != nil {
		slog.Error("startup failed", "error", err)
		os.Exit(1)
	}

	// Close (which waits for background jobs such as emails) runs even when
	// shutdown fails: os.Exit would skip a deferred call.
	err = a.Run()
	a.Close()
	if err != nil {
		slog.Error("server run failed", "error", err)
		os.Exit(1)
	}
}

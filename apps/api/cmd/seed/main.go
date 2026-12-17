package main

import (
	"context"
	"log/slog"
	"os"

	"github.com/suprimkhatri77/school-ms/api/internal/app"
)

func main() {
	ctx := context.Background()

	if err := app.Seed(ctx); err != nil {
		slog.Error("seed failed", "error", err)
		os.Exit(1)
	}
}

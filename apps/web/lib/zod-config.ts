import { zodErrorMap } from "@repo/types";
import { z } from "zod";

// Zod checks whether it can compile parsers with eval. The CSP blocks eval, so
// that check would report a violation on every page that validates a form.
// Without compiling, Zod parses the same way, and forms this size are no slower.
//
// customError words validation messages like the API's ("Name is required")
// instead of Zod's defaults. Only the browser shows them: server code that
// parses with the shared schemas (toDateSettings) reads success alone, and
// Zod builds messages only when the error is read.
z.config({ jitless: true, customError: zodErrorMap });

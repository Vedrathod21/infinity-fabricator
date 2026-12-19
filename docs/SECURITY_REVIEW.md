# Security Review — Infinity Fabricator

## Implemented Controls

- **Secret Handling:** `GEMINI_API_KEY` is read strictly server-side (`process.env.GEMINI_API_KEY?.trim()`); zero hardcoded credentials and zero client-side key input UI. Gemini calls pass `store: false`.
- **HTTP Hardening:** `app.disable('x-powered-by')`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `express.json({ limit: '2mb' })`. Framing headers intentionally stay compatible with the embedded preview iframe.
- **Error Handling Without Leaks:** Dedicated Express JSON error handler converts malformed JSON (`400`), oversized payloads (`413`), and unexpected API exceptions (`500`) into clean JSON objects with zero HTML stack traces.
- **Rate Limiting & Memory Bounds:** Sliding-window per-IP rate limiter (`checkRateLimit`) on AI, mutation, delete, export (`GET` + `POST`), and validation routes, with automatic pruning when `rateBuckets.size > 500`. Server-side in-memory stores are bounded (`MAX_HISTORY_ITEMS = 100`, `MAX_CUSTOM_MATERIALS = 50`).
- **Input & Output Validation:**
  - `safeId()` restricts download filenames and ID lookups to `[a-zA-Z0-9_-]`.
  - `isValidFabricationResult()` validates `overall_dimensions_mm`, `simulation`, component count (`1..40`), and each component entry (`name` string + `dimensions_mm` object).
  - Input length caps enforced on `idea` (`2000`), `name` (`80`), `instruction` (`600`), and `gcode` (`200000`).
  - Imported JSON backups enforce `<= 5 MB` file size, `<= 40` records per batch, and full component/simulation schema checks.
- **Injection Protections:**
  - Spreadsheet formula-injection neutralization (`=+\-@\t\r` prefixed with `'`) in both CSV BOM and XLSX inline strings.
  - Strict XML escaping in SVG blueprints, 3MF models, XLSX workbooks, and DOCX reports.
  - Comment/string escaping in OpenSCAD (`.scad`) and CadQuery (`.py`) script exporters.
  - ASCII sanitization and parentheses/backslash escaping in PDF 1.4 text streams.
  - Zero `dangerouslySetInnerHTML`, zero dynamic `eval`, and zero shell command execution.
- **Physical Safety Controls:** G-code validator explicitly flags extreme nozzle (`>320°C`) or bed (`>130°C`) commands and out-of-envelope moves; system never transmits instructions directly to machines.
- **Dependency Audit:** `npm audit --omit=dev --audit-level=moderate` reports **0 vulnerabilities**.

## Remaining Security Gaps (Before Enterprise Multi-Tenant Release)

1. **Authentication & RBAC:** API routes are currently open within the single-workspace deployment. Add session/JWT authentication and per-organization access checks when deploying publicly or with shared databases.
2. **CORS Policy & CSP:** Configure explicit allowlisted origins and a strict `Content-Security-Policy` tailored to WebGL and Google Fonts in production deployment.
3. **Persistent Database & Alerting:** Server history/custom materials are in-memory (`localStorage` on client); connect a managed database plus centralized log aggregation and error monitoring in production.
4. **External Solver Sandboxing:** Any future `CadQuery`/`CalculiX`/slicer sidecar must execute inside non-root, memory/CPU-bounded ephemeral containers with no outbound network access.

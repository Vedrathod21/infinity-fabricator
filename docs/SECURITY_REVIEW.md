# Security Review — Infinity Fabricator

## Implemented Controls

- **Secret Handling:** `GEMINI_API_KEY` is read strictly server-side (`process.env.GEMINI_API_KEY?.trim()`); zero hardcoded credentials and zero client-side key input UI. Gemini calls pass `store: false`.
- **HTTP Hardening:** `app.disable('x-powered-by')`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `express.json({ limit: '2mb' })`.
- **Rate Limiting & Memory Bounds:** Sliding-window per-IP rate limiter (`checkRateLimit`) on AI, mutation, export, and validation routes, with automatic pruning when `rateBuckets.size > 500`.
- **Input & Output Validation:**
  - `safeId()` restricts download filenames and ID lookups to `[a-zA-Z0-9_-]`.
  - `isValidFabricationResult()` validates payload shape and caps component count (`<= 40`).
  - Input length caps enforced on `idea` (`2000`), `name` (`80`), `instruction` (`600`), and `gcode` (`200000`).
  - Imported JSON backups enforce `<= 5 MB` file size and required schema fields.
- **Injection Protections:**
  - Spreadsheet formula-injection neutralization (`=+\-@\t\r` prefixed with `'`) in both CSV BOM and XLSX inline strings.
  - Strict XML escaping in SVG blueprints, 3MF models, XLSX workbooks, and DOCX reports.
  - ASCII sanitization and parentheses/backslash escaping in PDF 1.4 text streams.
  - Zero `dangerouslySetInnerHTML`, zero dynamic `eval`, and zero shell command execution.
- **Physical Safety Controls:** G-code validator explicitly flags extreme nozzle (`>320°C`) or bed (`>130°C`) commands and out-of-envelope moves; system never transmits instructions directly to machines.
- **Dependency Audit:** `npm audit --omit=dev` reports **0 vulnerabilities**.

## Remaining Security Gaps (Before Enterprise Multi-Tenant Release)

1. **Authentication & RBAC:** API routes are currently open within the single-workspace deployment. Add session/JWT authentication and per-organization access checks when deploying publicly or with shared databases.
2. **CORS Policy & CSP:** Configure explicit allowlisted origins and a strict `Content-Security-Policy` tailored to WebGL and Google Fonts in production deployment.
3. **In-Memory Logging / Alerting:** Request logging writes structured JSON to stdout only; connect centralized log aggregation and error monitoring in production.
4. **External Solver Sandboxing:** Any future `CadQuery`/`CalculiX`/slicer sidecar must execute inside non-root, memory/CPU-bounded ephemeral containers with no outbound network access.

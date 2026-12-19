# 🧑‍🔬 Frequently Asked Questions (FAQ) — Infinity Fabricator

*Cloud Dynasty · Beyond Boundaries. Beyond Time.*

---

## General Questions

### What is Infinity Fabricator?
**Infinity Fabricator** is a full-stack generative engineering, parametric 3D CAD, analytical simulation, material intelligence, and manufacturing planning platform created under **Cloud Dynasty**. It converts natural-language product ideas into multi-component 3D assemblies, structural/thermal estimates, bills of materials, machine fit checks, and downloadable manufacturing bundles.

### Why was this project created?
Physical product design typically requires switching across separate tools for CAD modeling, basic structural checks, material selection, cost estimation, and manufacturing documentation. Infinity Fabricator was created to unify early-stage engineering exploration and prototype preparation into one accessible, intelligent workspace.

### Who can use this project?
- **Makers & 3D Printing Enthusiasts** prototyping enclosures, brackets, stands, and mechanical parts.
- **Mechanical & Robotics Students** learning DFM/DFA, material trade-offs, and parametric CAD workflows.
- **Engineers & Product Teams** rapidly drafting concept specs, BOMs, drawings, and starter OpenSCAD/CadQuery scripts.
- **Developers & AI Researchers** extending modular engineering pipelines and REST APIs.

---

## Installation Questions

### How do I install this project?
Run the following commands in your terminal:

```bash
git clone https://github.com/Vedrathod21/infinity-fabricator.git
cd infinity-fabricator
npm install
npm run dev
```

Then open `http://localhost:3000` in your browser.

### What are the requirements?
- **Node.js** `20+` (recommended `22+`) and **npm** `10+`
- A modern desktop or mobile browser with **WebGL2** support for the interactive 3D CAD viewport
- *(Optional)* A `GEMINI_API_KEY` environment variable in `.env` if you want to use the **Gemini AI** generation mode (the built-in **Parametric Core** requires no API key)

---

## Technical Questions

### Which technologies are used?
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Three.js (`0.187.0`), Lucide Icons
- **Backend:** Node.js, Express 5, OpenAPI 3.1 REST API
- **AI SDK:** `@google/genai` (server-side only, `store: false`)
- **Exporters:** Client-side binary STL, OBJ, 3MF (PKZIP + CRC32), GLB, and server-side PDF 1.4, DOCX, XLSX, CSV, DXF, SVG, G-Code, OpenSCAD (`.scad`), CadQuery (`.py`), Mermaid (`.mmd`), and 17-file `.zip` bundles

### Can I modify the source code?
Yes! The codebase is modular and written in clean TypeScript across `src/lib/` (engineering & geometry engines), `src/components/` (UI & 3D viewport), `server.ts` (API server), and `tests/engine.test.ts` (31 automated tests). Always run `npm run lint`, `npm run build`, and `npm test` after making changes.

### Does it support APIs?
Yes. Infinity Fabricator exposes a versioned REST API under `/api/v1` (with a backward-compatible `/api` alias) and publishes an OpenAPI 3.1 specification at `GET /api/v1/openapi.json`. Core endpoints include `/api/v1/health`, `/api/v1/fabricate`, `/api/v1/fabricate/ai`, `/api/v1/refine`, `/api/v1/materials`, `/api/v1/machines`, `/api/v1/templates`, `/api/v1/teams`, `/api/v1/results/:id/analyze`, `/api/v1/results/:id/pareto`, `/api/v1/results/:id/pipeline`, `/api/v1/results/:id/scenarios`, `/api/v1/results/:id/audit`, `/api/v1/results/:id/knowledge-graph`, and `/api/v1/results/:id/export/:format`.

---

## Contribution Questions

### How can I contribute?
Fork the repository, create a feature or fix branch, implement your changes with tests, verify `npm run lint && npm run build && npm test`, and open a Pull Request. Full details are available in [CONTRIBUTING.md](./CONTRIBUTING.md).

### How can I report bugs?
Use GitHub Issues with the structured [Bug Report Template](./.github/ISSUE_TEMPLATE/bug_report.md), including clear reproduction steps, expected vs. actual behavior, environment details, and any logs or screenshots.

---

## Support

- **Documentation:** Read [README.md](./README.md) and the docs inside `/docs/`.
- **Issues & Feature Requests:** Open an issue at [github.com/Vedrathod21/infinity-fabricator/issues](https://github.com/Vedrathod21/infinity-fabricator/issues).
- **Creator & Contact:** See [AUTHOR/ABOUT.md](./AUTHOR/ABOUT.md) for direct links and collaboration channels.

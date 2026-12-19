# Technical Roadmap — Infinity Fabricator

## Completed Baseline (`v0.2.0` + Audit)

- Full Node.js / Express 5 / React 19 / Three.js migration from Python prototype.
- Parametric Core + optional server-side Gemini AI engine (`503` when unset).
- 10-shape interactive 3D CAD Studio with live parameter editing and `STL`/`OBJ`/`3MF`/`GLB` exports.
- Analytical structural, thermal, gear (Lewis), vibration, geometric conflict, and DFM/DFA checks.
- 14-material reference database with source/uncertainty notes and custom material registration.
- Machine profiles, batch cost calculator, G-code safety validator, and 9-format server export suite (`JSON`, `MD`, `TXT`, `CSV`, `XLSX`, `DOCX`, `PDF`, `DXF`, `SVG`, `G-code`).
- Natural-language refinement (`POST /api/v1/refine`), OpenAPI 3.1.0 spec (`/api/v1/openapi.json`), and side-by-side design comparison.

## Milestone A — Core Engineering Precision (Current Implementation)

1. Analytical **Mass Properties & Inertia Engine** (`src/lib/massProperties.ts`) — volume, surface area, mass, center of mass, and principal moments of inertia (`Ixx`, `Iyy`, `Izz`).
2. Deterministic **Metric / Imperial Unit System** (`src/lib/units.ts`) — explicit unit conversions integrated across CAD Studio and Simulation.
3. Discrete **Multi-Objective Pareto Front Explorer** (`src/lib/paretoOptimizer.ts`) — trade-off sweep across mass, unit cost, and safety factor with interactive SVG scatter plot and `GET /api/v1/results/:id/pareto`.
4. **Operational Health & Logging** — `GET /api/v1/health` and structured `/api/*` request logging middleware.
5. **Version Consistency** — align `package.json` version to `0.2.0`.

## Milestone B — Persistence, Auth & Modular State

- Provision durable server-side database (Firestore or PostgreSQL) replacing in-memory server history.
- Add authentication, organization boundaries, and RBAC.
- Extract `src/App.tsx` orchestration into focused hooks and add Playwright E2E coverage.

## Milestone C — Interactive CAD Precision Tools

- Add WebGL clipping-plane section view, two-point caliper measurement tool, and undo/redo parameter history stack.
- Add reusable engineering CAD templates (NEMA-17 mount, IP65 enclosure, spur gear train).

## Milestone D — External Native Solver Sidecar

- Deploy optional containerized Python/C++ worker hosting `CadQuery`/`OpenCASCADE` (STEP/IGES/BREP), `CalculiX`/`Elmer FEM` (static & modal FEA), and `PrusaSlicer`/`OrcaSlicer` (real slicing & toolpaths).
- Enforce job queuing, resource caps, cancellation, and human sign-off before any physical output.

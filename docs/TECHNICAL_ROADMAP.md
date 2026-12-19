# Technical Roadmap — Infinity Fabricator

## Completed Baseline (`v0.2.0` + Audit)

- Full Node.js / Express 5 / React 19 / Three.js migration from Python prototype.
- Parametric Core + optional server-side Gemini AI engine (`503` when unset).
- 10-shape interactive 3D CAD Studio with live parameter editing and `STL`/`OBJ`/`3MF`/`GLB` exports.
- Analytical structural, thermal, gear (Lewis), vibration, geometric conflict, and DFM/DFA checks.
- 14-material reference database with source/uncertainty notes and custom material registration.
- Machine profiles, batch cost calculator, G-code safety validator, and 9-format server export suite (`JSON`, `MD`, `TXT`, `CSV`, `XLSX`, `DOCX`, `PDF`, `DXF`, `SVG`, `G-code`).
- Natural-language refinement (`POST /api/v1/refine`), OpenAPI 3.1.0 spec (`/api/v1/openapi.json`), and side-by-side design comparison.

## Milestone A — Core Engineering Precision (Completed)

1. Analytical **Mass Properties & Inertia Engine** (`src/lib/massProperties.ts`) — volume, surface area, mass, center of mass, and principal moments of inertia (`Ixx`, `Iyy`, `Izz`).
2. Deterministic **Metric / Imperial Unit System** (`src/lib/units.ts`) — explicit unit conversions integrated across CAD Studio and Simulation.
3. Discrete **Multi-Objective Pareto Front Explorer** (`src/lib/paretoOptimizer.ts`) — trade-off sweep across mass, unit cost, and safety factor with interactive SVG scatter plot and `GET /api/v1/results/:id/pareto`.
4. **Operational Health & Logging** — `GET /api/v1/health` and structured `/api/*` request logging middleware.
5. **Version Consistency** — align `package.json` version to `0.2.0` and add `npm test` (`tsx tests/engine.test.ts`).

## Milestone B — Interactive CAD & Executable Pipeline (Completed)

- Executable **10-Stage Engineering Pipeline** (`src/lib/agentOrchestrator.ts`) with typed outputs, stage durations, status rollup, explicit human QA approval gate, live UI trace, and `GET /api/v1/results/:id/pipeline`.
- Reusable **Parametric CAD Templates** (`src/lib/cadTemplates.ts` — 5 presets) exposed via `GET /api/v1/templates` and Studio prompt chips.
- Live WebGL Y-axis **Section Cut** clipping plane slider (`src/components/CadViewport.tsx`).
- **Parameter Undo/Redo** stack (up to 15 snapshots) inside the CAD Parameter Editor (`src/App.tsx`).

## Milestone C — Precision Measurement, Scenarios & Script Bridges (Completed)

- Interactive **2-Point 3D Caliper Measurement Tool** (`src/components/CadViewport.tsx`) with gold 3D markers, connecting line, and unit-aware `ΔX/ΔY/ΔZ` + distance readout.
- **Operating Scenario Stress Matrix** (`src/lib/scenarioEngine.ts`) evaluating 5 load/temperature envelopes (`Optimistic`, `Normal`, `Stress`, `Overload`, `Worst-Case`) with `GET /api/v1/results/:id/scenarios` and live UI table in `SimulationView.tsx`.
- Runnable **OpenSCAD (`.scad`) & CadQuery Python (`.py`) Script Exporters** (`src/lib/cadScriptExporter.ts`) bridging local B-Rep STEP/IGES generation via `GET/POST /api/v1/export/{scad|cadquery}`.
- Dedicated **`tsconfig.test.json`** strict type-checking for `tests/` alongside 26/26 automated tests.

## Milestone D — Persistence, Auth & Modular State

- Provision durable server-side database (Firestore or PostgreSQL) replacing in-memory server history.
- Add authentication, organization boundaries, and RBAC.
- Extract `src/App.tsx` orchestration into focused hooks and add Playwright E2E coverage.

## Milestone E — External Native Solver Sidecar

- Deploy optional containerized Python/C++ worker hosting `CadQuery`/`OpenCASCADE` (STEP/IGES/BREP), `CalculiX`/`Elmer FEM` (static & modal FEA), and `PrusaSlicer`/`OrcaSlicer` (real slicing & toolpaths).
- Enforce job queuing, resource caps, cancellation, and human sign-off before any physical output.

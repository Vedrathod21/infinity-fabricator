# INFINITY FABRICATOR

**AI That Builds the Physical World**

> A Cloud Dynasty product  
> **Beyond Boundaries. Beyond Time.**

---

## Overview

Infinity Fabricator is a full-stack generative engineering, CAD, simulation, material intelligence, and manufacturing planning platform migrated and evolved from the original Python prototype (`v0.1.0`) to a Node.js / Express 5 / React 19 / TypeScript / Three.js ecosystem (`v0.2.0`).

> **Important:** Analytical structural, thermal, and cost calculations are prototype estimates, **not** certified FEA, regulatory, or manufacturing approval. External native CAD/FEA/slicer binaries (`CadQuery/OpenCASCADE`, `CalculiX/Elmer FEM`, `PrusaSlicer/OrcaSlicer/Cura`) are not bundled in this runtime and are isolated behind adapter boundaries marked honestly as unavailable.

---

## Capabilities

- **Dual Design Engines**:
  - **Parametric Core** (`src/lib/core.ts`): Deterministic NLP dimension/material/process extraction, multi-component assembly decomposition, semantic CAD shapes, and starter G-code preview.
  - **Gemini AI Engine** (`src/lib/gemini.ts`): Optional server-side `@google/genai` Interactions API (`store: false`, strict JSON schema). Returns HTTP `503` if `GEMINI_API_KEY` is not set.
- **Requirement Analysis** (`src/lib/requirements.ts`): Extracts dimensions, material cues, environment, load, completeness %, and clarification questions.
- **Interactive 3D CAD Studio** (`src/components/CadViewport.tsx`, `src/lib/cadBuilder.ts`):
  - Multi-part Three.js assemblies across 10 semantic shapes with PBR textures, shaded/blueprint/X-ray modes, click-to-select, damped explode slider, camera presets, and live parameter editor (`L × W × H`, wall thickness, material).
  - Genuine client-side mesh exports: **STL** (binary), **OBJ**, **3MF** (PKZIP STORE + CRC32, Z-up millimeters), and **GLB**.
- **Analytical Simulation & Optimization** (`src/lib/engineeringPhysics.ts`, `src/lib/optimizer.ts`):
  - Interactive load/ambient sliders, Euler-Bernoulli beam bending & Lewis gear bending, FDM anisotropy derating (`0.62×`), thermal margin, geometric overlap checks, DFM/DFA scoring.
  - One-click **Lightweight**, **Cost-Optimized**, and **High-Strength** revisions with trade-off and validation notes.
- **Material Intelligence** (`src/lib/materialDatabase.ts`): 14 reference materials with source & uncertainty notes, specific strength, cost-per-strength, recommender scoring, side-by-side comparison, and custom material registration.
- **Manufacturing Planner & Machine Profiles** (`src/lib/machines.ts`, `src/components/ManufacturingView.tsx`): Envelope/wall/process checks across 5 machines (FDM/SLA/CNC/Laser), unit & batch cost tiers (`1/10/50/100`), kWh estimate, process sequence, robotic instructions, safety & QA checklists, and starter G-code preview.
- **Export Center** (`src/lib/exporters.ts`, `src/lib/pdfExporter.ts`): Genuine **PDF 1.4** engineering report, **DXF** (`AC1009`), **SVG** orthographic blueprint, **CSV** BOM (formula-injection neutralized), **Markdown**, **TXT**, **JSON**, and **G-code**. Works on edited, duplicated, optimized, and imported projects via `POST /api/v1/export/:format`.
- **Project Library & Comparison** (`src/components/LibraryView.tsx`): Search, material filters, duplicate, delete, side-by-side comparison of any 2 designs, and validated JSON backup import/export (`<= 5 MB`).

---

## Quick Start

```bash
npm install
npm run build
npm run dev          # http://localhost:3000 (development)
NODE_ENV=production PORT=3000 node server.ts
```

Optional environment variable (`.env` or **Settings > Secrets**):

```bash
GEMINI_API_KEY=      # Enables POST /api/v1/fabricate/ai
```

---

## REST API (`/api/v1` and `/api` alias)

- `GET /api/v1/version` — Version, AI configuration status, adapter availability, multi-agent pipeline
- `GET /api/v1/openapi.json` — OpenAPI 3.1.0 specification
- `GET /api/v1/demos` — Sample prompts
- `POST /api/v1/analyze-requirements` — Requirement extraction & clarification questions
- `POST /api/v1/fabricate` — Parametric Core generation
- `POST /api/v1/fabricate/ai` — Gemini AI generation (`503` when key unset)
- `GET /api/v1/materials`, `POST /api/v1/materials/recommend`, `POST /api/v1/materials/custom`
- `GET /api/v1/machines`
- `GET /api/v1/history`, `DELETE /api/v1/history/:id`
- `GET /api/v1/results/:id`, `GET /api/v1/results/:id/analyze`, `POST /api/v1/results/:id/optimize/:variant`
- `GET /api/v1/results/:id/export/:format` & `POST /api/v1/export/:format` (`json | md | txt | csv | dxf | svg | pdf | gcode`)

---

## Verification

```bash
npm run lint
npm run build
npx tsx tests/engine.test.ts
```

---

## Architecture Summary

```
src/
  lib/           models, core, demos, gemini, materialDatabase, machines,
                 engineeringPhysics, optimizer, requirements, integrations,
                 exporters, pdfExporter, threeMfExporter, openapi,
                 cadMaterials, cadBuilder
  components/    CadViewport, SimulationView, MaterialsView,
                 ManufacturingView, LibraryView
  App.tsx        Studio shell & localStorage persistence
server.ts        Express 5 + Vite middleware, /api/v1 router, security headers
tests/           engine.test.ts (13 automated tests)
```

© Cloud Dynasty. All rights reserved for the brand identity and product name.

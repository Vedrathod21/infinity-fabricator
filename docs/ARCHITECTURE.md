# System Architecture — Infinity Fabricator

## High-Level Topology

```
Browser (React 19 + Vite 8 + Tailwind CSS 4 + Three.js 0.187)
  ├── CAD Studio (CadViewport, live parameter editor, natural-language refinement)
  ├── Simulation & Optimization (analytical physics, vibration, Pareto front)
  ├── Materials Explorer (14 reference materials, custom entries, comparison)
  ├── Manufacturing & Export Center (machine fit, DFM, cost/batch, G-code check, docs)
  └── Project Library (search, filter, side-by-side compare, JSON backups)
           │
           │ HTTP / JSON (/api/v1/*, aliased at /api/*)
           ▼
Server (Express 5 + Node.js 22 + Vite middleware in dev)
  ├── Security Middleware (no x-powered-by, nosniff, Referrer-Policy, rate limiter)
  ├── Observability (structured request logger + /api/v1/health)
  ├── Deterministic Engineering Libraries (src/lib/*)
  │     ├── core.ts, requirements.ts, refinement.ts, optimizer.ts, paretoOptimizer.ts
  │     ├── engineeringPhysics.ts, massProperties.ts, units.ts
  │     ├── materialDatabase.ts, machines.ts, gcodeValidator.ts
  │     ├── exporters.ts, pdfExporter.ts, xlsxExporter.ts, docxExporter.ts, zipStore.ts
  │     └── openapi.ts, integrations.ts
  └── Optional AI Orchestration (src/lib/gemini.ts -> @google/genai Interactions API)
        └── Server-side GEMINI_API_KEY only, store: false, strict JSON schema
```

## Module Boundaries & Design Principles

1. **Deterministic Calculations Separated from AI Reasoning:** All geometry dimensions, mass properties, unit conversions, structural/thermal/vibration estimates, cost calculations, G-code safety validation, and binary exports execute deterministically in pure TypeScript modules under `src/lib/`.
2. **Client-Side 3D Kernel:** `cadBuilder.ts` constructs multi-part Three.js geometry from semantic shapes (`enclosure_shell`, `lid_cover`, `base_plate`, `spur_gear`, `l_bracket`, `pcb_tray`, `stand_cradle`, `pendant_medallion`, `cylinder_hub`, `frame_housing`) and exports real `STL`, `OBJ`, `3MF`, and `GLB` meshes directly from world-space buffers.
3. **Shared OPC/OOXML Packaging:** `zipStore.ts` provides a zero-dependency PKZIP STORE + CRC-32 builder reused across `3MF`, `XLSX`, and `DOCX` exporters.
4. **Honest Adapter Isolation:** `integrations.ts` declares the exact boundary and runtime availability for native CAD (`CadQuery/OpenCASCADE`), FEA (`CalculiX/Elmer`), and slicers (`PrusaSlicer/OrcaSlicer/Cura`).
5. **Dual-Mode Persistence:** Server keeps seeded and active session history in memory; browser `localStorage` persists user designs and custom materials across reloads. `POST /api/v1/export/:format` guarantees server exports work seamlessly on client-only records.

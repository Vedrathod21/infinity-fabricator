# Feature Registry — Infinity Fabricator

| Feature | Module | Provenance / Backing | Status |
|---|---|---|---|
| Natural-language fabrication (fallback) | `src/lib/core.ts` | Deterministic rules | Working |
| Natural-language fabrication (AI) | `src/lib/gemini.ts` | `@google/genai` Interactions API | Implemented (`503` without key) |
| Requirement extraction & clarification | `src/lib/requirements.ts` | Deterministic parser | Working |
| Context-aware design refinement | `src/lib/refinement.ts` | Deterministic delta parser | Working |
| 3D parametric assembly & viewport | `cadBuilder.ts`, `CadViewport.tsx` | Three.js WebGL2 | Working |
| Client mesh exports (STL/OBJ/3MF/GLB) | `CadViewport.tsx`, `threeMfExporter.ts` | Binary/OPCXML serializers | Working |
| Mass properties & inertia | `src/lib/massProperties.ts` | Analytical section formulas | Milestone A |
| Metric / Imperial unit system | `src/lib/units.ts` | Exact SI/Imperial factors | Milestone A |
| Structural, gear & vibration analysis | `src/lib/engineeringPhysics.ts` | Analytical (not certified FEA) | Working |
| Multi-objective Pareto explorer | `src/lib/paretoOptimizer.ts` | Discrete grid sweep | Milestone A |
| Material DB & recommender | `src/lib/materialDatabase.ts` | Reference ASTM/ASM table + custom | Working |
| Machine fit & DFM/DFA checks | `src/lib/machines.ts`, `engineeringPhysics.ts` | Deterministic thresholds | Working |
| Cost & batch calculator | `src/lib/engineeringPhysics.ts` | Analytical cost model | Working |
| G-code safety validator | `src/lib/gcodeValidator.ts` | Deterministic header/bounds check | Working |
| Document/CAD exports (PDF/XLSX/DOCX/DXF/SVG/CSV/MD/TXT/JSON/G-code) | `src/lib/*Exporter*.ts` | Pure TS binary/XML/text | Working |
| Design comparison & JSON backup | `src/components/LibraryView.tsx` | Browser `localStorage` | Working |
| OpenAPI 3.1.0 & health endpoints | `src/lib/openapi.ts`, `server.ts` | Express 5 router | Working |
| Native STEP/IGES/BREP kernel | `src/lib/integrations.ts` | `CadQuery`/`OpenCASCADE` | Unavailable in runtime |
| Certified FEA/CFD solver | `src/lib/integrations.ts` | `CalculiX`/`Elmer FEM` | Unavailable in runtime |
| Native CLI slicer | `src/lib/integrations.ts` | `PrusaSlicer`/`OrcaSlicer`/`Cura` | Unavailable in runtime |
| Multi-user Auth / DB / Live Digital Twin | — | — | Not yet implemented |

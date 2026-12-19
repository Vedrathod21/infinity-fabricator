# 🚀 INFINITY FABRICATOR

**AI That Builds the Physical World**  
*A **Cloud Dynasty** Ecosystem — Beyond Boundaries. Beyond Time.*  
*Built on Vision. United by Purpose. Defined by Infinity.*

---

## 📌 What is this project?

**Infinity Fabricator** is a full-stack generative engineering, parametric 3D CAD, analytical simulation, material intelligence, and manufacturing planning platform built under **Cloud Dynasty**. It helps engineers, makers, students, and developers turn plain natural-language product ideas into interactive 3D assemblies, engineering checks, bills of materials, G-code previews, and multi-format manufacturing packages.

> **Engineering Notice:** Analytical structural, thermal, vibration, and cost outputs are prototype estimates — **not** certified FEA, regulatory compliance, or production sign-off. Always obtain qualified engineering review and physical testing before manufacturing load-bearing parts.

---

## 🎯 Problem Statement

Many users, makers, and developers face challenges such as:

- High learning curves and fragmented workflows across separate CAD, simulation, material selection, costing, and CAM tools.
- Slow iteration between an initial product concept and a testable 3D prototype specification.
- Lack of structured manufacturability (DFM/DFA), envelope fit, and safety checks before slicing or machining.
- Difficulty exporting consistent deliverables (3D meshes, drawings, BOMs, reports, and parametric scripts) from one unified workspace.

---

## ✨ Features

- **Dual Synthesis Engines:**
  - **Parametric Core:** Fast, deterministic NLP extraction for dimensions, materials, processes, and multi-component assemblies (works out of the box without an API key).
  - **Gemini AI Mode:** Optional server-side `@google/genai` synthesis with strict JSON schema validation when `GEMINI_API_KEY` is configured.
- **Interactive 3D CAD Studio:**
  - Real-time Three.js assembly viewer with PBR materials, **Shaded / Blueprint / X-Ray** render modes, damped **Explode** slider, Y-axis **Section Cut**, camera presets, and interactive **2-Point 3D Caliper Measurement** (`mm/g` and `in/oz`).
  - Live parametric dimension & wall-thickness editor, natural-language **Refine Revision**, Undo/Redo history, reusable CAD templates, and direct **STL, OBJ, 3MF, GLB** mesh exports.
- **Analytical Simulation & Optimization:**
  - Interactive Load (N) and Ambient Temperature (°C) sweeps, Euler-Bernoulli beam & Lewis gear mechanics, **Mass Properties & Inertia**, **Multi-Objective Pareto Front**, **5-Scenario Stress Matrix**, and one-click Lightweight / Cost / High-Strength design revisions.
- **Material Intelligence Explorer:**
  - 14 reference engineering materials with ASTM/ASM baseline properties, intelligent weighted recommender, 3-way side-by-side comparison, and custom material registration.
- **Manufacturing Planner, 10-Stage Pipeline & 3-Level Audit:**
  - Machine envelope fit checks across 5 profiles (FDM, SLA, CNC, Laser), unit & batch cost tiers, G-code preview & safety validator (never auto-executes on hardware), 10-stage deterministic orchestration pipeline, 3-level prototype audit, and Mermaid **Traceability Knowledge Graph**.
- **6 Master Multi-Professional Design Teams:**
  - 125 deduplicated specialist roles across 6 domain teams (Interior, Cafe, Logic/Electronics, Car, Bike, Fashion), each organized across 5 core departments with auto-matching and starter prompts.
- **One-Click 17-Deliverable Export Center:**
  - Individual exports (**PDF, DOCX, XLSX, CSV BOM, DXF, SVG, G-Code, OpenSCAD `.scad`, CadQuery `.py`, Markdown, JSON**) plus a single **Full Bundle (`.zip`)** containing all 17 files.
- **Project Library & Backups:**
  - Search, material filters, side-by-side 2-design comparison, duplication, deletion, and validated JSON backup import/export.

---

## 🛠️ Tech Stack

- **Frontend:** React 19, TypeScript 7, Vite 8 (Rolldown code-splitting), Tailwind CSS 4, Three.js (`0.187.0`), Lucide Icons
- **Backend & API:** Node.js 22+, Express 5, OpenAPI 3.1 (`/api/v1` and `/api` alias)
- **AI Integration:** `@google/genai` (server-side only, `store: false`)
- **Design System:** Cloud Dynasty Architecture (*Celestial Sovereignty Palette*, `Cormorant Garamond`, `Instrument Serif`, `Manrope`, `Space Grotesk`, `IBM Plex Mono`)
- **Testing & Quality:** TypeScript strict mode (`tsc --noEmit`), 31 automated engine/exporter/pipeline/audit tests (`tsx tests/engine.test.ts`)

---

## 📥 Installation

### Prerequisites

- **Node.js** `20+` (recommended `22+`)
- **npm** `10+`

### Setup Steps

```bash
# 1. Clone the repository
git clone https://github.com/Vedrathod21/infinity-fabricator.git
cd infinity-fabricator

# 2. Install dependencies
npm install

# 3. (Optional) Configure environment variables
cp .env.example .env
# Add GEMINI_API_KEY inside .env if you want to enable Gemini AI mode

# 4. Run development server (http://localhost:3000)
npm run dev
```

### Production Build & Tests

```bash
npm run lint      # TypeScript static check
npm run build     # Production Vite build
npm test          # Run all 31 automated tests
NODE_ENV=production PORT=3000 npm start
```

---

## 🚀 How to Use

1. Open `http://localhost:3000` in your browser.
2. Enter a natural-language product idea in **CAD Studio** (for example: *"Weatherproof aluminum sensor mounting bracket 120x80x50mm with 4 mounting holes"*), or choose a **Template / Demo**.
3. Inspect the generated 3D assembly — orbit, explode parts, slice with **Section Cut**, measure with the **Caliper**, or tweak dimensions in **Edit CAD Parameters**.
4. Switch to **Simulation** to test Load & Temperature envelopes, explore the Pareto Front, or generate an optimized revision.
5. Open **Materials** to rank or register custom materials, and **Manufacturing** to verify machine fit, review the 10-stage pipeline and 3-level audit, and export individual files or the **Full Bundle (`.zip`)**.
6. Manage saved revisions, compare designs, and export JSON backups inside **Library**.

---

## 🏗️ Project Architecture

The project follows a modular four-layer architecture:

- **Input Layer:**
  - Natural-language Studio prompt, reusable CAD templates, interactive parameter sliders, refinement instructions, custom material forms, JSON backup importer, and REST endpoints (`/api/v1/fabricate`, `/api/v1/refine`, `/api/v1/analyze-requirements`).
- **Processing Layer:**
  - Requirement analyzer, Parametric Core synthesizer (`src/lib/core.ts`), optional server-side Gemini AI client (`src/lib/gemini.ts`), input sanitization, sliding-window rate limiting, and strict schema validation in `server.ts`.
- **Logic Layer:**
  - Parametric 3D CAD assembly builder (`src/lib/cadBuilder.ts`), analytical mechanics & cost engine (`src/lib/engineeringPhysics.ts`), mass properties & inertia, Pareto optimizer, 5-scenario stress matrix, machine envelope fit & G-code safety validator, 10-stage agent orchestrator, 3-level audit engine, knowledge graph builder, and 6 Master Design Teams registry.
- **Output Layer:**
  - Three.js WebGL 3D CAD Viewport, interactive Simulation/Materials/Manufacturing/Library dashboards, client-side 3D mesh exporters (**STL, OBJ, 3MF, GLB**), and server-side deliverable generators (**PDF, DOCX, XLSX, CSV, DXF, SVG, G-Code, OpenSCAD, CadQuery, Mermaid, and 17-file ZIP bundle**).

---

## 💡 Why use this project?

- **End-to-End in One Place:** Moves seamlessly from plain English to 3D geometry, engineering analysis, costing, audit, and 17 export formats.
- **Honest Engineering Boundaries:** Clearly distinguishes deterministic analytical approximations from certified external FEA and never auto-executes G-code on hardware.
- **Works Offline / Without API Keys:** The deterministic Parametric Core delivers the full workflow even when `GEMINI_API_KEY` is unset.
- **Modular & Extensible:** Clean TypeScript modules, OpenAPI 3.1 contract, and ready adapter boundaries for external CAD/FEA/slicer toolchains.

---

## ❓ Frequently Asked Questions (FAQ)

### What is this project?
Infinity Fabricator is an open, modular generative engineering and manufacturing planning platform under Cloud Dynasty that converts natural-language concepts into 3D parametric CAD assemblies, analytical checks, and fabrication packages.

### Is this project free?
Yes. The core platform and Parametric Core engine are free to run locally. Optional Gemini AI mode uses your own `GEMINI_API_KEY`.

### How can I install it?
Clone the repo, run `npm install`, and start the server with `npm run dev` (see [Installation](#-installation) above).

### Can developers contribute?
Yes! Check [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines on branching, testing, and pull requests.

### Is it suitable for beginners?
Yes. Beginners can start immediately with one-click Templates, Demos, and plain-English prompts while engineers can dive into parameters, analytical mechanics, OpenSCAD/CadQuery scripts, and the REST API.

For more answers, see the full [FAQ.md](./FAQ.md).

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a Pull Request and make sure `npm run lint`, `npm run build`, and `npm test` pass cleanly.

---

## 🐛 Issues and Feedback

Found a bug or have an idea to improve Infinity Fabricator?  
Open an issue using the [Bug Report Template](./.github/ISSUE_TEMPLATE/bug_report.md) on GitHub Issues.

---

## 🔑 Keywords & Topics

`infinity-fabricator` · `cloud-dynasty` · `generative-cad` · `ai-engineering` · `parametric-cad` · `threejs` · `webgl` · `3d-printing` · `manufacturing-automation` · `cad-cam-cae` · `dfm` · `engineering-simulation` · `gcode-validator` · `openscad` · `cadquery` · `typescript` · `react` · `express` · `gemini-ai` · `open-source`

---

## 📄 License

This project is developed and maintained by [Rathod Ved Manishkumar](./AUTHOR/ABOUT.md) under **Cloud Dynasty**. Please refer to repository licensing terms before commercial redistribution of brand assets.

---

## ⭐ Support

If you find **Infinity Fabricator** useful, please consider giving the repository a ⭐ on GitHub, sharing feedback, or contributing improvements!

> **Cloud Dynasty** — *Beyond Boundaries. Beyond Time.*  
> Learn more about the creator in [AUTHOR/ABOUT.md](./AUTHOR/ABOUT.md).

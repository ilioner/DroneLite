<div align="center">

<img src="./frontend/public/logo.svg" width="84" height="84" alt="DroneLite Logo" />

<h1>DroneLite</h1>

<p><strong>Web-Based 3D Virtual Simulation & Training Platform for Drones</strong></p>

<p>
  <strong>English</strong> ·
  <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="./README.ja.md">日本語</a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Three.js-r160-000000?style=flat-square&logo=three.js&logoColor=white" alt="Three.js r160" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 5" />
  <img src="https://img.shields.io/badge/Express-4-303030?style=flat-square&logo=express&logoColor=white" alt="Express 4" />
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 18+" />
  <a href="https://dronelite.pages.dev/"><img src="https://img.shields.io/badge/Website-dronelite.pages.dev-22d3ee?style=flat-square" alt="Official Website" /></a>
  <a href="https://github.com/ilioner/DroneLite/releases/latest"><img src="https://img.shields.io/github/v/release/ilioner/DroneLite?style=flat-square&color=22c55e" alt="Latest Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Non--Commercial-f59e0b?style=flat-square" alt="License: Non-Commercial" /></a>
</p>

<p>
  <a href="#desktop-download">Download</a> ·
  <a href="#modules">Modules</a> ·
  <a href="#visual-preview">Visual Preview</a> ·
  <a href="#architecture--tech-stack">Tech Stack</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#backend-api--configuration">Backend API</a> ·
  <a href="#3d-asset-scripts">3D Assets</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#license">License</a>
</p>

<br />

<img src="./frontend/public/images/bays/home.jpg" width="90%" alt="DroneLite 3D Hangar and Quad X Teaching Drone" />

</div>

<br />

> **Ready Out of the Box**: The home page provides a 3D hangar showcase and a 3×3 lab matrix portal covering **5 core training modules**, **3 industry application scenarios** (crop protection, aerial surveying, and drone soccer), and a **2,655-question CAAC exam bank & CBT mock exam module (`/exam`)**.

---

## Modules

### Core Training Bays

| Module | Route | Overview |
| :--- | :--- | :--- |
| **Structure** | `/structure` | 3D exploded view of a `Quad X` quadcopter and subsystem hierarchy (frame / propulsion / control / power) |
| **Circuit Wiring** | `/circuit` | Port-level wiring interaction, power distribution, and signal path validation powered by `React Flow` |
| **Assembly** | `/assembly` | 8-step standard assembly workflow, station matching, and QA feedback powered by `dnd-kit` |
| **Fault Diagnosis** | `/fault` | Multi-domain fault case library, test-point probing, and root-cause reasoning verification |
| **Flight Simulation** | `/flight` | Pre-flight safety checks, arming, takeoff, hovering, attitude control, and landing training |

### Industry Scenarios (Lobby `/scenarios`)

| Scenario | Route | Overview |
| :--- | :--- | :--- |
| **Crop Protection** | `/scenarios/crop-protection` | Agricultural spraying route planning and precision swath simulation |
| **Aerial Surveying** | `/scenarios/surveying` | Orthophoto (DOM), 5-direction oblique photography, LiDAR point-cloud capture, and GCP accuracy review |
| **Drone Soccer** | `/scenarios/drone-football` | FIDA Class 40 (D-40) / FAI F9A-A 3D netted arena matches with offside and penalty rules |

### CAAC Exam Bank & CBT Mock Exam (`/exam`)

Aligned with China's *Interim Regulation on the Flight Management of Unmanned Aircraft* (effective 2024-01-01), `CCAR-92`, and CAAC multirotor pilot exam blueprints, styled as a light CBT exam sheet with browser-local progress storage:

| Feature | Details |
| :--- | :--- |
| **Question Pool (2,655 Qs)** | **2,199** theory & instructor questions + **456** standalone oral Q&A questions; flags `77` legacy-rule items with a one-click filter |
| **4 Mock Exam Blueprints** | VLOS (100 Q / 120 min / 70 pass), BVLOS (100 Q / 120 min / 80 pass), Instructor (40 Q / 2.5 pts each / 60 min / 80 pass), Oral Q&A (10 Q / 20 min / 7 pass) |
| **Study Roadmap & 3D Links** | 5-stage syllabus ledger tracking coverage & accuracy across 12 chapters, linking directly to corresponding 3D training bays |
| **Practice & Review** | Chapter (12) / category (7) sequential or shuffled drills, full-bank search, wrong-answer book, favorites, printable-style score sheet, and keyboard shortcuts |

> Composed of 2,497 cleaned CAAC study questions plus 158 original 2024 regulation questions. This is not an official closed exam bank and is intended for education and self-testing; raw source documents are excluded from the repository.

---

## Visual Preview

<table>
  <tr>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/structure.jpg" width="100%" alt="Structure" /><br />
      <sub><b>Structure</b> · <code>/structure</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/circuit.jpg" width="100%" alt="Circuit Wiring" /><br />
      <sub><b>Circuit Wiring</b> · <code>/circuit</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/assembly.jpg" width="100%" alt="Assembly" /><br />
      <sub><b>Assembly</b> · <code>/assembly</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/fault.jpg" width="100%" alt="Fault Diagnosis" /><br />
      <sub><b>Fault Diagnosis</b> · <code>/fault</code></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/flight_exam_field_preview.jpg" width="100%" alt="Flight Simulation" /><br />
      <sub><b>Flight Simulation</b> · <code>/flight</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/crop-protection.jpg" width="100%" alt="Crop Protection" /><br />
      <sub><b>Crop Protection</b> · <code>/scenarios/crop-protection</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/surveying.jpg" width="100%" alt="Aerial Surveying" /><br />
      <sub><b>Aerial Surveying</b> · <code>/scenarios/surveying</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/drone-football.jpg" width="100%" alt="Drone Soccer" /><br />
      <sub><b>Drone Soccer</b> · <code>/scenarios/drone-football</code></sub>
    </td>
  </tr>
</table>

---

## Architecture & Tech Stack

```mermaid
flowchart LR
  subgraph Assets["3D Asset Pipeline"]
    B["Blender Python\n(script/blender/)"] -->|".glb & Previews"| P["frontend/public/\nmodels/ & images/"]
  end
  subgraph FE["Frontend (React 18 + Vite 5)"]
    UI["Training Bays · Lobby · CBT Exam\nThree.js · React Flow · dnd-kit"]
    SIM["Simulation & Rule Engines\n(3 standalone frontend scenarios)"]
  end
  subgraph BE["Lightweight Read-Only API (Express 4)"]
    API["/api/dashboard · /api/experiments\n/api/modules/:key · /api/exam*"]
    DATA["Static Courses & Exam Bank\n(backend/src/content/)"]
  end
  P --> UI
  UI <-->|"HTTP JSON (5 core modules + exam)"| API
  DATA --> API
  UI --- SIM
```

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 5, Three.js / `@react-three/fiber` / `@react-three/drei`, `React Flow`, `dnd-kit`, Emotion, `@tanstack/react-query`, Vitest |
| **Backend** | Express 4, TypeScript, Zod, Helmet, CORS, `express-rate-limit`, Vitest / Supertest |
| **3D Asset Pipeline** | Blender Python (headless scripts to generate and refine `.glb` models and preview renders) |

---

## Project Structure

```text
DroneLite/
├── backend/                  # Express read-only course catalog & exam API
├── frontend/                 # React + Vite + Three.js app and static 3D model assets
│   ├── public/images/        # 3×3 lab bay and scenario preview images
│   ├── public/models/        # GLB 3D model assets
│   └── src/                  # Pages, components, simulation engines, and tests
├── script/                   # Dev lifecycle, static API export, and Blender scripts
│   ├── dev.mjs               # Unified process manager core (start/restart/stop/status)
│   ├── build-desktop-frontend.mjs # Build backend content, export static API, and bundle frontend
│   ├── export-static-api.mjs # Export read-only catalog & exam bank JSON for offline desktop builds
│   ├── start-dev.*           # Start frontend & backend (.sh / .ps1 / .bat)
│   ├── restart-dev.*         # Restart frontend & backend (.sh / .ps1 / .bat)
│   ├── stop-dev.*            # Stop managed frontend & backend processes (.sh / .ps1 / .bat)
│   ├── status-dev.*          # Check running status & health endpoints (.sh / .ps1 / .bat)
│   └── blender/              # Blender 3D model generation & refinement scripts
├── src-tauri/                # Rust + Tauri v2 desktop wrapper, config, and icons
├── .github/workflows/
│   └── release.yml           # Cross-platform desktop installer build & GitHub Release workflow
├── docs/
│   └── design-standards.md   # Engineering design standards reference for core modules
├── LICENSE                   # Personal learning & non-commercial license
├── README.md                 # English Documentation (default)
├── README.zh-CN.md           # 简体中文说明
└── README.ja.md              # 日本語ドキュメント
```

---

## Desktop Download

Prebuilt offline desktop installers (powered by **Rust + Tauri v2**) are published on [GitHub Releases](https://github.com/ilioner/DroneLite/releases/latest) — no local Node.js runtime or separate backend process required.

| Platform | Architecture | Installer (`v1.0.1`) | Size |
| :--- | :--- | :--- | ---: |
| **macOS** | Apple Silicon (M1–M4) | [DroneLite_1.0.1_aarch64.dmg](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_aarch64.dmg) | 26.0 MB |
| **macOS** | Intel | [DroneLite_1.0.1_x64.dmg](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64.dmg) | 25.9 MB |
| **Windows** | x64 (NSIS, recommended) | [DroneLite_1.0.1_x64-setup.exe](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64-setup.exe) | 24.8 MB |
| **Windows** | x64 (MSI) | [DroneLite_1.0.1_x64_en-US.msi](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64_en-US.msi) | 25.7 MB |
| **Linux** | x64 (`.deb`) | [DroneLite_1.0.1_amd64.deb](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_amd64.deb) | 25.9 MB |
| **Linux** | x64 (`.rpm`) | [DroneLite-1.0.1-1.x86_64.rpm](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite-1.0.1-1.x86_64.rpm) | 25.9 MB |
| **Linux** | x64 (`.AppImage`) | [DroneLite_1.0.1_amd64.AppImage](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_amd64.AppImage) | 100.5 MB |

> **First-Launch Notes (Unsigned Builds)**
> - **macOS**: If Gatekeeper blocks opening, right-click the app → **Open**, or run `xattr -cr /Applications/DroneLite.app`.
> - **Windows**: If SmartScreen prompts, click **More info** → **Run anyway**.
> - **Linux**: Install `.deb` via `sudo dpkg -i DroneLite_1.0.1_amd64.deb`, `.rpm` via `sudo rpm -i DroneLite-1.0.1-1.x86_64.rpm`, or run `.AppImage` after `chmod +x DroneLite_1.0.1_amd64.AppImage`.
>
> Always check [Releases](https://github.com/ilioner/DroneLite/releases/latest) for the newest version. Pushing a `v*` Git tag triggers `.github/workflows/release.yml` to build and publish all platforms automatically.

---

## Requirements

- **Node.js 18+** and **npm**
- **Rust (`rustup`)** (optional, only required when building desktop installers locally via `npx @tauri-apps/cli@2 build`)
- **Blender** (optional, only required when regenerating or refining `.glb` 3D assets)

---

## Quick Start

### One-Click Scripts (Recommended)

All development scripts live under `script/` and support macOS / Linux / Windows.

**macOS / Linux:**

```bash
./script/start-dev.sh     # First run: prepares .env, installs deps as needed, starts FE & BE
./script/status-dev.sh    # Inspect running processes and health checks
./script/restart-dev.sh   # Restart frontend & backend services
./script/stop-dev.sh      # Stop processes managed by the script
```

**Windows PowerShell (or double-click the corresponding `.bat` files):**

```powershell
.\script\start-dev.ps1
.\script\status-dev.ps1
.\script\restart-dev.ps1
.\script\stop-dev.ps1
```

**Additional Options:**

```bash
./script/start-dev.sh --install   # Force re-running npm install
node script/dev.mjs help          # Show full command help
```

Default URLs after startup:

| Service | Default Address / Location |
| :--- | :--- |
| **Frontend** | `http://localhost:5173` |
| **Backend** | `http://localhost:3001` |
| **Runtime Logs & PIDs** | `.run/` (ignored by `.gitignore`) |

> Vite HMR and `tsx watch` automatically hot-reload source changes, so routine edits do not require manual restarts.

<details>
<summary><b>Manual Startup (expand)</b></summary>

```bash
# 1. Copy the backend environment template
cp backend/.env.example backend/.env

# 2. Install dependencies and start the backend
cd backend && npm install && npm run dev

# 3. In a new terminal, install dependencies and start the frontend
cd frontend && npm install && npm run dev
```

</details>

---

## Backend API & Configuration

`backend/.env.example` (public template variables only; local `backend/.env` is ignored via `.gitignore` — do not commit real environment configs):

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

Read-only endpoints:

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health check |
| `GET` | `/ready` | Service readiness check |
| `GET` | `/api/dashboard` | Core training module catalog |
| `GET` | `/api/experiments` | Summary list of experiments |
| `GET` | `/api/modules/:key` | Module details (`structure` / `circuit` / `assembly` / `fault` / `flight`) |
| `GET` | `/api/exam/summary` | Exam bank metadata (counts, chapters, blueprints, cleaning stats; excludes stems) |
| `GET` | `/api/exam` | Full exam bank & filtered search (`bank`, `category`, `chapter`, `excludeLegacy=1`, `q`) |

---

## 3D Asset Scripts

Scripts for generating and refining 3D assets are kept under `script/blender/`:

| Script | Purpose |
| :--- | :--- |
| `build_drone_soccer_arena.py` | Generates FIDA D-40 drone soccer arena and drone ball `.glb` models plus preview renders |
| `build_flight_exam_field.py` | Generates flight exam field `.glb`, collider data, and preview renders |
| `refine_surveying_environment.py` | Refines vegetation and stockpile details on the surveying site `.glb` |

Example (passing `-- --inspect` writes outputs to the gitignored `outputs/` directory):

```bash
blender --background --python script/blender/build_drone_soccer_arena.py -- --inspect
```

> On macOS, if `blender` in your PATH misbehaves, invoke `/Applications/Blender.app/Contents/MacOS/Blender` directly.

---

## Checks & Tests

```bash
# Frontend
cd frontend
npm run type-check
npm run lint
npm run build
npm test -- --run

# Backend
cd backend
npm run type-check
npm run lint
npm run build
npm test -- --run
```

Code formatting is available via `npm run lint:fix` and `npm run format`.

---

## Roadmap

The current release keeps a "frontend + lightweight read-only backend" architecture: the backend serves static read-only catalogs for the 5 core training bays (`structure` / `circuit` / `assembly` / `fault` / `flight`) and the `/exam` question bank, while the scenario lobby and all 3 industry scenarios already run purely on the frontend. Planned improvements include:

- **Architecture & Deployment**
  - Optionally expand the backend into a full teaching platform (persistent database, user & role system, training logs, assignment publishing, and automated grading);
  - Keep a "static frontend hosting" option: for lightweight demos, bundle `backend/src/content/` static course data at build time for serverless static deployment.
- **Simulation & Scenario Experience**
  - Continue improving flight exam field physics collisions, boundary constraints, and scoring feedback;
  - Validate and optionally adopt the refined surveying environment 3D asset (`refine_surveying_environment.py`);
  - Deepen drone soccer AI tactics, competition rule nuances, and replay experience.
- **Engineering & Open-Source Hygiene**
  - Clean up legacy unused dependencies in `backend/package.json`;
  - Add CI automation (`type-check` / `lint` / `build` / unit tests);
  - Expand browser E2E regression tests covering critical 3D interactive workflows.

---

## Related Docs

- [docs/design-standards.md](./docs/design-standards.md): Engineering design standards and technology rationale for each `Quad X` training module.

## License

This project is released under a [Personal Learning & Non-Commercial License](./LICENSE) (Copyright © 2026 ilioner, All Rights Reserved). Viewing, studying, and non-profit educational use are permitted provided copyright notices are retained. Commercial use, resale, standalone redistribution, or relicensing require prior written permission. For commercial licensing inquiries, please open a GitHub Issue.

## Friend Links

- [linux.do](https://linux.do/)

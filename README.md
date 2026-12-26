# Optimizer

Windows tweaks app — **rewritten in Rust with [Tauri v2](https://tauri.app)**.
The original was an Electron shell (`main.js`, still in the repo root as the
legacy entry point); its `index.html` was never committed, so the UI here is a
fresh recreation around the same idea: a frameless, transparent 1100×720
window whose tweak buttons run predefined PowerShell commands.

## What it does

- **Performance** — high performance power plan, visual effects, transparency,
  startup delay.
- **Privacy** — telemetry, advertising ID, activity history, tailored
  experiences.
- **Gaming** — Game DVR off, Game Mode on, mouse acceleration off, fullscreen
  optimizations off.
- **Debloat** — Copilot, Widgets, Bing in Start search, classic context menu,
  temp cleanup.
- **Network** — DNS flush, network throttling, QoS bandwidth reserve.

Every tweak has **Apply** and **Revert** buttons; revert restores the Windows
default. Commands are predefined in `src/main.js` — there is no free-text
command input. Tweaks marked **Admin** write to `HKLM` and need the app run as
administrator; the output console at the bottom shows exactly what PowerShell
reported.

## Run / build (Windows)

Prerequisites: [Rust](https://rustup.rs), Node 20+, and the
[Tauri Windows prerequisites](https://tauri.app/start/prerequisites/)
(WebView2 is already on Windows 11).

```powershell
npm install
npm run icon    # generates app-icon.png + src-tauri/icons/ (not committed)
npm run dev     # run in dev mode
npm run build   # release build + NSIS/MSI installers
```

Installers land in `src-tauri/target/release/bundle/`. CI
(`.github/workflows/build.yml`) builds on `windows-latest` and uploads the
NSIS installer and portable exe as artifacts on every push/PR.

## Layout

| Path | What |
| --- | --- |
| `src/` | Vanilla frontend (HTML/CSS/JS, no bundler) |
| `src-tauri/` | Rust app: window config, `run_powershell` command |
| `scripts/make-icon.py` | Generates the app icon PNG (stdlib only) |
| `main.js` | Legacy Electron entry point, kept for reference |

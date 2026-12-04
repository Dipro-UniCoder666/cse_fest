# PrSTU CSE SYNC — Cinematic Drone Show

A local, full-screen Canvas 2D show. Three original batch marks emerge in order, their particles travel into a rotating energy portal, form **PrSTU**, burst, and reassemble the approved CSE SYNC artwork. The final screen holds until replay.

## Run locally

Requirements: Python 3.8 or newer and a modern browser. Python 3.13.14 was used for the local server check. The site uses only browser APIs and local assets; there are no package installs, remote image requests, external JavaScript libraries, or audio dependencies.

From PowerShell or Command Prompt:

```bat
cd /d D:\Get_Together
py -3.13 main.py
```

Or double-click `run_local.bat`. The launcher uses the Python 3.13 interpreter registered with the Windows `py` launcher. The server serves the project at `http://127.0.0.1:8000` and opens the browser. If port 8000 is already in use, it tries the next eleven ports and prints the selected URL. Press **Ctrl+C** in the server terminal to stop it.

## Controls

- **Pause / resume** — freeze or continue the show.
- **Replay** — restart the complete sequence.
- **Fullscreen** — enter or leave browser fullscreen.

The presentation is silent by design; it does not require browser audio permission.

## Project map

- `index.html` — show canvas, controls and final event identity.
- `css/style.css` — black cinematic layout and responsive typography.
- `js/main.js` — asset loading, canvas lifecycle, controls and replay.
- `js/formations.js` — PNG/text-to-point conversion and responsive formation geometry.
- `js/particles.js` — typed-array point rendering and motion trails.
- `js/fireworks.js` — firework shell and spark simulation.
- `js/transitions.js` — timed scenes, portal, reveal, burst and final reconstruction.
- `js/camera.js` — scene-specific camera zoom.
- `assets/processed/` — Step 1 transparent drone-ready images.
- `reports/` — source audit, implementation notes and final test report.

The batch logo images are sampled from the Step 1 prepared PNGs in ENIAC → ALGORION → DIGITRON order. The checked-in `assets/asset_manifest.json` records source and working-copy paths. The show samples the approved root `CSE_SYNC_Symbol.png` directly, without redesign or crop; its opaque near-black background is converted into coverage during startup so the original neon point colours remain available over the black show canvas. The transparent Step 1 copy remains untouched. Image points are selected once during startup; animation frames update coordinates and draw particles.

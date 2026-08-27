# Desk Pet

An offline-first Electron desktop companion for Windows and macOS. Core reminders, task tracking, chat, animation, and settings use local files only. No telemetry, updater, or network request is included.

## Run locally

1. Install Node.js 18+.
2. In this folder run `npm install`.
3. Run `npm start` or double-click `run-windows.bat` / `run-mac.command`.

## Build

- Windows portable executable: `npm run build:win`
- macOS app bundle/DMG: `npm run build:mac`

The Windows artifact is written to `dist/Desk-Pet-1.0.0-portable.exe` and does not require installation or administrator rights.

## Local state and startup

State is stored at `%APPDATA%\\desk-pet\\state.json` on Windows and `~/Library/Application Support/desk-pet/state.json` on macOS. Launch on startup writes a per-user shortcut to the Windows Startup folder or a macOS LaunchAgent; no elevation is requested. `reset-position.bat` restores the emergency position `(100, 100)`.

## Replacing the pet

Replace `assets/pet.svg` with another SVG or PNG while keeping the same filename, or update `PET_ASSET` in `renderer/renderer.js`. The renderer applies procedural bobbing, breathing, blinking, walking tilt, and enter/exit transforms around that single sprite, so new art does not require animation code changes.

## Privacy and AI

Basic chat is entirely rule-based and offline. An OpenAI API key is only saved locally and is not used by this build; the optional AI adapter is intentionally left as a future integration point so enterprise users remain offline by default.

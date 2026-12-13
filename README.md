<div align="center">
  <img src="docs/assets/banner.svg" alt="KlipCut Studio Banner" width="100%" />

  <br /><br />

  [![Latest Release](https://img.shields.io/github/v/release/yashxrana1-ux/klipcut-studio?style=flat-square&color=173FAD&label=Release)](https://github.com/yashxrana1-ux/klipcut-studio/releases/latest)
  [![Platform](https://img.shields.io/badge/Platform-Windows%20x64%20%7C%20Web-111114?style=flat-square)](https://github.com/yashxrana1-ux/klipcut-studio/releases/latest)
  [![Stack](https://img.shields.io/badge/Stack-React%20%2B%20Electron%20%2B%20SQLite%20%2B%20GSAP-0b0b0d?style=flat-square)](#architecture)

  <br />

  <h3>
    <a href="https://github.com/yashxrana1-ux/klipcut-studio/releases/latest">Download Windows Installer (.exe)</a>
    &nbsp;·&nbsp;
    <a href="#features">Features</a>
    &nbsp;·&nbsp;
    <a href="#quick-start">Quick Start</a>
    &nbsp;·&nbsp;
    <a href="#auto-updates">Auto-Updates</a>
  </h3>
</div>

---

## Overview

**KlipCut Studio** is a desktop and web video clipping workstation built to turn long-form videos, podcasts, and YouTube live streams into edited short-form clips (`9:16`, `1:1`, `4:5`, `16:9`) with AI viral moment detection, 32+ animated subtitle presets, custom fonts, background music mixing, cloud storage sync, and social scheduling.

<div align="center">
  <img src="docs/assets/studio-preview.png" alt="KlipCut Studio Editor" width="100%" />
</div>

---

## Features

- **AI Viral Moment Detection & Bring-Your-Own-Key (BYOK):**
  - Supports **FreeLLMAPI** (any OpenAI-compatible endpoint), **Google Gemini (Free Tier)**, **Groq (Whisper Large v3 + Llama 3.3)**, **OpenRouter (`:free` models)**, and **OpenAI** — plus a built-in Web Audio RMS energy peak fallback.
- **YouTube Video & Live Stream Import via Cookies:**
  - Paste or upload Netscape `cookies.txt` to inspect and fetch private, age-gated, or live YouTube streams via `yt-dlp` and `ffmpeg`.
- **32+ Animated Subtitle Presets & Full Manual Editor:**
  - Includes `Hormozi Bold`, `MrBeast Pop`, `Ali Abdaal Clean`, `Gadzhi Editorial`, `Cobalt Studio`, `Karaoke Sweep`, `Cyber Terminal`, `Editorial Vogue`, `Brutalist Block`, and more.
  - Upload custom `.ttf` / `.otf` / `.woff2` fonts, adjust word-per-line, position, highlight colors, and edit AI-generated clip titles, caption lines, and timestamps inline.
- **Frame, Look, Audio & Batch Export:**
  - Aspect ratios (`9:16`, `1:1`, `4:5`, `16:9`), zoom/pan, blurred backdrop fill, 6 color looks, Background Music (BGM) mixing, `.mp4` (`ffmpeg` H.264/AAC) & `.webm` export, **Batch Export All Clips**, plus `.srt` / `.vtt` subtitle downloads.
- **Local PC & Cloud Storage (Browser OAuth):**
  - Save directly to a chosen PC folder via the File System Access API, or connect **Google Drive** and **Dropbox** via browser OAuth 2.0.
- **YouTube Shorts & Instagram Reels Scheduler:**
  - Connect YouTube & Instagram accounts with explicit permission prompts and schedule uploads into the SQLite-backed background queue.
- **Email/Password Auth & Admin Telemetry Panel:**
  - Built-in SQLite (`node:sqlite`) user authentication, PWA/desktop install tracking, and an Admin dashboard.

<div align="center">
  <img src="docs/assets/admin-preview.png" alt="KlipCut Studio Admin Panel" width="100%" />
</div>

---

## Quick Start

### Run in Browser (Dev Mode)
```powershell
npm install
node server/index.js   # Backend (SQLite + yt-dlp + ffmpeg) on :5174
npm run dev            # Frontend on :5173
```

### Build Windows Desktop `.exe`
```powershell
npm run electron:build
```
The NSIS installer (`KlipCut Studio Setup <version>.exe`) is output to `release/`.

---

## Auto-Updates

Packaged Windows builds include an in-app **Update** checker powered by GitHub Releases ([.github/workflows/release.yml](.github/workflows/release.yml)):

```powershell
# Bump version, commit, tag, and trigger GitHub Release build
npm run publish:update

# Or run the auto-sync watcher while developing
npm run auto-push
```

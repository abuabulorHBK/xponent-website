# XPONENT — Official Website (`xponentmusic.com`)

## Overview

This repository hosts the official artist website and 3D editorial discography showcase for **XPONENT**, deployed at **`xponentmusic.com`** from `https://github.com/abuabulorHBK/xponent-website.git`.

It is a zero-build static web application powered by native ES Modules, a Three.js (`v0.170.0`) import map, locally hosted WebP/MP3/MP4 media assets, and GitHub Pages deployment.

---

## Tech Stack & External Services

- **Frontend Architecture:** Modular Vanilla HTML5, CSS3 (Grid, Flexbox, CSS-3D fallbacks, `dvh`/`svh`, `env(safe-area-inset-*)`, Liquid Glass `backdrop-filter`), and native ES6+ JavaScript modules (`<script type="module">`).
- **3D & Audio-Reactive Graphics:** Three.js `0.170.0` via jsDelivr CDN import map (`#webglStage` + `#crateCanvas`), Web Audio API `AnalyserNode` (`fftSize = 64`), and 2D `<canvas>` audio visualizer bar. The finale crate initializes only when it approaches the viewport.
- **Typography:** Google Fonts (`Inter` 400/600/700 and `Oswald` 500/600/700).
- **Analytics:** Strictly opt-in **PostHog** web analytics configured via `POSTHOG_CONFIG` in [`js/config.js`](js/config.js) (`apiHost: "https://us.i.posthog.com"`), gated behind explicit user consent (`xponent_analytics_consent`) with privacy-preserving defaults (`autocapture: false`, `capture_pageview: false`, `capture_pageleave: false`, `disable_session_recording: true`, `person_profiles: 'never'`, `ip: false`, `respect_dnt: true`).
- **Hosting & CI/CD:** GitHub Pages via [`.github/workflows/static.yml`](.github/workflows/static.yml) (`path: '.'`) with custom domain [`CNAME`](CNAME).

---

## Repository Structure

```text
.
├── .github/workflows/static.yml       # GitHub Pages deployment workflow
├── .gitignore                         # Ignores .DS_Store, Thumbs.db, desktop.ini
├── CNAME                              # Custom domain: xponentmusic.com
├── PROJECT.md                         # Project architecture & maintenance guide
├── README.md                          # Repository README
├── index.html                         # Semantic 5-act HTML, SEO/OG/JSON-LD, import map
├── css/
│   └── styles.css                     # Light/dark architectural theme, 5-act layout, mobile/iOS 27 & fallback CSS
├── js/
│   ├── config.js                      # POSTHOG_CONFIG, SITE_CONFIG (links, 7 tracks, 2 videos, 12 photos)
│   ├── analytics.js                   # Opt-in PostHog consent lifecycle & event dispatch
│   ├── audio.js                       # #audioEngine, AnalyserNode, Media Session API, SVG waveforms, mobile sheet
│   ├── stage3d.js                     # Three.js fixed stage, procedural 3D vinyl/jewelcase/cassette & Act 5 crate
│   └── app.js                         # Specimen rendering, Vault #07 unlock, Liner Notes drawer, modals, routing
├── scripts/
│   └── optimize-assets.sh             # Reusable WebP/MP3/MP4 +faststart/preview/waveform generator
└── assets/
    ├── audio/
    │   ├── waveforms.json             # 72-bin normalized peak amplitudes for all 7 tracks
    │   ├── downloads/                 # ravan.mp3, wagwan.mp3
    │   └── stream/                    # bila-wasi-mastered.mp3, mind-your-business.mp3,
    │                                  # xponent-ft-maby-what-you-need.mp3, close-your-eyes.mp3, 1-plus-1.mp3
    ├── images/
    │   ├── covers/                    # Official PNG artwork plus bila-wasi and 1-plus-1 WebP covers
    │   ├── hero/                      # xponent-hero.webp
    │   ├── thumbnails/                # dock-skyline.webp, transit-station.webp
    │   └── gallery/                   # 6 curated WebP portraits (artistic-work-back, fire-hero, etc.)
    └── videos/
        ├── bila-wasi.mp4              # Faststart MP4
        ├── 1-plus-1.mp4               # Faststart MP4
        └── previews/                  # 4s muted 720p hover preview loops
```

---

## 5-Act Editorial Experience & Features

1. **Global Chrome:** Sticky Liquid Glass `.navbar`, fixed `#webglStage` (`z-index: 20`), left-edge 38px vertical ticker rail (`mix-blend-mode: difference`) displaying live `NOW PLAYING` track & BPM, and sticky Liquid Glass `.audio-bar` with live top frequency visualizer.
2. **Act 1 (`#home`, Light Gallery `#e8e8e6`):** 6 floating 3D music artifacts orbit for five seconds, feature **Close Your Eyes**, then settle into a compact 3D archive cabinet. The display remains in the hero only, paired with `PLAY CLOSE YOUR EYES` and `EXPLORE THE FIRE CATALOGUE` actions.
3. **Act 2 (`#manifesto`, Light Gallery):** Artist statement and kinetic `SOUND / BUILT / UNFILTERED` headline; the hero's floating artifacts no longer carry into this section.
4. **Act 3 (`#music`, Light Gallery):** Sticky `Listen On:` platform selector (`xponent_preferred_platform`), alternating numbered specimen cards `#01`–`#06` with inline SVG UPC barcodes, technical spec tables, world-space 3D artifact docking (`[data-specimen-dock]`), editorial interlude (`STORIES IN EVERY FREQUENCY`), and locked Vault `#07` (`1+1 (VAULT EDITION)`, unlocked via `[V]` key or triple-clicking the vault slot / `CATALOGUE` watermark).
5. **Act 4 (`#videos` & `#photos`, Dark Curtain `#070707`):** Slides over the light WebGL stage with subtle SVG film grain, `SOUND THAT CARVES ITS OWN PATH` backdrop type, hover-preview video tiles (`#videoModal`), and a six-photo parallax gallery using only images from `assets/images/gallery/` (`#photoModal` lightbox with keyboard & swipe support).
6. **Act 5 (`#contact`, Light Finale → Artist Portal):** `THANKS FOR LISTENING!`, rotating 3D wire record crate (`#crateCanvas`, initialized near the viewport), `LET'S TALK!` + `BACK TO TOP ↑`, and the 4-panel Artist Portal (`Biography`, `Music catalogue`, `Performance history`, `Connect with XP`) plus Press Kit (EPK) download, Drop Alert signup, `#privacySettings`, and the `HBK Platforms X VinHuB Labs` credit at the bottom.
7. **Liner Notes Drawer & Deep Linking:** `#linerNotesDrawer` with interactive 72-bar SVG waveform scrubber, studio story, specs, platform matrix, and `#music/<slug>` deep links (e.g., `/#music/ravan`).

---

## Mobile & iOS 27 Optimizations

- **Viewport & Safe Areas:** `viewport-fit=cover`, `apple-mobile-web-app-capable`, `black-translucent` status bar meta, `apple-touch-icon`, and `env(safe-area-inset-*)` padding across chrome, drawers, and modals.
- **Liquid Glass & Dynamic Viewport:** Frosted translucent `.navbar` / `.audio-bar` (`backdrop-filter: saturate(180%) blur(24px)`), `100dvh`/`100svh` heights, and `window.visualViewport` resize handling for Safari toolbar collapse/expand.
- **Touch Ergonomics:** Single-row horizontally scrollable `.platform-bar`, `>= 44px` mobile hit targets, expanded `.mobile-progress-bar` touch target, `16px` email input font size (preventing Safari auto-zoom), hover-only video previews, and swipe-down-to-close `#mobileNowPlayingSheet`.
- **WebKit Audio & WebGL Resilience:** Handles iOS `AudioContext` `'interrupted'` state, syncs `navigator.mediaSession.setPositionState` for Lock Screen / Dynamic Island scrubbing, caps mobile Three.js DPR at `1.5`, skips touch-move raycasts, handles `webglcontextlost`, and activates CSS-3D fallbacks (`body.fallback-3d`) under `prefers-reduced-motion: reduce`, unavailable WebGL, or narrow low-power devices.

---

## Catalogue (`SITE_CONFIG.tracks`)

| # | Slug | ID | Artifact | Title | Artist | BPM | Runtime |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `01` | `bila-wasi` | `XPN-001` | Vinyl | **BILA WASI (MASTERED)** | Xponent | 118 | `02:13` |
| `02` | `mind-your-business` | `XPN-002` | Vinyl | **MIND YOUR BUSINESS** | Xponent | 124 | `02:12` |
| `03` | `what-you-need` | `XPN-003` | Jewel Case | **WHAT YOU NEED** | Xponent feat. Maby | 108 | `03:25` |
| `04` | `close-your-eyes` | `XPN-004` | Vinyl | **CLOSE YOUR EYES** | Xponent | 96 | `02:04` |
| `05` | `ravan` | `XPN-005` | Jewel Case | **RAVAN** | Xponent | 132 | `02:31` |
| `06` | `wagwan` | `XPN-006` | Cassette | **WAGWAN** | Xponent | 140 | `02:44` |
| `07` *(Vault)* | `1-plus-1` | `XPN-VLT` | Cassette | **1+1 (VAULT EDITION)** | Xponent | 120 | `02:55` |

---

## Analytics Events (PostHog Opt-In)

Emitted only after user acceptance: `$pageview`, `file_download`, `outbound_link_click`, `booking_contact_click`, `track_selected`, `stream_platform_click`, `platform_selected`, `audio_play`, `audio_pause`, `audio_seek`, `artist_profile_section_open`, `video_open`, `video_play`, `video_complete`, `photo_open`, `liner_notes_open`, and `vault_unlocked`.

---

## Local Development & Asset Optimization

```bash
# Serve locally (ES modules require HTTP rather than file://)
python3 -m http.server 8000

# Optional: re-run asset optimization when adding new media
./scripts/optimize-assets.sh
```

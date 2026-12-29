# Jingyu Li — Portfolio (React)

The production site uses the [Chicago 2089 flight app](flight/README.md). Run `cd flight && npm ci && npm run dev` for the 3D version. The commands below for the repository root run the original scroll portfolio.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Local scroll build

```bash
npm run build
npm run preview
```

## Docker

Build and run the production flight image (Nginx serving the static bundle on port 80):

```bash
docker build -t portfolio-app .
docker run --rm -p 8080:80 portfolio-app
```

Then visit http://localhost:8080.

## Layout

- `src/App.jsx` — section/scroll plan and tweak defaults
- `src/components/ScrollVideo.jsx` — scroll-scrubbed background video (blob-loaded)
- `src/components/PillNav.jsx` — top liquid-glass pill nav (GSAP-animated capsule)
- `src/components/FloatingSection.jsx` — scale/fade card driven by scroll progress
- `src/components/ProgressRail.jsx` — right-edge progress bar
- `src/components/Loader.jsx` — boot screen tied to video download
- `src/components/AudioDock.jsx` — bottom-right music toggle + volume
- `src/components/sections.jsx` — Hero / Skills / Timeline / Contact / Billboard
- `public/assets/city-train.mp4` — background video
- `public/uploads/Leaving_Orbit.mp3` — background music

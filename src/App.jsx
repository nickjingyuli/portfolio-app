import { useEffect, useState } from "react";
import ScrollVideo from "./components/ScrollVideo.jsx";
import PillNav from "./components/PillNav.jsx";
import FloatingSection from "./components/FloatingSection.jsx";
import ProgressRail from "./components/ProgressRail.jsx";
import Loader from "./components/Loader.jsx";
import AudioDock from "./components/AudioDock.jsx";
import ScrollHint from "./components/ScrollHint.jsx";
import {
  HeroCard,
  SkillsCard,
  TimelineCard,
  ContactCard,
  Billboard,
} from "./components/sections.jsx";

const TWEAKS = {
  accentA: "#00fbff",
  accentB: "#ff5a00",
  headlineFont: "Space Grotesk",
  glassOpacity: 100,
  glassBlur: 6,
  glassGlow: 35,
  glassBrightness: 115,
  glassBounce: 62,
};

const FONT_MAP = {
  "Space Grotesk": '"Space Grotesk", sans-serif',
  Unbounded: '"Unbounded", sans-serif',
  Syncopate: '"Syncopate", sans-serif',
  "Major Mono": '"Major Mono Display", monospace',
  "Instrument Serif": '"Instrument Serif", serif',
};

export default function App() {
  const [videoReady, setVideoReady] = useState(false);
  const [dlProgress, setDlProgress] = useState(0);
  const [activeNav, setActiveNav] = useState(0);

  useEffect(() => {
    const r = document.documentElement;
    r.style.setProperty("--accent-1", TWEAKS.accentA);
    r.style.setProperty("--accent-2", TWEAKS.accentB);
    r.style.setProperty("--headline-font", FONT_MAP[TWEAKS.headlineFont] || FONT_MAP["Space Grotesk"]);
  }, []);

  const navItems = [
    { label: "Home", f: 0.0, range: [0.0, 0.17] },
    { label: "Skills", f: 0.4, range: [0.17, 0.55] },
    { label: "Path", f: 0.71, range: [0.55, 0.82] },
    { label: "Contact", f: 0.91, range: [0.82, 1.0] },
  ];

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      const idx = navItems.findIndex((n) => p >= n.range[0] && p < n.range[1]);
      setActiveNav(idx === -1 ? navItems.length - 1 : idx);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sections = [
    { key: "hero", start: 0.0, end: 0.16, peak: 0.0, mode: "entry", node: <HeroCard /> },
    {
      key: "bb1",
      start: 0.18,
      end: 0.3,
      peak: 0.55,
      node: <Billboard kicker="In transit · 04:12" line="Code is how I" italic="think out loud." />,
    },
    { key: "skills", start: 0.3, end: 0.5, peak: 0.5, node: <SkillsCard /> },
    {
      key: "bb2",
      start: 0.5,
      end: 0.6,
      peak: 0.55,
      node: <Billboard kicker="Signal · stable" line="Shipping" italic="beats perfection." />,
    },
    { key: "path", start: 0.6, end: 0.82, peak: 0.5, node: <TimelineCard /> },
    { key: "ctc", start: 0.82, end: 1.0, peak: 0.5, node: <ContactCard /> },
  ];

  return (
    <>
      <Loader ready={videoReady} progress={dlProgress} />

      <ScrollVideo
        src="/assets/city-train.mp4"
        onReady={() => setVideoReady(true)}
        onProgress={(p) => setDlProgress(p)}
      />
      <div className="video-dim" />
      <div className="vignette" />

      <PillNav
        activeIndex={activeNav}
        items={navItems}
        glass={{
          opacity: TWEAKS.glassOpacity / 100,
          blur: TWEAKS.glassBlur,
          glow: TWEAKS.glassGlow,
          brightness: TWEAKS.glassBrightness / 100,
          bounce: TWEAKS.glassBounce / 100,
        }}
      />

      <ProgressRail labels={["Hero", "Skills", "Path", "Contact"]} />

      <div style={{ position: "relative", height: "500vh" }} />

      {sections.map((s, i) => (
        <FloatingSection
          key={s.key}
          start={s.start}
          end={s.end}
          peakAt={s.peak}
          mode={s.mode || "fly"}
          zIndex={10 + i}
        >
          {s.node}
        </FloatingSection>
      ))}

      <ScrollHint />

      <AudioDock src="/uploads/Leaving_Orbit.mp3" />
    </>
  );
}

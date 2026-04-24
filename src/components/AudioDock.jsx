import { useEffect, useRef, useState } from "react";

export default function AudioDock({ src }) {
  const audioRef = useRef(null);
  const userToggledRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(35);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume / 100;
  }, [volume]);

  const tryPlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const p = audio.play();
    if (p && typeof p.then === "function") {
      p.then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const toggle = (e) => {
    e.stopPropagation();
    e.preventDefault();
    userToggledRef.current = true;
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      tryPlay();
    } else {
      audio.pause();
      setPlaying(false);
    }
  };

  const onVolume = (e) => {
    userToggledRef.current = true;
    const pct = Math.max(0, Math.min(100, parseInt(e.target.value, 10) | 0));
    setVolume(pct);
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = pct / 100;
    if (pct === 0 && !audio.paused) {
      audio.pause();
    } else if (pct > 0 && audio.paused && userToggledRef.current) {
      tryPlay();
    }
  };

  return (
    <>
      <audio ref={audioRef} src={src} loop preload="auto" />
      <div className="audio-dock">
        <button
          className={"audio-toggle" + (playing ? "" : " is-muted")}
          aria-label="Toggle background music"
          title="Toggle music"
          onClick={toggle}
        >
          <span className="label-mini">{playing ? "Sound on" : "Sound off"}</span>
          <span className="bars" aria-hidden="true">
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </span>
        </button>
        <div className="vol-pop">
          <div className="vol-slider-wrap">
            <input
              className="vol-slider"
              type="range"
              min="0"
              max="100"
              step="1"
              value={volume}
              aria-label="Volume"
              onChange={onVolume}
              style={{ "--vol": `${volume}%` }}
            />
          </div>
          <span className="vol-label">{String(volume).padStart(2, "0")}</span>
        </div>
      </div>
    </>
  );
}

import { useEffect, useState } from "react";

export default function Loader({ ready, progress = 0 }) {
  const [hidden, setHidden] = useState(false);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    if (ready) {
      setPct(100);
      const t = setTimeout(() => setHidden(true), 650);
      return () => clearTimeout(t);
    }
    setPct(Math.max(0, Math.min(99, progress * 100)));
  }, [ready, progress]);
  if (hidden) return null;
  return (
    <div className="loader-backdrop" style={{ opacity: ready ? 0 : 1 }}>
      <div className="font-mono text-[10px] tracking-[0.4em] text-white/60 uppercase">
        Booting&nbsp;Transit · NL//SYS
      </div>
      <div className="loader-track">
        <div className="loader-fill" style={{ width: `${pct}%`, transition: "width .25s linear" }} />
      </div>
      <div className="font-mono text-[10px] tracking-[0.3em] text-white/40">
        {pct.toFixed(0).padStart(3, "0")}%
      </div>
    </div>
  );
}

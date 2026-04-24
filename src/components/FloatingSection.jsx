import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function FloatingSection({
  start,
  end,
  children,
  peakAt = 0.55,
  zIndex = 10,
  xOffset = 0,
  yOffset = 0,
  mode = "fly",
}) {
  const elRef = useRef(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    const update = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;

      if (p < start || p > end) {
        el.style.opacity = 0;
        el.style.pointerEvents = "none";
        return;
      }
      const local = (p - start) / (end - start);
      let scale, opacity;
      if (mode === "entry") {
        const t = local;
        const ease = t * t;
        scale = 1 + ease * 1.1;
        opacity = Math.max(0, 1 - ease * 1.15);
      } else if (local < peakAt) {
        const t = local / peakAt;
        const ease = 1 - Math.pow(1 - t, 3);
        scale = 0.08 + ease * 0.92;
        opacity = Math.min(1, ease * 1.15);
      } else {
        const t = (local - peakAt) / (1 - peakAt);
        const ease = t * t;
        scale = 1 + ease * 0.9;
        opacity = 1 - ease;
      }
      el.style.transform = `translate(calc(-50% + ${xOffset}px), calc(-50% + ${yOffset}px)) scale(${scale})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.pointerEvents = opacity > 0.6 ? "auto" : "none";
    };

    update();
    const st = ScrollTrigger.create({
      trigger: document.documentElement,
      start: "top top",
      end: "bottom bottom",
      onUpdate: update,
      onRefresh: update,
    });
    return () => st.kill();
  }, [start, end, peakAt, xOffset, yOffset, mode]);

  return (
    <div ref={elRef} className="floating-section" style={{ zIndex, opacity: 0 }}>
      {children}
    </div>
  );
}

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function ProgressRail({ labels }) {
  const fillRef = useRef(null);
  useEffect(() => {
    const el = fillRef.current;
    if (!el) return;
    const update = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      el.style.height = `${(p * 100).toFixed(2)}%`;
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
  }, []);
  return (
    <>
      <div className="rail">
        <div className="rail-fill" ref={fillRef} />
      </div>
      <div className="rail-labels">
        {labels.map((l, i) => (
          <div key={i} style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}>
            {l}
          </div>
        ))}
      </div>
    </>
  );
}

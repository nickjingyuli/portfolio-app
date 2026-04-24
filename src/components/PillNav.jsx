import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

gsap.registerPlugin(ScrollToPlugin);

export default function PillNav({ activeIndex = 0, items, glass = {} }) {
  const {
    opacity = 1,
    blur = 6,
    glow = 35,
    brightness = 1.15,
    bounce = 0.62,
  } = glass;
  const logoRef = useRef(null);
  const navRef = useRef(null);
  const glassRef = useRef(null);
  const pillRefs = useRef([]);
  const [hoverIndex, setHoverIndex] = useState(null);

  const handleHover = () => {
    gsap.to(logoRef.current, { rotate: "+=90", duration: 0.5, ease: "power3.out" });
  };
  const scrollTo = (fraction) => {
    const target = (document.body.scrollHeight - window.innerHeight) * fraction;
    gsap.to(window, { duration: 1.8, scrollTo: target, ease: "power3.inOut" });
  };
  const navItems = items || [
    { label: "Home", f: 0 },
    { label: "Skills", f: 0.4 },
    { label: "Path", f: 0.71 },
    { label: "Contact", f: 0.91 },
  ];

  const focusedIndex = hoverIndex !== null ? hoverIndex : activeIndex;
  useEffect(() => {
    const glassEl = glassRef.current;
    const nav = navRef.current;
    const target = pillRefs.current[focusedIndex];
    if (!glassEl || !nav || !target) return;

    const move = () => {
      const navBox = nav.getBoundingClientRect();
      const tBox = target.getBoundingClientRect();
      const x = tBox.left - navBox.left;
      const w = tBox.width;
      gsap.to(glassEl, {
        x,
        width: w,
        duration: 0.75,
        ease: `elastic.out(1, ${bounce})`,
      });
      gsap.fromTo(
        glassEl,
        { scaleX: 1.18, scaleY: 0.82 },
        { scaleX: 1, scaleY: 1, duration: 0.8, ease: `elastic.out(1, ${Math.max(0.3, bounce - 0.07)})` }
      );
      glassEl.classList.add("visible");
    };

    const id = requestAnimationFrame(move);
    window.addEventListener("resize", move);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", move);
    };
  }, [focusedIndex, navItems.length, bounce]);

  const glassStyle = {
    transformOrigin: "center center",
    opacity,
    backdropFilter: `blur(${blur}px) saturate(1.8) brightness(${brightness})`,
    WebkitBackdropFilter: `blur(${blur}px) saturate(1.8) brightness(${brightness})`,
    boxShadow: `
      inset 0 1px 0 rgba(255,255,255,0.55),
      inset 0 -2px 6px rgba(255,255,255,0.12),
      inset 0 0 18px rgba(255,255,255,0.08),
      0 6px 22px rgba(0,0,0,0.35),
      0 0 24px color-mix(in oklab, var(--accent-1) ${glow}%, transparent)
    `,
  };

  return (
    <nav className="pill-nav-wrap">
      <button className="pill-logo" onMouseEnter={handleHover} onClick={() => scrollTo(0)} aria-label="Home">
        <svg ref={logoRef} viewBox="0 0 32 32" width="22" height="22" style={{ transformOrigin: "50% 50%" }}>
          <circle cx="9" cy="9" r="3" fill="#fff" />
          <circle cx="23" cy="9" r="3" fill="#fff" opacity=".55" />
          <circle cx="9" cy="23" r="3" fill="#fff" opacity=".55" />
          <circle cx="23" cy="23" r="3" fill="var(--accent-1)" />
        </svg>
      </button>
      <div className="pill-nav" ref={navRef} onMouseLeave={() => setHoverIndex(null)}>
        <span className="pill-glass" ref={glassRef} style={glassStyle} />
        {navItems.map((it, i) => (
          <button
            key={it.label}
            ref={(el) => (pillRefs.current[i] = el)}
            className={"pill" + (i === activeIndex ? " is-active" : "") + (i === hoverIndex ? " is-hover" : "")}
            onMouseEnter={() => setHoverIndex(i)}
            onClick={() => scrollTo(it.f)}
          >
            <span className="label">{it.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

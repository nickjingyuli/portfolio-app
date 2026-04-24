export function HeroCard() {
  return (
    <div
      className="flex flex-col items-center text-center gap-6"
      style={{ width: "min(92vw, 1100px)" }}
    >
      <div className="font-mono text-[10px] tracking-[0.45em] text-white/60 uppercase flex items-center gap-3">
        <span className="w-6 h-px bg-white/40" />
        Transit 01 · Now arriving
        <span className="w-6 h-px bg-white/40" />
      </div>
      <h1
        className="font-display font-light leading-[0.82]"
        style={{ fontSize: "clamp(3.2rem, 13vw, 13rem)", letterSpacing: "-0.04em" }}
      >
        <span className="block">
          Jingyu <span className="font-serif-it font-normal accent-text">Li</span>
        </span>
        <span className="block">
          builds <span className="font-serif-it font-normal">things</span>
        </span>
      </h1>
      <p className="font-mono text-xs md:text-sm tracking-[0.3em] uppercase text-white/70">
        Software engineer · chronic bug whisperer · caffeinated commuter
      </p>
      <div className="flex items-center gap-4 mt-2 font-mono text-[10px] tracking-[0.3em] uppercase text-white/50">
        <span>Lat 41.88°N</span>
        <span className="w-1 h-1 rounded-full bg-white/40" />
        <span>Lon 87.63°W</span>
        <span className="w-1 h-1 rounded-full bg-white/40" />
        <span>Alt ∞</span>
      </div>
    </div>
  );
}

export function SkillsCard() {
  const groups = [
    { label: "Frontend", items: ["React", "Next.js", "Angular", "Tailwind", "React Three Fiber", "Three.js"] },
    { label: "Backend", items: ["Node", "TypeScript", "PostgreSQL", "GraphQL"] },
    { label: "Infra", items: ["AWS", "Google Cloud", "Docker", "Kubernetes", "CI/CD"] },
    { label: "Curious", items: ["Blender", "WebGPU"] },
  ];
  return (
    <div className="panel-glass glow-ring p-5 sm:p-8 md:p-14" style={{ width: "min(92vw, 1050px)" }}>
      <div className="flex items-center justify-between mb-5 sm:mb-8">
        <div className="font-mono text-[9px] sm:text-[10px] tracking-[0.25em] sm:tracking-[0.35em] uppercase text-white/55">
          § 02 · Stack Diagnostics
        </div>
        <div className="font-mono text-[9px] sm:text-[10px] tracking-[0.25em] sm:tracking-[0.35em] uppercase text-white/45">
          run: ok
        </div>
      </div>
      <h2
        className="font-display text-2xl sm:text-4xl md:text-6xl lg:text-7xl leading-[0.95] mb-6 sm:mb-10"
        style={{ letterSpacing: "-0.03em" }}
      >
        I speak fluent <span className="font-serif-it accent-text">semicolons</span>, and several{" "}
        <span className="font-serif-it">dialects</span> of production.
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-5 sm:gap-y-8">
        {groups.map((g) => (
          <div key={g.label}>
            <div className="flex items-baseline gap-3 mb-2 sm:mb-3">
              <span className="tl-dot" />
              <div className="font-mono text-[10px] sm:text-[11px] tracking-[0.22em] sm:tracking-[0.3em] uppercase text-white/80">
                {g.label}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {g.items.map((s) => (
                <span key={s} className="skill-chip">
                  {s}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 sm:mt-10 pt-4 sm:pt-6 hairline flex items-center justify-between gap-2 font-mono text-[9px] sm:text-[10px] tracking-[0.2em] sm:tracking-[0.3em] uppercase text-white/45">
        <span>Uptime · 7yrs</span>
        <span>Coffee · critical</span>
      </div>
    </div>
  );
}

export function TimelineCard() {
  const rows = [
    {
      year: "2023 — now",
      role: "Full-Stack Engineer",
      where: "GasBuddy · Chicago, IL",
      note: "Shipping features to millions of drivers chasing cheaper fuel.",
    },
    {
      year: "2020 — 2022",
      role: "Full-Stack Engineer",
      where: "PDI Technologies · Chicago, IL",
      note: "Built retail & c-store software for the people who keep the pumps running.",
    },
    {
      year: "2014 — 2019",
      role: "B.S. and M.Eng. in Electrical & Computer Engineering",
      where: "University of Illinois at Urbana-Champaign",
      note: "Fell in love with software somewhere between circuits and compilers.",
    },
  ];
  return (
    <div className="panel-glass glow-ring p-5 sm:p-8 md:p-14" style={{ width: "min(94vw, 1100px)" }}>
      <div className="flex items-center justify-between mb-5 sm:mb-6">
        <div className="font-mono text-[9px] sm:text-[10px] tracking-[0.25em] sm:tracking-[0.35em] uppercase text-white/55">
          § 03 · Route History
        </div>
        <div className="font-mono text-[9px] sm:text-[10px] tracking-[0.25em] sm:tracking-[0.35em] uppercase text-white/45">
          stations · 03
        </div>
      </div>
      <h2
        className="font-display text-2xl sm:text-4xl md:text-6xl lg:text-7xl leading-[0.95] mb-6 sm:mb-10"
        style={{ letterSpacing: "-0.03em" }}
      >
        A <span className="font-serif-it accent-text">timeline</span>, with fewer{" "}
        <span className="font-serif-it">regrets</span> than expected.
      </h2>
      <div className="relative">
        <div className="absolute left-[5px] top-2 bottom-2 w-px bg-gradient-to-b from-white/40 via-white/10 to-transparent" />
        <div className="flex flex-col gap-4 sm:gap-7">
          {rows.map((r, i) => (
            <div
              key={i}
              className="grid grid-cols-[20px_1fr] md:grid-cols-[24px_180px_1fr] gap-x-3 sm:gap-x-6 items-start"
            >
              <div className="pt-1.5">
                <span className="tl-dot" />
              </div>
              <div className="md:hidden font-mono text-[9px] tracking-[0.2em] uppercase text-white/60 mb-1">
                {r.year}
              </div>
              <div className="hidden md:block font-mono text-[11px] tracking-[0.22em] uppercase text-white/60">
                {r.year}
              </div>
              <div className="col-start-2 md:col-auto md:pl-0">
                <div className="font-display text-sm sm:text-xl md:text-2xl text-white leading-tight">
                  {r.role} <span className="text-white/50">· {r.where}</span>
                </div>
                <div
                  className="text-white/60 text-xs sm:text-sm md:text-base mt-1 font-serif-it"
                  style={{ fontStyle: "italic" }}
                >
                  {r.note}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 sm:mt-10 pt-4 sm:pt-6 hairline font-mono text-[9px] sm:text-[10px] tracking-[0.22em] sm:tracking-[0.3em] uppercase text-white/45">
        Next station · unannounced · probably weird
      </div>
    </div>
  );
}

export function ContactCard() {
  return (
    <div className="panel-glass glow-ring p-8 md:p-14 text-center" style={{ width: "min(92vw, 1000px)" }}>
      <div className="font-mono text-[10px] tracking-[0.35em] uppercase text-white/55 mb-8">
        § 04 · Final stop
      </div>
      <h2
        className="font-display text-5xl md:text-7xl lg:text-8xl leading-[0.9] mb-6"
        style={{ letterSpacing: "-0.035em" }}
      >
        Say <span className="font-serif-it accent-text">hi</span>, or just lurk — both are{" "}
        <span className="font-serif-it">flattering</span>.
      </h2>
      <p className="font-mono text-xs tracking-[0.3em] uppercase text-white/55 mb-10">
        Response time · measured in espressos
      </p>
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-center gap-4 md:gap-5">
        <a
          href="mailto:nickjingyuli@gmail.com"
          className="group relative px-7 py-5 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-md hover:border-[var(--accent-1)] transition-colors text-left"
        >
          <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-white/50 mb-2">Email</div>
          <div className="font-display text-lg md:text-xl text-white group-hover:accent-text transition-colors">
            nickjingyuli@gmail.com
          </div>
        </a>
        <a
          href="https://www.linkedin.com/in/nick-jingyuli/"
          target="_blank"
          rel="noreferrer"
          className="group relative px-7 py-5 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-md hover:border-[var(--accent-1)] transition-colors text-left"
        >
          <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-white/50 mb-2">LinkedIn</div>
          <div className="font-display text-lg md:text-xl text-white group-hover:accent-text transition-colors">
            /in/nick-jingyuli
          </div>
        </a>
      </div>

      <div className="mt-12 pt-6 hairline flex items-center justify-between font-mono text-[9px] tracking-[0.3em] uppercase text-white/40">
        <span>NL // 2026</span>
        <span>End of line</span>
        <span>Mind the gap</span>
      </div>
    </div>
  );
}

export function Billboard({ kicker, line, italic }) {
  return (
    <div className="text-center" style={{ width: "min(92vw, 900px)" }}>
      <div className="font-mono text-[10px] tracking-[0.45em] uppercase text-white/55 mb-5">{kicker}</div>
      <div className="font-display text-4xl md:text-6xl leading-[0.95]" style={{ letterSpacing: "-0.03em" }}>
        {line} <span className="font-serif-it accent-text">{italic}</span>
      </div>
    </div>
  );
}

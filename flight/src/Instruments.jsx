import React from 'react'
import { buildings, bridges, rail } from './world'

const range = 0.126
const track = Array.from({ length: 96 }, (_, i) => rail(i * 16 - 760))
  .map((p) => [p.x, p.z].join(','))
  .join(' ')
// Keep the district map fixed in world coordinates. Only its enclosing group
// needs to move when the pilot changes course.
const map = (
  <g>
    <polyline points={track} fill="none" stroke="#7cabff" strokeWidth="5" />
    {bridges.map((b) => (
      <path
        key={b.z}
        d={`M${b.x - b.span / 2} ${b.z}h${b.span}`}
        stroke="#72a8b7"
        strokeWidth="5"
      />
    ))}
    {buildings.map(({ x, z, w }, i) => (
      <rect
        key={i}
        x={x - 18 * w}
        y={z - 19 * w}
        width={36 * w}
        height={38 * w}
        fill="#508ea0"
        rx="3"
      />
    ))}
  </g>
)

export function Radar({ data }) {
  return (
    <svg viewBox="-100 -46 200 92" className="radar" aria-label="District radar">
      <defs>
        <clipPath id="range">
          <circle r="42" />
        </clipPath>
      </defs>
      <g clipPath="url(#range)">
        <circle r="42" fill="#061b29" />
        <path d="M0 0L-31 -38H31Z" fill="#0d4855" />
        <g transform={`rotate(${-data.heading}) scale(${range}) translate(${-data.x} ${-data.z})`}>
          {map}
          {data.contacts.map(([x, z], i) => (
            <circle key={i} cx={x} cy={z} r="10" fill="#ffd291" />
          ))}
        </g>
        <g stroke="#50cad2" strokeWidth=".45" fill="none">
          <circle r="41" />
          <circle r="23" strokeDasharray="1 3" />
          <path d="M-42 0H42M0 -42V42" />
        </g>
        <path d="M0 -6L5 5L0 3L-5 5Z" fill="#d6ffff" />
      </g>
      {[-1, 1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={`M52 ${-18 + i * 6}h${i % 3 ? 6 : 12}`}
              stroke="#4498b1"
              strokeWidth="1.2"
            />
          ))}
        </g>
      ))}
    </svg>
  )
}

const ticks = Array.from({ length: 31 }, (_, i) => (
  <path
    key={i}
    transform={`rotate(${i * 9 - 135})`}
    d={i % 5 ? 'M0 -44v3' : 'M0 -45v7'}
    stroke={i % 5 ? '#4e94a5' : '#a4eeff'}
    strokeWidth={i % 5 ? 1 : 2}
  />
))
export function Instruments({ data }) {
  const pitch = Math.max(-29, Math.min(29, data.pitch * 0.94))
  const climb = Math.round(data.climb)
  return (
    <>
      <svg className="gauge attitude" viewBox="-50 -50 100 100" aria-label="Artificial horizon">
        <defs>
          <clipPath id="horizon">
            <circle r="34" />
          </clipPath>
        </defs>
        <circle r="47" fill="#061421" stroke="#1b4153" />
        {ticks}
        <g clipPath="url(#horizon)">
          <g transform={`rotate(${data.bank}) translate(0 ${pitch})`}>
            <rect x="-60" y="-70" width="120" height="70" fill="#165573" />
            <rect x="-60" width="120" height="70" fill="#152332" />
            <path d="M-54 0H54" stroke="#8fefff" strokeWidth="1.7" />
            <path d="M-8 -10h16M-13 -20h26M-8 10h16M-13 20h26" stroke="#74c6d9" fill="none" />
          </g>
        </g>
        <path
          d="M-30 0h16l4 4 M30 0h-16l-4 4 M-4 0h8"
          fill="none"
          stroke="#ffcf86"
          strokeWidth="3"
        />
        <path d="M-4 -36L0 -42L4 -36Z" fill="#ffcf86" transform={`rotate(${data.bank})`} />
        <text y="44">ATT</text>
      </svg>
      <Radar data={data} />
      <svg
        className="gauge climb"
        viewBox="-50 -50 100 100"
        aria-label={`Vertical speed ${climb} metres per second`}
      >
        <circle r="47" fill="#061421" stroke="#1b4153" />
        {ticks}
        <circle r="34" stroke="#236473" fill="#082131" />
        <path
          d="M-3 -32L0 -45L3 -32Z"
          fill="#ffcd80"
          transform={`rotate(${Math.max(-135, Math.min(135, climb * 3))})`}
        />
        <text y="-12">V/S</text>
        <text y="11" className="readout">
          {climb > 0 ? '+' : ''}
          {climb}
        </text>
        <text y="25">M/S</text>
        <path d="M-10 41h20" stroke="#49879c" />
      </svg>
    </>
  )
}

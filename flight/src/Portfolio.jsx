import React, { useEffect, useRef, useState } from 'react'
import { groups, rows, email, linkedIn } from '../../src/portfolio.js'
import { destinations } from './destinations'
import { actions } from './boards.js'
import { signs } from './world.js'
import './portfolio.css'

const arrows = {
  mail: 'M3 5h18v14H3zM3 5l9 8 9-8',
  next: 'M4 12h16M14 6l6 6-6 6',
  close: 'm6 6 12 12M6 18 18 6',
  external: 'M5 19 19 5M6 5h13v13',
  play: 'M7 4v16l13-8Z',
  fly: 'm3 20 9-17 9 17-9-4Z',
  eye: 'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  eyeOff: 'M3 3l18 18M9 5.2Q16 3 22 12q-1 2-3 3.6M6 6.8Q3.5 9 2 12q6 10 15 6M9 10a3.5 3.5 0 0 0 5 5',
  copy: 'M9 9h11v12H9zM15 6V3H4v12h2',
  check: 'm4 13 5 5L20 6',
  pin: 'M12 22s7-8 7-13a7 7 0 0 0-14 0c0 5 7 13 7 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
}
export function Icon({ name, size = 17 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === 'play' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={arrows[name]} />
    </svg>
  )
}

function getSection() {
  const section = destinations.findIndex((d) => location.hash === '#' + d.id)
  const board = history.state?.board
  return section >= 0 && signs[board]?.[4] === section ? board : section
}
export function usePortfolio() {
  const [board, setBoard] = useState(getSection)
  const index = signs[board]?.[4] ?? -1
  const [preview, setPreview] = useState(-1)
  const returnLink = useRef(null)
  useEffect(() => {
    if (index < 0 && returnLink.current) {
      document.querySelector(returnLink.current)?.focus({ preventScroll: true })
      returnLink.current = null
    }
  }, [index])
  useEffect(() => {
    const sync = () => {
      setBoard(getSection())
      setPreview(-1)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  function open(id, keyboard = false) {
    const i = signs[id][4]
    const url = '#' + destinations[i].id
    if (keyboard) returnLink.current = '.destinations a[href="' + url + '"]'
    if (index < 0) history.pushState({ portfolio: true, board: id }, '', url)
    else history.replaceState({ ...history.state, board: id }, '', url)
    setPreview(-1)
    setBoard(id)
  }
  function close(flying = false) {
    if (flying) returnLink.current = null
    setBoard(-1)
    if (history.state?.portfolio) history.back()
    else {
      history.replaceState(null, '', location.pathname + location.search)
    }
  }
  return { board, index, open, close, preview, setPreview }
}

export function Directory({ portfolio, home }) {
  return (
    <div className={home ? 'intro' : 'inFlight'}>
      {home && (
        <>
          <div className="location">
            <Icon name="pin" size={14} /> Chicago, IL
          </div>
          <h1>
            Jingyu <em>Li</em>
          </h1>
          <p>Full-stack software engineer</p>
        </>
      )}
      <div className="destinations" role="navigation" aria-label="Portfolio">
        {destinations.map((d, i) => (
          <a
            key={d.id}
            style={{ '--tone': d.color }}
            href={'#' + d.id}
            aria-label={d.label}
            onPointerEnter={() => portfolio.setPreview(i)}
            onPointerLeave={() => portfolio.setPreview(-1)}
            onFocus={() => portfolio.setPreview(i)}
            onBlur={() => portfolio.setPreview(-1)}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
                e.preventDefault()
                portfolio.open(i, e.detail === 0)
              }
            }}
          >
            <span aria-hidden="true">0{i + 1}</span>
            {d.label}
            <Icon name="external" size={13} />
          </a>
        ))}
      </div>
    </div>
  )
}

function CopyEmail() {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 3000)
    return () => clearTimeout(timer)
  }, [status])
  async function copy() {
    try {
      await navigator.clipboard.writeText(email)
      setStatus('Email copied')
    } catch {
      setStatus('Select the address to copy it.')
    }
  }
  return (
    <>
      <button onClick={copy} title={status || 'Copy email address'} aria-label="Copy email address">
        <Icon name={status === 'Email copied' ? 'check' : 'copy'} />
      </button>
      <span role="status" className="copyStatus">
        {status}
      </span>
    </>
  )
}
function Contact() {
  return (
    <>
      <p className="note">
        Have a project in mind or a question about this city? I’d love to hear from you.
      </p>
      <div className="contactLine">
        <a href={'mailto:' + email}>
          <small>Email</small>
          {email}
        </a>
        <CopyEmail />
      </div>
      <div className="contactLine">
        <a href={linkedIn} target="_blank" rel="noreferrer">
          <small>LinkedIn</small>Jingyu Li
          <Icon name="external" />
        </a>
      </div>
    </>
  )
}

function Content({ index }) {
  if (index === 0)
    return (
      <ol className="timeline">
        {rows.map((r) => (
          <li key={r.year}>
            <small>{r.year}</small>
            <h3>{r.where.split(' · ')[0]}</h3>
            <div>{r.role}</div>
            <p>{r.note}</p>
          </li>
        ))}
      </ol>
    )
  if (index === 1)
    return (
      <div className="stack">
        {groups.map((group) => (
          <div key={group.label}>
            <h3>{{ Infra: 'Infrastructure', Curious: 'Exploring' }[group.label] ?? group.label}</h3>
            <ul>
              {group.items.map((item) => (
                <li key={item}>{item === 'Node' ? 'Node.js' : item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    )
  return <Contact />
}

export function FocusControls({ portfolio, fly }) {
  const { index, close, open } = portfolio
  const prev = (index + destinations.length - 1) % destinations.length
  const next = (index + 1) % destinations.length
  const label = destinations[index].label
  useEffect(() => {
    const title = document.title
    document.title = label + ' — Jingyu Li'
    return () => {
      document.title = title
    }
  }, [label])
  return (
    <>
      <div className="flyHere">
        <button onClick={fly} aria-label="Fly from here">
          <Icon name="fly" />
          Fly<span> from here</span>
        </button>
        <div>Drag or use WASD</div>
      </div>
      <div className="focusControls" role="group" aria-label="Billboard controls">
        <button onClick={() => close()} title="Return to previous view (Esc)">
          <Icon name="close" />
          Back
        </button>
        {index === 2 && <CopyEmail />}
        <button
          className="previous"
          aria-label={'Previous billboard, ' + destinations[prev].label}
          onClick={() => open(prev)}
        >
          <Icon name="next" />
        </button>
        <button
          aria-label={'Next billboard, ' + destinations[next].label}
          onClick={() => open(next)}
        >
          <Icon name="next" />
        </button>
      </div>
      <div className="boardReader" aria-live="polite">
        <h2>{label}</h2>
        {index === 2 ? (
          actions.map((a) => (
            <a
              key={a.id}
              id={a.id}
              href={a.href}
              rel="noreferrer"
              target={a.href === linkedIn ? '_blank' : undefined}
              aria-label={a.label + ' ' + a.text}
            >
              <Icon name={a.href === linkedIn ? 'external' : 'mail'} />
            </a>
          ))
        ) : (
          <Content index={index} />
        )}
      </div>
    </>
  )
}

export function TextPortfolio() {
  return (
    <div className="textPortfolio">
      <div className="paper">
        <h1>
          Jingyu <em>Li</em>
        </h1>
        <p>Full-stack software engineer · Chicago, IL</p>
        {destinations.map((d, index) => (
          <article key={d.id} style={{ '--tone': d.color }}>
            <h2>{d.label}</h2>
            <Content index={index} />
          </article>
        ))}
        <a className="backCity" href={location.pathname}>
          Open the 3D city <Icon name="next" />
        </a>
      </div>
    </div>
  )
}

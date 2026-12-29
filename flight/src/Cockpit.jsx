import { cameraGuide, flightFov } from './destinations'
import { scenePixelRatio, flightResolution } from './performance'
import React, { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import Scene from './Scene'
import { Instruments } from './Instruments'
import { newPilot, boulevardPilot, release, manual } from './world'
import './style.css'
import { Directory, Icon, FocusControls, TextPortfolio, usePortfolio } from './Portfolio'

const controls = [
  ['W S', 'Forward / reverse'],
  ['A D', 'Strafe'],
  ['Drag / arrows', 'Look and steer'],
  ['Space / Q', 'Climb / descend'],
  ['Shift', 'Boost'],
  ['Esc', 'Hover'],
  ['R', 'Restart tour'],
  ['G', 'Boulevard view'],
  ['H', 'Cockpit view'],
  ['F', 'Performance'],
  ['V', 'Compare lighting'],
]
const keys = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyE',
  'KeyQ',
  'Space',
  'ArrowLeft',
  'ArrowRight',
  'ArrowDown',
  'ArrowUp',
])

function useFlight(pilot, ui) {
  useEffect(() => {
    const p = pilot.current
    const stop = () => {
      release(p)
      if (p.mode === 'manual') p.v.setScalar(0)
    }
    function down(e) {
      if (ui.text || (ui.focused && e.repeat)) return
      if (e.altKey || e.metaKey || (e.ctrlKey && e.code !== 'ControlLeft')) return
      if (e.code === 'Escape') {
        if (ui.focused) {
          ui.close()
          return
        }
        if (ui.help) {
          ui.setHelp(false)
          return
        }
        manual(p)
        stop()
      }
      if (ui.help) return
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ControlLeft') {
        p.keys.add(e.code)
        return
      }
      if (keys.has(e.code)) {
        if (e.code === 'Space' && e.target.tagName === 'BUTTON') return
        e.preventDefault()
        ui.fly()
        p.keys.add(e.code)
      }
      if (e.repeat) return
      if (ui.focused && !['KeyR', 'KeyG'].includes(e.code)) return
      if (e.code === 'KeyH') ui.launch()
      if (e.code === 'KeyR') ui.reset()
      if (e.code === 'KeyG') ui.boulevard()
      if (e.code === 'KeyH') ui.setHidden((v) => !v)
      if (e.code === 'KeyV') ui.setCinematic((v) => !v)
      if (e.code === 'KeyF') ui.setStats((v) => !v)
    }
    const up = (e) => p.keys.delete(e.code)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', stop)
      // Clearing on entry stops any held flight input. On exit the first
      // key, drag or stick gesture already belongs to the resumed flight.
      if (!ui.focused) stop()
    }
  }, [pilot, ui.help, ui.focused, ui.text])
}

function Dial({ value, unit, label, side, percent }) {
  return (
    <div className={'dial ' + side}>
      <div className="dialLabel">{label}</div>
      <div>
        <b>{String(value).padStart(3, '0')}</b> {unit}
      </div>
      <div className="meter">
        <span style={{ width: percent + '%' }} />
      </div>
    </div>
  )
}

function Overlay({ data, stats }) {
  return (
    <>
      <div className="compass">
        <span style={{ backgroundPositionX: -data.heading * 2 + 'px' }} />
        <b>{String(data.heading).padStart(3, '0')}°</b>
      </div>
      <svg className="sight" viewBox="0 0 100 40">
        <path
          d="M0 20H27L34 27M66 27L73 20H100 M50 1V9"
          stroke="currentColor"
          fill="none"
          strokeWidth="1.5"
        />
        <circle cx="50" cy="20" r="2" fill="currentColor" />
      </svg>
      {data.warning && <div className="caution">PROXIMITY LIMIT</div>}
      <Dial value={data.speed} unit="KM/H" label="AIRSPEED" side="speed" percent={data.speed / 3} />
      <Instruments data={data} />
      <Dial value={data.alt} unit="M" label="ALTITUDE" side="alt" percent={data.alt / 4.1} />
      {stats && (
        <div className="stats">
          {data.fps} FPS · {data.calls} CALLS · {Math.round(data.triangles / 1000)}K TRIS ·{' '}
          {data.scale}% RES
        </div>
      )}
    </>
  )
}

function TouchStick({ pilot, fly, focused }) {
  const [held, setHeld] = useState(false)
  const [pos, set] = useState([0, 0])
  const move = (e) => {
    const b = e.currentTarget.getBoundingClientRect()
    const radius = b.width * 0.36
    const x = (e.clientX - b.left - b.width / 2) / radius,
      y = (e.clientY - b.top - b.height / 2) / radius
    const f = Math.max(1, Math.hypot(x, y))
    pilot.current.stick = { x: x / f, y: y / f }
    set([(x / f) * b.width * 0.29, (y / f) * b.width * 0.29])
  }
  return (
    <div className={focused || held ? 'touch compactStick' : 'touch'}>
      <div
        className="stick"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setHeld(focused)
          fly()
          move(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
        }}
        onLostPointerCapture={() => {
          pilot.current.stick = { x: 0, y: 0 }
          setHeld(false)
          set([0, 0])
        }}
      >
        <i style={{ transform: `translate(${pos[0]}px,${pos[1]}px)` }} />
      </div>
      {['KeyE', 'KeyQ'].map((key, i) => (
        <button
          key={key}
          aria-label={i ? 'Descend' : 'Ascend'}
          onPointerDown={(e) => {
            fly()
            e.currentTarget.setPointerCapture(e.pointerId)
            pilot.current.keys.add(key)
          }}
          onLostPointerCapture={() => pilot.current.keys.delete(key)}
        >
          {i ? '−' : '+'}
        </button>
      ))}
    </div>
  )
}

function displayRatio(compact) {
  return scenePixelRatio(window.innerWidth, window.innerHeight, window.devicePixelRatio, compact)
}

export default function Cockpit() {
  // Pick a reflection capture size once. Rotating a phone during flight
  // should not rebuild the district or invalidate the reflection probe.
  const [compact] = useState(
    () =>
      matchMedia('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) <= 600 ||
      navigator.deviceMemory <= 4,
  )
  const [scale, setScale] = useState(1)
  const [pixelRatio, setPixelRatio] = useState(() => displayRatio(compact))
  useEffect(() => {
    const resize = () => setPixelRatio(displayRatio(compact))
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [compact])
  const pilot = useRef(newPilot())
  const [guide] = useState(cameraGuide)
  const [home, setHome] = useState(true)
  const portfolio = usePortfolio()
  const focused = portfolio.index !== -1
  const picker = useRef(null)
  function launch() {
    if (focused) portfolio.close(true)
    setHome(false)
  }
  function welcome() {
    Object.assign(pilot.current, newPilot(), { reducedMotion: pilot.current.reducedMotion })
    setHome(true)
    setHelp(false)
    setHidden(false)
  }
  function fly() {
    guide.takeControl(pilot.current)
    launch()
    manual(pilot.current)
  }
  const [data, report] = useState(null)
  const [slowLoad, setSlowLoad] = useState(false)
  const ready = !!data
  useEffect(() => {
    if (ready) return
    const timeout = setTimeout(() => setSlowLoad(true), 10000)
    return () => clearTimeout(timeout)
  }, [ready])
  const [help, setHelp] = useState(false)
  const [cinematic, setCinematic] = useState(true)
  const [stats, setStats] = useState(false)
  const [quality, setQuality] = useState(true)
  const [hidden, setHidden] = useState(false)
  const cockpitAction = hidden ? 'Show cockpit' : 'Hide cockpit'
  const toggleCockpit = () => setHidden((value) => !value)
  const drag = useRef(null)
  function reset() {
    launch()
    Object.assign(pilot.current, newPilot(), { reducedMotion: pilot.current.reducedMotion })
  }
  function boulevard() {
    launch()
    Object.assign(pilot.current, boulevardPilot(), { reducedMotion: pilot.current.reducedMotion })
    setCinematic(true)
    setHelp(false)
  }
  useFlight(pilot, {
    text: slowLoad,
    launch,
    fly,
    close: portfolio.close,
    focused,
    reset,
    boulevard,
    help,
    setHelp,
    setStats,
    setHidden,
    setCinematic,
  })
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    function sync() {
      pilot.current.reducedMotion = media.matches
      if (media.matches) manual(pilot.current)
    }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  if (slowLoad) return <TextPortfolio />
  const tour = data?.mode === 'tour'
  return (
    <main
      className={data?.reading ? 'reading' : undefined}
      onClick={(e) => {
        if (e.target.closest('button') && e.detail) e.target.closest('button').blur()
      }}
    >
      <a href="?view=text" className="skipFlight">
        Skip to text portfolio
      </a>
      <div
        className="viewport"
        onPointerDown={(e) => {
          if (e.button !== 0 || drag.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          picker.current?.down(e, focused)
          drag.current = {
            pointerId: e.pointerId,
            clientX: e.clientX,
            clientY: e.clientY,
            active: false,
          }
        }}
        onPointerUp={(e) => {
          if (!drag.current || drag.current.pointerId !== e.pointerId || drag.current.active) return
          const hit = picker.current?.up(e, focused)
          if (!hit) {
            if (focused) portfolio.close()
            return
          }
          if (hit.id !== portfolio.board) portfolio.open(hit.id)
          else if (hit.action) {
            document.getElementById(hit.action.id)?.click()
          }
        }}
        onLostPointerCapture={(e) => {
          if (drag.current?.pointerId === e.pointerId) drag.current = null
        }}
        onPointerMove={(e) => {
          picker.current?.move(e, focused)
          if (!drag.current || drag.current.pointerId !== e.pointerId) return
          if (
            !drag.current.active &&
            Math.hypot(e.clientX - drag.current.clientX, e.clientY - drag.current.clientY) <= 6
          )
            return
          if (!drag.current.active) fly()
          const p = pilot.current
          p.dragYaw -= (e.clientX - drag.current.clientX) * 0.004
          p.dragPitch -= (e.clientY - drag.current.clientY) * 0.004
          Object.assign(drag.current, { clientX: e.clientX, clientY: e.clientY, active: true })
        }}
      >
        <Canvas
          gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
          camera={{ near: 0.075, far: 2200, fov: flightFov }}
          dpr={flightResolution(pixelRatio, quality, scale, focused)}
          aria-hidden="true"
        >
          <Suspense fallback={null}>
            <Scene
              cinematic={cinematic}
              pilot={pilot}
              home={home}
              section={portfolio.board}
              preview={portfolio.preview}
              picker={picker}
              guide={guide}
              report={report}
              quality={quality}
              compact={compact}
              economy={compact || scale <= 0.82}
              setScale={setScale}
              hidden={hidden}
            />
          </Suspense>
        </Canvas>
      </div>
      {!data && <div className="loading">INITIALIZING FLIGHT SYSTEMS</div>}
      {data && !hidden && !focused && (
        <>
          <div className="shade" />
          {!cinematic && <span className="original">Original lighting</span>}
          {home && <div className="homeShade" />}
          <header>
            <button aria-label="Portfolio home" className="brand" onClick={welcome}>
              <svg viewBox="0 0 44 36" width="43" fill="currentColor">
                <path d="M0 4L20 12V18L5 10ZM44 4L24 12V18L39 10ZM7 15L20 20V26L12 21ZM37 15L24 20V26L32 21ZM22 0L25 8H19ZM19 28H25L22 35Z" />
              </svg>
              <div>
                <strong>{home ? 'CHICAGO' : 'JINGYU LI'}</strong>
                <small>{home ? 'FLIGHT  /  2089' : 'CHICAGO  /  2089'}</small>
              </div>
            </button>
          </header>
          <Directory portfolio={portfolio} home={home} />
          <Overlay data={data} stats={stats} />
          {!home && !tour && !help && (
            <div className="pilotHint" role="status">
              <span>
                WASD to fly &nbsp; · &nbsp; Drag to steer &nbsp; · &nbsp; Space / Q for altitude
              </span>
              <span>Drag to steer · Fly with the left stick</span>
            </div>
          )}
        </>
      )}
      {/* Keep touch controls mounted through takeoff, even with the cockpit hidden. */}
      {data && (focused || !home) && (
        <TouchStick pilot={pilot} fly={fly} focused={focused} />
      )}
      {data && focused && <FocusControls portfolio={portfolio} fly={fly} />}
      {data && !focused && (
        <nav className="flightBar">
          {home && (
            <button className="launch" onClick={reset}>
              <Icon name="play" size={13} />
              City tour
            </button>
          )}
          {!hidden && (
            <button className="mode" onClick={() => (home || tour ? fly() : reset())}>
              {home ? <Icon name="fly" size={16} /> : <i />}
              {home ? 'Free flight' : tour ? 'Take control' : 'Restart tour'}
            </button>
          )}
          <button
            className="cockpitToggle"
            aria-label={cockpitAction}
            aria-keyshortcuts="H"
            title={cockpitAction + ' (H)'}
            onClick={toggleCockpit}
          >
            <Icon name={hidden ? 'eyeOff' : 'eye'} size={21} />
          </button>
          <button
            aria-label="Flight controls"
            title="Flight controls"
            onClick={() => setHelp(!help)}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.5"
            >
              <path d="M2 7H7M11 7H22M2 17H14M18 17H22" />
              <circle cx="9" cy="7" r="2" />
              <circle cx="16" cy="17" r="2" />
            </svg>
          </button>
        </nav>
      )}
      {help && (
        <div className="modal" onClick={() => setHelp(false)}>
          <section role="dialog" aria-label="Flight controls" onClick={(e) => e.stopPropagation()}>
            <h2>
              Flight controls{' '}
              <button autoFocus aria-label="Close" onClick={() => setHelp(false)}>
                ×
              </button>
            </h2>
            <p>Fly up to a billboard or select it to focus. Press Esc to return. Drag to steer.</p>
            <div className="keyboard">
              {controls.map(([k, v]) => (
                <div key={k}>
                  {v}
                  <kbd>{k}</kbd>
                </div>
              ))}
            </div>
            <p className="mobile">Use the left stick to fly and + / − to change altitude.</p>
            <button className="lookSwitch" onClick={boulevard}>
              Fly over the boulevard
            </button>
            <button className="lookSwitch" onClick={() => setCinematic(!cinematic)}>
              {cinematic ? 'Compare with original lighting' : 'Use cinematic lighting'}
            </button>
            <button className="lookSwitch" onClick={welcome}>
              Portfolio home
            </button>
            <a className="plainLink" href="?view=text">
              View text portfolio
            </a>
            <div className="options">
              <button onClick={() => setQuality(!quality)}>Glow {quality ? 'on' : 'off'}</button>
              <button onClick={() => setStats(!stats)}>Stats {stats ? 'on' : 'off'}</button>
              <button onClick={toggleCockpit}>{cockpitAction}</button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

export class Boundary extends React.Component {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    return this.state.error ? <TextPortfolio /> : this.props.children
  }
}

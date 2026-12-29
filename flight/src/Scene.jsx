import React, { useEffect, useMemo, useRef } from 'react'
import { useLoader, useThree, useFrame } from '@react-three/fiber'
import * as T from 'three'
import { DistrictLoader } from './districtLoader.js'
import { createBloom } from './bloom.js'
import assetsUrl from '../models/district.glb?url'
import { district } from './city'
import { createLook } from './look'
import { step } from './world'
import { visibility, resolutionGovernor } from './performance.js'

import { displayPicker } from './destinations'

function cockpit(assets) {
  const cabin = assets.getObjectByName('Cabin').clone()
  const colors = {
    Deck: 0x10192b,
    Metal: 0x121e34,
    Inset: 0x030815,
    Trim: 0x33425c,
    LED: 0x60ecff,
    Amber: 0xff9930,
  }
  cabin.traverse((m) => {
    if (!m.isMesh) return
    const name = m.material.name
    m.material = new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false, color: colors[name] })
    m.material.name = name
    if (name === 'LED' || name === 'Amber') m.material.color.multiplyScalar(2.3)
  })
  cabin.renderOrder = 5
  return cabin
}

export default function Scene({
  pilot,
  report,
  quality,
  compact,
  economy,
  hidden,
  cinematic,
  setScale,
  home,
  section,
  preview,
  picker,
  guide,
}) {
  const { scene, camera, gl, size, viewport } = useThree()
  const assets = useLoader(DistrictLoader, assetsUrl)
  const world = useMemo(() => district(assets.scene), [assets])
  const cabin = useMemo(() => cockpit(assets.scene), [assets])
  const look = useMemo(() => createLook(world, cabin, compact ? 256 : 512), [world, cabin, compact])
  useEffect(() => () => look.dispose(), [look])
  const cull = useMemo(() => visibility(world.root, look.rig), [world, look])
  const adapt = useMemo(() => resolutionGovernor(), [])
  useEffect(() => {
    picker.current = displayPicker(world, camera, gl.domElement)
    return () => {
      picker.current = null
    }
  }, [camera, world, gl, picker])
  useEffect(() => {
    for (const board of world.root.children) {
      if (board.material?.name === 'Display')
        board.material.color.setScalar(board.userData.destination === preview ? 1.4 : 0.83)
    }
  }, [preview, world])
  const timer = useRef({ time: 0, frames: 0, since: 0, scale: 1 })
  const pipeline = useMemo(() => {
    if (!quality || !gl.extensions.has('EXT_color_buffer_float')) return null
    return createBloom()
  }, [gl, quality])

  useEffect(() => {
    if (pipeline) {
      pipeline.resize(
        Math.max(1, Math.floor(size.width * viewport.dpr)),
        Math.max(1, Math.floor(size.height * viewport.dpr)),
        economy,
      )
    }
    const scale = Math.tan((camera.fov * Math.PI) / 360)
    cabin.scale.set(scale * camera.aspect, scale, 1)
  }, [size, viewport.dpr, camera, cabin, pipeline, economy])
  useEffect(() => () => pipeline?.dispose(), [pipeline])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08)
    const p = pilot.current
    const clock = timer.current
    clock.time += dt
    // Only the live pilot moves. A guided shot holds its point of return.
    const view = guide(p, section, camera.aspect, dt, home)
    if (view === p) step(p, dt)
    camera.position.set(view.x, view.y, view.z)
    camera.rotation.set(view.pitch, view.yaw, view.bank, 'YXZ')

    cabin.visible = !hidden && section === -1
    cabin.position.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position)
    cabin.quaternion.copy(camera.quaternion)
    look.update(gl, scene, cinematic, clock.time, economy)
    world.update(clock.time, camera)
    cull(camera, economy)
    // A focused sign uses reading resolution. Don't train the flight
    // governor on that different workload while the pilot is paused.
    const scale = section === -1 ? adapt(delta) : clock.scale
    if (clock.scale !== scale) {
      clock.scale = scale
      setScale(scale)
    }
    gl.info.autoReset = false
    gl.info.reset()
    if (pipeline) pipeline.render(gl, scene, camera)
    else gl.render(scene, camera)
    clock.frames++
    clock.since += delta
    if (clock.since > 0.18) {
      report({
        fps: Math.round(clock.frames / clock.since),
        calls: gl.info.render.calls,
        scale: Math.round(scale * 100),
        triangles: gl.info.render.triangles,
        speed: Math.round(p.speed * 3.6),
        alt: Math.round(p.y),
        heading: ((Math.round((-p.yaw * 180) / Math.PI) % 360) + 360) % 360,
        pitch: T.MathUtils.radToDeg(p.pitch),
        bank: T.MathUtils.radToDeg(p.bank),
        climb: p.climb,
        contacts: world.contacts
          .filter((q) => Math.abs(p.y - q.y) < 42 && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 335 ** 2)
          .map((q) => [q.x, q.z]),
        reading: !home && section === -1 && picker.current?.reading(),
        mode: p.mode,
        warning: p.warning,
        x: p.x,
        z: p.z,
      })
      clock.since = clock.frames = 0
    }
  }, 1)
  return (
    <>
      <fogExp2 attach="fog" args={cinematic ? ['#384c78', 0.00198] : ['#524e89', 0.00186]} />
      <primitive object={look.rig} />
      <primitive object={world.root} />
      <primitive object={cabin} />
    </>
  )
}

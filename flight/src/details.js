import * as T from 'three'
import { buildings, signs, randomSource, landmarkStyles } from './world.js'

// Group the small fittings by material instead of drawing each one separately.
function fittings(group, material, transforms) {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), material, transforms.length)
  transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
  group.add(mesh)
}

export function infrastructure(group, shell, alloy, glass, skyline) {
  const frames = [],
    lips = [],
    safety = [],
    lamps = [],
    penthouses = []
  const rand = randomSource(94)
  const add = (list, x, y, z, w, h, d, yaw = 0) => {
    const m = new T.Matrix4().makeRotationY(yaw)
    m.scale(new T.Vector3(w, h, d)).setPosition(x, y, z)
    list.push(m)
  }
  for (const [x, y, z, angle, , width, height] of signs) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    add(frames, x - s * 1.14, y, z - c * 1.14, width + 1.1, height + 1.3, 1.33, angle)
    // Two service rails and equipment bays on the back of the displays.
    // Anchor the brackets in the existing chassis, behind the pick plane.
    const mount = (list, u, v, depth, w, h, d) =>
      add(list, x + c * u - s * depth, y + v, z - s * u - c * depth, w, h, d, angle)
    for (const side of [-1, 1]) {
      mount(lips, side * width * 0.33, 0, 1.98, 0.43, height * 0.96, 0.46)
      const u = side * width * 0.25
      const v = -height * 0.28
      mount(frames, u, v, 2.23, width * 0.23, 4.8, 1.11)
      for (let i = 0; i < 5; i++)
        mount(lips, u, v + i * 0.52, 2.82, width * 0.19, 0.21, 0.18)
      mount(safety, u, v - 1.18, 2.84, 0.25, 0.2, 0.16)
      mount(lips, side * (width * 0.5 + 0.45), 0, 0.81, 0.32, height + 0.63, 1.03)
      const edge = side * (width / 2 + 0.27)
      add(lips, x + c * edge, y, z - s * edge, 0.28, height + 1.7, 0.58, angle)
      add(lips, x, y + side * (height / 2 + 0.27), z, width + 0.65, 0.25, 0.34, angle)
      for (let j = -2; j <= 2; j++)
        add(frames, x + c * edge, y + j * height * 0.2, z - s * edge, 0.68, 0.86, 0.83, angle)
      // Cross-members support the electronic signs from the building behind them.
      for (const i of [-1, 1]) {
        const u = width * 0.23 * i
        const start = x + c * u - 1.4 * s
        const reach = Math.sign(x) * 106 - start
        add(
          frames,
          start + reach * 0.5,
          y + side * height * 0.32,
          z - s * u - 1.4 * c,
          Math.abs(reach),
          1.14,
          0.97,
        )
      }
    }
    for (let j = -3; j <= 3; j++)
      add(
        lamps,
        x + c * j * 1.35,
        y - height * 0.5 - 0.48,
        z - s * j * 1.35,
        0.84,
        0.12,
        0.56,
        angle,
      )
  }
  for (const { x, z, w, h, style } of buildings) {
    // Landmark meshes include their own parapets, equipment and masts.
    if (landmarkStyles.includes(style)) continue
    const roof = style === 'Relay' ? h * 1.04 : style === 'Halo' ? h * 1.07 : h * 1.03
    // Vent fields, antenna crossarms and obstruction lights on the penthouses.
    if (style === 'Fork') {
      for (const side of [-1, 1]) {
        const elevation = (side > 0 ? 1.04 : 0.955) * h
        for (let i = 0; i < 6; i++) {
          add(
            frames,
            x + side * 16 * w,
            elevation + 0.84,
            z + (i - 2.5) * 6 * w,
            15 * w,
            1.7,
            4.8 * w,
          )
          add(lips, x + side * 16 * w, elevation + 1.76, z + (i - 2.5) * 6 * w, 12 * w, 0.18, 3 * w)
        }
        add(safety, x + side * 16 * w, elevation + 2, z + 16 * w, 0.56, 0.68, 0.66)
      }
    }
    if (Math.abs(x) > 280) continue
    // Rooftop cooling banks on the central avenue. Scale their height
    // with the actual Blender crown so the vents sit on their housings.
    if (style === 'Relay' || style === 'Halo') {
      const top = ((style === 'Relay' ? 207.15 : 213.15) * h) / 200
      const spacing = (style === 'Relay' ? 36 : 26) * 0.145 * w
      for (const i of [-2, 0, 2]) {
        const u = x + spacing * i
        add(frames, u, top + 0.48, z, spacing * 0.77, 1.21, 5.7)
        for (const side of [-1, 1]) {
          add(lips, u, top + 1.09, z + side * 2.53, spacing * 0.81, 0.22, 0.52)
          add(lips, u + side * spacing * 0.34, top + 1.07, z, 0.22, 0.23, 4.81)
        }
      }
    }
    if (style === 'Relay') {
      for (const sign of [-1, 1]) {
        add(lips, x + sign * 10 * w, 1.124 * h, z, 6 * w, 0.37, 1)
        add(lamps, x + sign * 10 * w, 1.125 * h + 0.28, z, 4 * w, 0.12, 1.1)
      }
    }
    // Small, different clusters give the main towers distinct profiles.
    for (let i = 0; i < 4; i++) {
      const px = x + (style === 'Fork' ? 16 : 0) * w + (rand() - 0.5) * 13
      const pz = z + (rand() - 0.5) * 19
      const len = rand() * 13 + 2
      add(lips, px, roof + len * 0.5, pz, 0.41, len, 0.41)
      add(safety, px, roof + len, pz, 0.49, 0.55, 0.49)
    }
    // Vertical panel seams. Intake louvers are part of the Blender mesh.
    if (style === 'Fork')
      for (const side of [-1, 1]) {
        for (let i = -3; i <= 3; i++) {
          add(frames, x + w * 31.1 * side, h * 0.308, z + i * w * 6, 0.52, h * 0.614, 0.27)
          add(frames, x + i * w * 6, h * 0.308, z + w * 29.6 * side, 0.27, h * 0.614, 0.52)
        }
      }
  }
  // Setbacks and lighted crowns break the flat silhouette of distant blocks.
  for (const { x, z, h, w } of skyline) {
    if (h < 132) continue
    const apex = 9 + rand() * 30
    add(penthouses, x, h + apex / 2, z, w * 0.73, apex, w * 0.62)
    add(frames, x, h + apex, z, w * 0.74, 1.5, w * 0.63)
    add(lamps, x, h + apex - 0.97, z, w * 0.735, 0.58, w * 0.625)
    if (h > 226) {
      add(penthouses, x, h + apex + 7, z, w * 0.44, 14, w * 0.42)
      add(lips, x, h + apex + 23, z, 1.1, 24, 1.1)
      add(safety, x, h + apex + 35, z, 1.4, 1.9, 1.4)
    }
  }
  fittings(group, glass, penthouses)
  fittings(group, shell, frames)
  fittings(group, alloy, lips)
  const red = new T.MeshBasicMaterial({ color: new T.Color(12, 0.077, 0.049) })
  const white = new T.MeshBasicMaterial({ color: new T.Color(2, 4, 6) })
  fittings(group, red, safety)
  fittings(group, white, lamps)
  return () => {
    group.children
      .filter((m) => m.isInstancedMesh)
      .forEach((m) => {
        m.dispose()
        m.geometry.dispose()
      })
    red.dispose()
    white.dispose()
  }
}

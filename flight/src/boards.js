import { groups, rows, email, linkedIn } from '../../src/portfolio.js'
import { texture } from './materials.js'

// Both signs and the tower reflections sample the same design, in all views.
const W = 1024,
  H = 1536
const colors = ['#ff2478', '#03e4ff', '#9864ff']
const left = 65,
  lineWidth = W - 2 * left
const white = '#f5f8ff'

export const actions = [
  { id: 'board-email', label: 'Email', text: email, href: 'mailto:' + email, y: 847 },
  {
    id: 'board-linkedin',
    label: 'LinkedIn',
    text: new URL(linkedIn).pathname.replace(/\/$/, ''),
    href: linkedIn,
    y: 1110,
  },
]
export function contactAction(uv) {
  const x = uv.x * W,
    y = (1 - uv.y) * H
  if (x < left || x > W - left) return
  return actions.find((a) => y >= a.y && y < a.y + 228)
}

function motif(c, index, x, y, scale) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.lineWidth = 4
  for (let i = 0; i < 24; i++) {
    c.beginPath()
    c.strokeStyle = i % 4 ? '#ffffffce' : colors[index]
    if (index === 0) c.ellipse(0, 0, 172, 45 + i * 1.2, i * 0.105, 0, Math.PI * 2)
    if (index === 1) c.ellipse(0, i * 4 - 46, 180 - i * 3, 70 - i, -0.39, 0, Math.PI * 2)
    if (index === 2) {
      c.moveTo(-198 + i * 5, 145)
      c.lineTo(-12 + i * 4, -165)
      c.lineTo(198, 107 - i * 6)
    }
    c.stroke()
  }
  c.restore()
}

function paint(c, index, d) {
  const ink = colors[index]
  function rule(y, color = '#ffffff46') {
    c.fillStyle = color
    c.fillRect(left, y, lineWidth, 2)
  }
  function text(str, x, y, size, weight = 500, color = white, max = lineWidth, font = 'Arial') {
    c.fillStyle = color
    c.font = weight + ' ' + size + 'px ' + font
    c.fillText(str, x, y, max)
  }
  function label(str, y) {
    text(str.toUpperCase(), left, y, 36, 600, d.color, lineWidth, 'monospace')
  }
  function lines(str, y, size, weight, color, maxLines) {
    c.font = weight + ' ' + size + 'px Arial'
    const parts = ['']
    for (const word of str.split(' ')) {
      const test = (parts.at(-1) + ' ' + word).trim()
      if (parts.length < maxLines && c.measureText(test)?.width > lineWidth) parts.push(word)
      else parts[parts.length - 1] = test
    }
    for (const line of parts) {
      text(line, left, y, size, weight, color)
      y += size * 1.15
    }
    return y
  }

  const bg = c.createLinearGradient(0, 0, W * 0.32, H)
  bg.addColorStop(0, ink)
  bg.addColorStop(0.19, '#141b38')
  bg.addColorStop(0.79, '#080d22')
  bg.addColorStop(0.925, '#121832')
  bg.addColorStop(1, ink + 'b0')
  c.fillStyle = '#0b1026'
  c.fillRect(0, 0, W, H)
  c.fillStyle = bg
  c.fillRect(0, 0, W, H)
  const glow = c.createRadialGradient(W, 0, 0, W, 0, 780)
  glow.addColorStop(0, ink)
  glow.addColorStop(1, ink + '00')
  c.fillStyle = glow
  c.fillRect(0, 0, W, H)
  c.fillStyle = '#070d25a1'
  c.fillRect(0, 0, W, 120)
  text('J I N G Y U   L I', left, 77, 34, 600, white, 480, 'monospace')
  text(
    '0' + (index + 1) + '  /  ' + d.name.toUpperCase(),
    665,
    77,
    34,
    600,
    white,
    294,
    'monospace',
  )
  text(d.label, left, 281, index === 0 ? 120 : 132, 700, white, 675)
  if (index !== 2) motif(c, index, 849, 221, 0.53)
  rule(338, d.color)
  if (index === 0) {
    const tops = [410, 740, 1070]
    rows.forEach((r, i) => {
      const top = tops[i]
      label(r.year, top)
      const y = lines(r.where.split(' · ')[0], top + 76, i === 2 ? 54 : 61, 700, white, 2)
      const end = lines(r.role, y - 7, 41, 500, d.color, 2)
      lines(r.note, end + 7, 39, 400, '#e1e9ff', 2)
      if (i < 2) rule(top + 258)
    })
  } else if (index === 1) {
    let top = 415
    for (const group of groups) {
      label({ Infra: 'Infrastructure', Curious: 'Exploring' }[group.label] ?? group.label, top)
      let x = left,
        y = top + 26
      for (const item of group.items) {
        const str = item === 'Node' ? 'Node.js' : item
        c.font = '500 46px Arial'
        const width = Math.ceil(c.measureText(str)?.width ?? str.length * 24) + 58
        if (x + width > W - left) {
          x = left
          y += 98
        }
        c.fillStyle = '#92e8ff17'
        c.strokeStyle = '#8dd9ff60'
        c.lineWidth = 2
        c.beginPath()
        c.roundRect(x, y, width, 84, 18)
        c.fill()
        c.stroke()
        text(str, x + 29, y + 58, 46)
        x += width + 15
      }
      top = y + 166
    }
  } else {
    motif(c, 2, W / 2, 580, 1.18)
    for (const a of actions) {
      rule(a.y)
      label(a.label, a.y + 75)
      text(a.text, left, a.y + 161, 58, 500, white, 805)
      text('↗', 892, a.y + 159, 68, 500, d.color)
    }
    rule(1338)
  }
  c.fillStyle = '#ffffff14'
  for (let i = 0; i < 32; i++) c.fillRect(left + i * 29, 1470, 18, 15)
  c.fillStyle = d.color
  for (let i = index * 11; i < index * 11 + 10; i++) c.fillRect(left + i * 29, 1470, 18, 15)
  c.strokeStyle = d.color
  c.lineWidth = 7
  c.strokeRect(4, 4, W - 8, H - 8)
}

export function boardTexture(d, index) {
  const map = texture(W, H, (c) => paint(c, index, d))
  map.anisotropy = 8
  return map
}

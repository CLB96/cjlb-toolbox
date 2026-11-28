import { describe, expect, it } from 'vitest'
import type { ImagePoint } from '../types'
import { applyH, defaultCorners, estimateRatio, estimateRectangle, invertH, lengthDiffPercent, planRectify, ratioSpread, STABLE_LIMIT, solveHomography, warpRgba } from './perspective'

/** Proyecta un rectángulo de w×h mm (en z=0) con una cámara de foco f, inclinado: devuelve sus 4 esquinas en la foto. */
function shoot(w: number, h: number, tiltDeg: number, panDeg: number, photoW = 1000, photoH = 750, f = 900): ImagePoint[] {
  const a = (tiltDeg * Math.PI) / 180
  const b = (panDeg * Math.PI) / 180
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => {
    const y1 = y! * Math.cos(a)
    const z1 = y! * Math.sin(a)
    const x2 = x! * Math.cos(b) + z1 * Math.sin(b)
    const z2 = -x! * Math.sin(b) + z1 * Math.cos(b)
    const tz = 1.6 * Math.max(w, h) * (f / 900)
    return { x: photoW / 2 + (f * x2) / (z2 + tz), y: photoH / 2 + (f * y1) / (z2 + tz) }
  })
}

describe('corregir perspectiva', () => {
  describe('homografía', () => {
    const rect = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }]
    const quad = [{ x: 10, y: 5 }, { x: 90, y: 12 }, { x: 105, y: 70 }, { x: 2, y: 60 }]

    it('lleva cada esquina a su destino', () => {
      const h = solveHomography(quad, rect)!
      quad.forEach((p, i) => {
        const q = applyH(h, p.x, p.y)!
        expect(q.x).toBeCloseTo(rect[i]!.x, 6)
        expect(q.y).toBeCloseTo(rect[i]!.y, 6)
      })
    })

    it('la inversa deshace la ida', () => {
      const h = solveHomography(quad, rect)!
      const inv = invertH(h)!
      const p = applyH(h, 40, 30)!
      const back = applyH(inv, p.x, p.y)!
      expect(back.x).toBeCloseTo(40, 6)
      expect(back.y).toBeCloseTo(30, 6)
    })

    it('puntos en línea no tienen homografía', () => {
      expect(solveHomography([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }], rect)).toBeNull()
    })
  })

  describe('proporción estimada', () => {
    it.each([
      [297, 210, 40, 14],
      [1.5, 1, 35, -10],
      [200, 300, 30, 20],
      [800, 500, 25, 25],
    ])('un rectángulo %d × %d visto con %i° de inclinación y %i° de giro sale con su proporción', (w, h, tilt, pan) => {
      const q = shoot(w, h, tilt, pan)
      const e = estimateRectangle(q, 1000, 750)
      expect(e.ratio).toBeCloseTo(w / h, 1)
      expect(e.spread).toBeLessThanOrEqual(STABLE_LIMIT)
      expect(e.typicalFocal).toBe(false)
    })

    it('sin inclinación usa la proporción de los lados dibujados', () => {
      const q = [{ x: 100, y: 100 }, { x: 400, y: 100 }, { x: 400, y: 300 }, { x: 100, y: 300 }]
      expect(estimateRatio(q, 1000, 750)).toBeCloseTo(1.5, 5)
    })

    it('con un foco conocido la proporción sale exacta aunque el rectángulo esté alineado con la foto', () => {
      const q = shoot(297, 210, 35, 0)
      expect(estimateRatio(q, 1000, 750, 900)).toBeCloseTo(297 / 210, 2)
    })

    it('si solo se inclina (sin giro) la geometría no da la cámara: usa un foco típico y lo avisa', () => {
      const e = estimateRectangle(shoot(297, 210, 30, 0), 1000, 750)
      expect(e.typicalFocal).toBe(true)
      expect(Math.abs(e.ratio - 297 / 210) / (297 / 210)).toBeLessThan(0.08) // cerca, pero no exacta
    })

    it('el cambio por mover las esquinas mide qué tan de fiar es la estimación', () => {
      expect(ratioSpread(shoot(297, 210, 45, 15), 1000, 750)).toBeLessThan(STABLE_LIMIT)
      expect(ratioSpread(shoot(297, 210, 30, 0), 1000, 750)).toBeGreaterThan(STABLE_LIMIT) // sin foco propio es inestable
    })
  })

  describe('enderezar', () => {
    it('el rectángulo queda como rectángulo con su proporción', () => {
      const q = shoot(297, 210, 40, 14)
      const plan = planRectify(q, 297 / 210, 1000, 750)!
      const p = q.map((c) => applyH(plan.h, c.x, c.y)!)
      expect(p[1]!.x - p[0]!.x).toBeCloseTo(plan.rect.w, 3)
      expect(p[2]!.y - p[1]!.y).toBeCloseTo(plan.rect.h, 3)
      expect(p[0]!.x).toBeCloseTo(plan.rect.x, 3)
      expect(p[3]!.x).toBeCloseTo(plan.rect.x, 3)
      expect(plan.rect.w / plan.rect.h).toBeCloseTo(297 / 210, 6)
    })

    it('el resultado nunca pasa de 4096 px ni de unos 16 millones de píxeles', () => {
      const plan = planRectify(shoot(297, 210, 60, 20, 4000, 3000, 3500), 297 / 210, 4000, 3000)!
      expect(Math.max(plan.width, plan.height)).toBeLessThanOrEqual(4096)
      expect(plan.width * plan.height).toBeLessThanOrEqual(16_000_001)
    })

    it('esquinas degeneradas no dan plan', () => {
      expect(planRectify([{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }], 1.4, 100, 100)).toBeNull()
    })

    it('con el rectángulo igual a la foto, el resultado es la misma foto', () => {
      const w = 8
      const h = 6
      const src = new Uint8ClampedArray(w * h * 4)
      for (let i = 0; i < w * h; i++) {
        src[i * 4] = (i * 7) % 256
        src[i * 4 + 1] = (i * 13) % 256
        src[i * 4 + 2] = (i * 29) % 256
        src[i * 4 + 3] = 255
      }
      const plan = planRectify([{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }], w / h, w, h)!
      expect([plan.width, plan.height]).toEqual([w, h])
      const out = warpRgba(src, w, h, plan)!
      for (let i = 0; i < src.length; i++) expect(Math.abs(out[i]! - src[i]!)).toBeLessThanOrEqual(1)
    })

    it('lo que cae fuera de la foto queda en blanco', () => {
      const src = new Uint8ClampedArray(4 * 4 * 4).fill(0)
      for (let i = 3; i < src.length; i += 4) src[i] = 255
      const plan = planRectify([{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 3 }, { x: 1, y: 3 }], 1, 4, 4)!
      const out = warpRgba(src, 4, 4, plan)!
      expect(out.some((v, i) => i % 4 === 0 && v === 255)).toBe(false) // toda la foto es negra y entra entera
    })
  })

  describe('ida y vuelta con una imagen', () => {
    it('inclinar una imagen y enderezarla con sus 4 esquinas la devuelve casi igual', () => {
      // imagen A: franjas diagonales suaves de 160×120
      const aw = 160
      const ah = 120
      const A = new Uint8ClampedArray(aw * ah * 4)
      for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
        const v = 128 + 100 * Math.sin((x + y) / 14)
        const o = (y * aw + x) * 4
        A[o] = v
        A[o + 1] = 255 - v
        A[o + 2] = 90
        A[o + 3] = 255
      }
      // «foto» B: A vista en perspectiva dentro de 320×240 (A→B)
      const bw = 320
      const bh = 240
      const quad = [{ x: 60, y: 40 }, { x: 270, y: 70 }, { x: 250, y: 200 }, { x: 40, y: 190 }]
      const hAB = solveHomography([{ x: 0, y: 0 }, { x: aw, y: 0 }, { x: aw, y: ah }, { x: 0, y: ah }], quad)!
      const B = warpRgba(A, aw, ah, { h: hAB, width: bw, height: bh, rect: { x: 0, y: 0, w: bw, h: bh } })!
      // endereza B con las 4 esquinas y la proporción real de A
      const plan = planRectify(quad, aw / ah, bw, bh)!
      const C = warpRgba(B, bw, bh, plan)!
      // dentro del rectángulo de C debe parecerse a A (reducida o ampliada): se compara punto a punto
      const { x: rx, y: ry, w: rw, h: rh } = plan.rect
      let err = 0
      let n = 0
      for (let y = 6; y < rh - 6; y += 3) for (let x = 6; x < rw - 6; x += 3) {
        const c = ((Math.round(ry + y)) * plan.width + Math.round(rx + x)) * 4
        const a = (Math.min(ah - 1, Math.round((y / rh) * ah)) * aw + Math.min(aw - 1, Math.round((x / rw) * aw))) * 4
        err += Math.abs(C[c]! - A[a]!)
        n++
      }
      expect(err / n).toBeLessThan(14) // diferencia media por canal sobre 255 (suavizados del remuestreo)
    })
  })

  describe('utilidades', () => {
    it('las esquinas iniciales son un rectángulo centrado dentro de la foto', () => {
      const c = defaultCorners(1000, 500)
      expect(c).toEqual([{ x: 200, y: 100 }, { x: 800, y: 100 }, { x: 800, y: 400 }, { x: 200, y: 400 }])
    })

    it('la diferencia entre dos longitudes se da en % de la primera', () => {
      expect(lengthDiffPercent([{ x: 0, y: 0 }, { x: 100, y: 0 }], [{ x: 0, y: 0 }, { x: 0, y: 101 }])).toBeCloseTo(1, 6)
      expect(lengthDiffPercent([{ x: 3, y: 3 }, { x: 3, y: 3 }], [{ x: 0, y: 0 }, { x: 0, y: 10 }])).toBeNull()
    })
  })
})

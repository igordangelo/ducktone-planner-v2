import { describe, expect, it } from 'vitest'
import { aabb, cableLengthInches, jackPoint } from './geometry'

describe('geometry', () => {
  it('gira o retângulo e troca largura por altura', () => {
    const box = aabb({ x: 0, y: 0, width: 2, height: 4, rotation: 90 })
    expect(box.w).toBeCloseTo(4)
    expect(box.h).toBeCloseTo(2)
  })

  it('mede o cabo com folga a partir dos jacks', () => {
    const a = { x: 0, y: 0, width: 2, height: 4, rotation: 0 }
    const b = { x: 6, y: 0, width: 2, height: 4, rotation: 0 }
    const out = jackPoint(a, 'out')
    const inn = jackPoint(b, 'in')
    expect(out).toEqual({ x: 2, y: 2 })
    expect(inn).toEqual({ x: 6, y: 2 })
    expect(cableLengthInches(out, inn)).toBeCloseTo(4.6)
  })
})

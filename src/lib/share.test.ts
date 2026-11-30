import { describe, expect, it } from 'vitest'
import { decodeShare, encodeShare, snapshotFromHash } from './share'
import type { BoardSnapshot } from '../store/boardStore'

const snapshot: BoardSnapshot = {
  projectName: 'Board do João & Cia',
  showCables: true,
  signalOrder: ['pedal-1'],
  items: [
    {
      id: 'board-1',
      kind: 'board',
      image: 'pedaltrain-classic-2',
      brand: 'Pedaltrain',
      name: 'Classic 2',
      width: 24,
      height: 12.5,
      x: 2,
      y: 1.5,
      rotation: 0,
      z: 0,
    },
    {
      id: 'pedal-1',
      kind: 'pedal',
      image: 'boss-ds-1',
      brand: 'BOSS',
      name: 'DS-1',
      width: 2.875,
      height: 5.125,
      x: 4.25,
      y: 3,
      rotation: 90,
      z: 2,
      color: '#5F4229',
    },
  ],
}

describe('share link', () => {
  it('faz ida e volta do layout no hash', () => {
    const encoded = encodeShare(snapshot)
    expect(encoded.length).toBeGreaterThan(10)
    expect(encoded).not.toContain(' ')
    const decoded = decodeShare(encoded)
    expect(decoded).toEqual(snapshot)
    expect(snapshotFromHash(`#dt=${encoded}`)?.projectName).toBe('Board do João & Cia')
  })

  it('recusa um hash inválido', () => {
    expect(decodeShare('não-é-um-layout')).toBeNull()
    expect(snapshotFromHash('#outro')).toBeNull()
  })
})

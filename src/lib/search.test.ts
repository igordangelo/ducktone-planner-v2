import { describe, expect, it } from 'vitest'
import { filterCatalog } from './search'

const pedals = [
  { brand: 'BOSS', name: 'DS-1', image: 'boss-ds-1', width: 2.8, height: 4.7, types: ['Distortion'] },
  { brand: 'BOSS', name: 'TU-3', image: 'boss-tu-3', width: 2.8, height: 5.1, types: ['Tuner'] },
  { brand: 'Strymon', name: 'BigSky', image: 'strymon-bigsky', width: 4.5, height: 5, types: ['Reverb'] },
]

describe('filterCatalog', () => {
  it('busca por marca e modelo sem diferenciar maiúsculas', () => {
    expect(filterCatalog(pedals, 'boss ds', '', '').map((item) => item.name)).toEqual(['DS-1'])
    expect(filterCatalog(pedals, 'BIG', '', '').map((item) => item.name)).toEqual(['BigSky'])
  })

  it('filtra marca e tipo juntos', () => {
    expect(filterCatalog(pedals, '', 'boss', 'Tuner').map((item) => item.name)).toEqual(['TU-3'])
    expect(filterCatalog(pedals, 'xyz', '', '')).toHaveLength(0)
  })
})

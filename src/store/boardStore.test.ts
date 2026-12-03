import { beforeEach, describe, expect, it } from 'vitest'
import { useBoard } from './boardStore'

const pedal = {
  kind: 'pedal' as const,
  image: 'boss-ds-1',
  brand: 'BOSS',
  name: 'DS-1',
  width: 2.875,
  height: 5.125,
}

beforeEach(() => {
  useBoard.getState().hydrate({
    projectName: 'Pedalboard sem nome',
    items: [],
    signalOrder: [],
    showCables: false,
  })
})

describe('board store', () => {
  it('adiciona, move, gira e desfaz', () => {
    const id = useBoard.getState().addGear(pedal, { x: 4, y: 3 })
    expect(useBoard.getState().items[0]).toMatchObject({ id, x: 4, y: 3, rotation: 0 })
    expect(useBoard.getState().signalOrder).toEqual([id])

    useBoard.getState().moveItem(id, 7.25, 5)
    expect(useBoard.getState().items[0]).toMatchObject({ x: 7.25, y: 5 })
    useBoard.temporal.getState().undo()
    expect(useBoard.getState().items[0]).toMatchObject({ x: 4, y: 3 })

    useBoard.getState().rotateItem(id)
    expect(useBoard.getState().items[0].rotation).toBe(90)
    useBoard.temporal.getState().undo()
    expect(useBoard.getState().items[0].rotation).toBe(0)
    useBoard.temporal.getState().redo()
    expect(useBoard.getState().items[0].rotation).toBe(90)
  })

  it('duplica com deslocamento e tira o item da cadeia ao apagar', () => {
    const id = useBoard.getState().addGear(pedal, { x: 2, y: 2 })
    const copy = useBoard.getState().duplicateItem(id)
    expect(copy).toBeTruthy()
    expect(useBoard.getState().items).toHaveLength(2)
    expect(useBoard.getState().signalOrder).toEqual([id, copy])
    const duplicated = useBoard.getState().items.find((item) => item.id === copy)
    expect(duplicated?.x).toBeGreaterThan(2)

    useBoard.getState().deleteItem(id)
    expect(useBoard.getState().items.map((item) => item.id)).toEqual([copy])
    expect(useBoard.getState().signalOrder).toEqual([copy])
    useBoard.temporal.getState().undo()
    expect(useBoard.getState().signalOrder).toEqual([id, copy])
  })

  it('mantém o pedalboard fora da cadeia de sinal', () => {
    useBoard.getState().addGear(
      { ...pedal, kind: 'board', name: 'Classic 2', width: 24, height: 12.5, image: 'classic-2' },
      { x: 1, y: 1 },
    )
    const id = useBoard.getState().addGear(pedal, { x: 3, y: 3 })
    expect(useBoard.getState().items.some((item) => item.kind === 'board')).toBe(true)
    expect(useBoard.getState().signalOrder).toEqual([id])
  })

  it('seleciona vários, agrupa, espaça e trava', () => {
    const a = useBoard.getState().addGear(pedal, { x: 1, y: 1 })
    const b = useBoard.getState().addGear({ ...pedal, name: 'TU-3' }, { x: 6, y: 1 })
    const c = useBoard.getState().addGear({ ...pedal, name: 'DD-3' }, { x: 12, y: 1 })
    useBoard.getState().selectMany([a, b, c])
    expect(useBoard.getState().selectedIds).toEqual([a, b, c])
    useBoard.getState().toggleGroup()
    expect(useBoard.getState().items.every((item) => item.groupId)).toBe(true)
    useBoard.getState().select(a)
    expect(useBoard.getState().selectedIds).toHaveLength(3)
    useBoard.getState().distributeSelected()
    const xs = useBoard.getState().items.map((item) => item.x)
    expect(xs[1]).toBeGreaterThan(xs[0])
    useBoard.getState().toggleLock()
    useBoard.getState().nudgeSelected(1, 0)
    expect(useBoard.getState().items[0].x).toBe(xs[0])
  })

  it('não grava histórico ao selecionar', () => {
    const id = useBoard.getState().addGear(pedal, { x: 1, y: 1 })
    const past = useBoard.temporal.getState().pastStates.length
    useBoard.getState().select(id)
    useBoard.getState().select(null)
    expect(useBoard.temporal.getState().pastStates.length).toBe(past)
  })
})

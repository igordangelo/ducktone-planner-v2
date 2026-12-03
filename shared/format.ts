export type Unit = 'mm' | 'in'

export function formatDim(inches: number, unit: Unit): string {
  if (unit === 'mm') return `${Math.round(inches * 25.4)} mm`
  const rounded = Math.round(inches * 100) / 100
  return `${String(rounded).replace('.', ',')} pol`
}

export function formatSize(widthIn: number, heightIn: number, unit: Unit): string {
  if (unit === 'mm') {
    return `${Math.round(widthIn * 25.4)} x ${Math.round(heightIn * 25.4)} mm`
  }
  const w = String(Math.round(widthIn * 100) / 100).replace('.', ',')
  const h = String(Math.round(heightIn * 100) / 100).replace('.', ',')
  return `${w} x ${h} pol`
}

export function formatLength(inches: number, unit: Unit): string {
  if (unit === 'mm') {
    const cm = inches * 2.54
    return `${cm.toFixed(1).replace('.', ',')} cm`
  }
  return `${inches.toFixed(1).replace('.', ',')} pol`
}

export function formatBoth(widthIn: number, heightIn: number): string {
  const mm = `${Math.round(widthIn * 25.4)} x ${Math.round(heightIn * 25.4)} mm`
  const w = String(Math.round(widthIn * 100) / 100).replace('.', ',')
  const h = String(Math.round(heightIn * 100) / 100).replace('.', ',')
  return `${mm} (${w} x ${h} pol)`
}

export function toInches(value: number, unit: Unit): number {
  return unit === 'mm' ? value / 25.4 : value
}

export function snapValue(inches: number, unit: Unit, enabled: boolean): number {
  if (!enabled) return Math.round(inches * 1000) / 1000
  if (unit === 'mm') {
    const mm = Math.round((inches * 25.4) / 5) * 5
    return mm / 25.4
  }
  return Math.round(inches / 0.25) * 0.25
}

export type CatalogPedal = {
  brand: string
  name: string
  width: number
  height: number
  image: string
  added?: string
  type?: string
  types?: string[]
  voltage?: string
  ma?: number
}

export type CatalogBoard = {
  brand: string
  name: string
  width: number
  height: number
  image: string
  added?: string
}

export type AssetEntry = { thumb: string; img: string }

export type CatalogAssets = {
  pedals: Record<string, AssetEntry>
  pedalboards: Record<string, AssetEntry>
}

export type Catalog = {
  generatedAt?: string
  source?: string
  pedalTypes: string[]
  pedals: CatalogPedal[]
  pedalboards: CatalogBoard[]
  assets: CatalogAssets
}

export function pedalTypesOf(pedal: CatalogPedal): string[] {
  const list: string[] = []
  if (pedal.type) list.push(pedal.type)
  if (pedal.types) list.push(...pedal.types)
  return [...new Set(list)]
}

export function imageBase(): string {
  const raw = import.meta.env.VITE_IMAGE_BASE_URL
  if (raw && raw.trim()) return raw.trim().replace(/\/$/, '')
  return '/catalog'
}

export function artworkUrl(
  assets: CatalogAssets | null | undefined,
  kind: 'pedal' | 'board',
  image: string,
  variant: 'thumb' | 'img',
): string | null {
  if (!assets || !image) return null
  const group = kind === 'board' ? assets.pedalboards : assets.pedals
  const entry = group[image]
  if (!entry?.[variant]) return null
  return `${imageBase()}/${entry[variant]}`
}

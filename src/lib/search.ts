export type Searchable = {
  brand: string
  name: string
  image: string
  width: number
  height: number
  types?: string[]
}

export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

export function filterCatalog<T extends Searchable>(
  items: T[],
  query: string,
  brand: string,
  type: string,
): T[] {
  const q = normalize(query)
  const tokens = q.split(/\s+/).filter(Boolean)
  const brandN = normalize(brand)
  const typeN = normalize(type)
  const filtered = items.filter((item) => {
    if (brandN && !normalize(item.brand).includes(brandN)) return false
    if (typeN) {
      const types = (item.types ?? []).map((entry) => normalize(entry))
      if (!types.includes(typeN)) return false
    }
    if (!tokens.length) return true
    const hay = normalize([item.brand, item.name, item.image, ...(item.types ?? [])].join(' '))
    return tokens.every((token) => hay.includes(token))
  })
  if (!q) return filtered
  return filtered
    .map((item, index) => ({ item, index, score: scoreOf(item, q, tokens) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((row) => row.item)
}

function scoreOf(item: Searchable, query: string, tokens: string[]): number {
  const name = normalize(item.name)
  const brand = normalize(item.brand)
  let score = 0
  if (name === query) score += 12
  else if (name.startsWith(query)) score += 8
  else if (name.includes(query)) score += 4
  if (tokens[0] && brand.startsWith(tokens[0])) score += 3
  return score
}

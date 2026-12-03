import { writeFile } from 'node:fs/promises'

const source = process.env.CATALOG_URL || 'https://pedalplayground.com/catalog/catalog.json'
const response = await fetch(source)
if (!response.ok) {
  console.error(`Falha ao baixar o catálogo: ${response.status}`)
  process.exit(1)
}
const data = await response.json()
const slim = {
  generatedAt: data.generatedAt,
  source,
  pedalTypes: data.pedalTypes,
  pedals: data.pedals,
  pedalboards: data.pedalboards,
  assets: data.assets,
}
await writeFile(new URL('../public/data/catalog.json', import.meta.url), JSON.stringify(slim))
console.log(
  `Catálogo salvo: ${slim.pedals.length} pedais, ${slim.pedalboards.length} pedalboards, gerado em ${slim.generatedAt || 'data desconhecida'}.`,
)

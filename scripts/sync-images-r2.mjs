import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { readFile } from 'node:fs/promises'

const args = process.argv.slice(2)
const dry = args.includes('--dry-run')
const force = args.includes('--force')
const limitArg = args.find((arg) => arg.startsWith('--limit='))
const limit = limitArg ? Number(limitArg.split('=')[1]) : Infinity
const dirArg = args.find((arg) => arg.startsWith('--download-dir='))
const downloadDir = dirArg ? dirArg.split('=')[1] : ''
const source = (process.env.IMAGE_SOURCE || 'https://pedalplayground.com/catalog').replace(/\/$/, '')

const catalog = JSON.parse(await readFile(new URL('../public/data/catalog.json', import.meta.url), 'utf8'))
const paths = []
for (const group of [catalog.assets?.pedals, catalog.assets?.pedalboards]) {
  if (!group) continue
  for (const entry of Object.values(group)) {
    if (entry.thumb) paths.push(entry.thumb)
    if (entry.img) paths.push(entry.img)
  }
}
const unique = [...new Set(paths)].slice(0, Number.isFinite(limit) ? limit : undefined)
console.log(`${unique.length} arquivos no plano (de ${paths.length} referências). Origem: ${source}`)
if (dry) {
  console.log(unique.slice(0, 8).join('\n'))
  console.log('Dry-run: nada foi baixado nem enviado.')
  process.exit(0)
}

const account = process.env.R2_ACCOUNT_ID
const bucket = process.env.R2_BUCKET
const accessKeyId = process.env.R2_ACCESS_KEY_ID
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
const prefix = (process.env.R2_PREFIX || '').replace(/^\/|\/$/g, '')
const upload = Boolean(account && bucket && accessKeyId && secretAccessKey)

if (!upload && !downloadDir) {
  console.error('Defina R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID e R2_SECRET_ACCESS_KEY, ou use --download-dir=image-bank.')
  process.exit(1)
}

const client = upload
  ? new S3Client({
      region: 'auto',
      endpoint: `https://${account}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    })
  : null

let done = 0
let skipped = 0
let failed = 0
const queue = unique.slice()

async function worker() {
  while (queue.length) {
    const path = queue.shift()
    if (!path) return
    try {
      const key = prefix ? `${prefix}/${path}` : path
      const response = await fetch(`${source}/${path}`)
      if (!response.ok) throw new Error(String(response.status))
      const bytes = Buffer.from(await response.arrayBuffer())
      if (downloadDir) {
        const file = join(downloadDir, path)
        await mkdir(dirname(file), { recursive: true })
        await writeFile(file, bytes)
      }
      if (client && bucket) {
        if (!force) {
          try {
            const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
            if (head.ContentLength === bytes.length) {
              skipped += 1
              continue
            }
          } catch {
            // objeto ainda não existe
          }
        }
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: bytes,
            ContentType: 'image/webp',
            CacheControl: 'public, max-age=31536000, immutable',
          }),
        )
      }
      done += 1
      if ((done + skipped + failed) % 200 === 0) console.log(`andamento: ${done} enviados, ${skipped} iguais, ${failed} falhas`)
    } catch (error) {
      failed += 1
      console.error(`falha ${path}: ${error instanceof Error ? error.message : 'erro'}`)
    }
  }
}

await Promise.all(Array.from({ length: 6 }, () => worker()))
console.log(`Pronto. Enviados ou salvos: ${done}. Já existiam: ${skipped}. Falhas: ${failed}.`)
console.log('Aponte VITE_IMAGE_BASE_URL para a raiz pública do bucket (os arquivos ficam em thumb/ e img/).')
console.log('No R2, libere CORS de GET para a origem do site, senão o PNG do orçamento sai sem as fotos.')
if (failed) process.exit(1)

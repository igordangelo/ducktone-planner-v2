import { useEffect, useState } from 'react'
import type { Catalog } from './catalog'

let cached: Catalog | null = null
let pending: Promise<Catalog> | null = null

function loadCatalog(): Promise<Catalog> {
  if (cached) return Promise.resolve(cached)
  if (!pending) {
    pending = fetch('/data/catalog.json')
      .then((response) => {
        if (!response.ok) throw new Error(`catalogo ${response.status}`)
        return response.json() as Promise<Catalog>
      })
      .then((data) => {
        cached = data
        return data
      })
      .catch((error: unknown) => {
        pending = null
        throw error
      })
  }
  return pending
}

export function useCatalog(): { catalog: Catalog | null; error: boolean } {
  const [catalog, setCatalog] = useState<Catalog | null>(cached)
  const [error, setError] = useState(false)

  useEffect(() => {
    let live = true
    loadCatalog()
      .then((data) => {
        if (live) setCatalog(data)
      })
      .catch(() => {
        if (live) setError(true)
      })
    return () => {
      live = false
    }
  }, [])

  return { catalog, error }
}

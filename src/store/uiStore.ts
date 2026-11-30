import { create } from 'zustand'
import type { Unit } from '../../shared/format'

type UiState = {
  unit: Unit
  snap: boolean
  catalogOpen: boolean
  signalOpen: boolean
  quoteOpen: boolean
  toast: string | null
  setUnit: (unit: Unit) => void
  setSnap: (snap: boolean) => void
  setCatalogOpen: (open: boolean) => void
  setSignalOpen: (open: boolean) => void
  setQuoteOpen: (open: boolean) => void
  showToast: (toast: string) => void
  clearToast: () => void
}

const desktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches

export const useUi = create<UiState>((set) => ({
  unit: 'mm',
  snap: true,
  catalogOpen: desktop || typeof window === 'undefined',
  signalOpen: false,
  quoteOpen: false,
  toast: null,
  setUnit: (unit) => set({ unit }),
  setSnap: (snap) => set({ snap }),
  setCatalogOpen: (catalogOpen) => set({ catalogOpen }),
  setSignalOpen: (signalOpen) => set({ signalOpen }),
  setQuoteOpen: (quoteOpen) => set({ quoteOpen }),
  showToast: (toast) => set({ toast }),
  clearToast: () => set({ toast: null }),
}))

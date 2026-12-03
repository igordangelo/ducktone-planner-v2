export type ViewBridge = {
  zoomBy: (factor: number) => void
  fit: () => void
  viewportCenterInches: () => { x: number; y: number }
}

let bridge: ViewBridge | null = null

export function setViewBridge(next: ViewBridge | null): void {
  bridge = next
}

export function getViewBridge(): ViewBridge | null {
  return bridge
}

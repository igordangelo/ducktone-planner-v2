/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_IMAGE_BASE_URL?: string
  readonly VITE_WHATSAPP_E164?: string
  readonly VITE_MAILTO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { quoteDevPlugin } from './server/quotePlugin'

export default defineConfig({
  plugins: [react(), quoteDevPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/catalog': {
        target: 'https://pedalplayground.com',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    proxy: {
      '/catalog': {
        target: 'https://pedalplayground.com',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'shared/**/*.test.ts'],
  },
})

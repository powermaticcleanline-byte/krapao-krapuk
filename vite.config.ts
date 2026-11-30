import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const sha = (process.env.GITHUB_SHA ?? 'local').slice(0, 7)
const stamp = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')

export default defineConfig({
  base: '/krapao-krapuk/',
  define: { __BUILD__: JSON.stringify(`${stamp} (${sha})`) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'seamus/*.webp'],
      manifest: {
        name: 'กระเป๋ากระปุก',
        short_name: 'กระเป๋ากระปุก',
        description: 'แอปจัดการหนี้และเงินเก็บสำหรับเราสองคน',
        lang: 'th',
        theme_color: '#FFFCF6',
        background_color: '#FFFCF6',
        display: 'standalone',
        start_url: '/krapao-krapuk/',
        scope: '/krapao-krapuk/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
})

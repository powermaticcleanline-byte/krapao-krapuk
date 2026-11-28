import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/krapao-krapuk/',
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

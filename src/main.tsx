import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { registerSW } from 'virtual:pwa-register'

// เช็กเวอร์ชันใหม่ทุกครั้งที่กลับมาเปิดแอป และทุก 30 นาที เจอแล้วโหลดใหม่ให้เอง
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => { if (navigator.onLine) reg.update().catch(() => {}) }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    setInterval(check, 30 * 60 * 1000)
  }
})

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

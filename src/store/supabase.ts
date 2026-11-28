import { createClient } from '@supabase/supabase-js'

// ตั้งค่าในไฟล์ .env.local (ดู SETUP.md) ถ้ายังไม่ได้ตั้ง แอปจะทำงานแบบเก็บข้อมูลในเครื่อง
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const cloudEnabled = Boolean(url && key)
export const supabase = cloudEnabled ? createClient(url!, key!, { auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true } }) : null

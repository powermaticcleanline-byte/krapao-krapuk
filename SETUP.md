# ขึ้นเว็บและตั้งค่า

## 1. ขึ้นเว็บด้วย GitHub Pages (ใช้อยู่ตอนนี้)

ทุกครั้งที่ push ขึ้น branch `main` GitHub จะเทสต์ สร้าง และขึ้นเว็บที่ https://powermaticcleanline-byte.github.io/krapao-krapuk/ ให้เอง

ตั้งครั้งแรก: repo > Settings > Pages > Source เลือก **GitHub Actions**

## ทางเลือก: ขึ้นเว็บด้วย Vercel

1. สร้าง repo บน GitHub แล้ว push โค้ดนี้ขึ้นไป
2. เข้า vercel.com ล็อกอินด้วย GitHub กด Add New > Project เลือก repo นี้
3. Framework เลือก Vite (Vercel เดาให้เอง) กด Deploy
4. ได้ลิงก์แล้ว เปิดในมือถือ กดแชร์ > เพิ่มลงหน้าจอโฮม

## 2. ตั้งฐานข้อมูล Supabase (สำหรับใช้สองเครื่อง)

1. สมัคร supabase.com สร้าง Project ใหม่ เลือก Region เป็น Southeast Asia (Singapore)
2. เข้า SQL Editor วางเนื้อหาไฟล์ `supabase/schema.sql` ทั้งหมด แล้วกด Run
3. เข้า Project Settings > API คัดลอก Project URL กับ anon public key
4. ใน GitHub repo เข้า Settings > Secrets and variables > Actions > New repository secret ใส่ 2 ค่านี้ (ถ้าใช้ Vercel ใส่ที่ Environment Variables ของ Vercel แทน)
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public key
5. push โค้ดใหม่ หรือกด Run workflow ในแท็บ Actions เพื่อขึ้นเว็บใหม่

ข้อควรรู้ของแพ็กเกจฟรี: โปรเจกต์จะหยุดชั่วคราวถ้าไม่มีคนใช้ 1 สัปดาห์ (ข้อมูลไม่หาย กดเปิดใหม่ได้) และไม่มีสำรองข้อมูลอัตโนมัติ ให้กดส่งออกข้อมูลจากหน้าบ้านเราเป็นประจำ

ขั้นต่อไปของการพัฒนา: ต่อหน้าจอเข้ากับ Supabase (ล็อกอิน สร้างกระเป๋า เชิญด้วยรหัส ซิงก์ทันที) และเข้ารหัสข้อมูลลับบนเครื่องก่อนส่ง

-- รายจ่ายที่ไม่หักงบกินอยู่ของรอบ: prev = จ่ายจากเงินเหลือเดือนก่อน, lump = ก้อนที่กันไว้แล้ว
alter table public.transactions add column if not exists pot text null check (pot in ('prev','lump'));

-- กระเป๋ากระปุก: ให้สิทธิ์ผู้ใช้ที่ล็อกอินแล้วใช้ตาราง (โปรเจกต์ Supabase ใหม่ไม่ให้สิทธิ์อัตโนมัติ)
-- และปิดไม่ให้คนที่ไม่ได้ล็อกอินเรียกใช้ฟังก์ชัน รันซ้ำได้ ไม่มีผลกับข้อมูล
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;

alter function is_member(uuid) set search_path = public;
alter function create_household(text, text, text) set search_path = public;
alter function join_household(text, text, text) set search_path = public;
revoke execute on function is_member(uuid), create_household(text, text, text), join_household(text, text, text) from public, anon;
grant execute on function is_member(uuid), create_household(text, text, text), join_household(text, text, text) to authenticated;

-- กระเป๋ากระปุก: บิลประจำ (ค่าสมาชิก สตรีมมิ่ง เน็ต) และหนี้แบบยึดตามบิล
-- วางทั้งไฟล์ใน Supabase > SQL Editor แล้วกด Run รันซ้ำได้ ไม่ลบข้อมูลเดิม

alter table debts add column if not exists bill_month text;

create table if not exists bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  owner_id uuid references auth.users,              -- null = บิลของเราสองคน
  kind text not null default 'sub' check (kind in ('sub','fixed')),
  name text not null,
  amount numeric(12,2) not null default 0,
  cycle text not null default 'month' check (cycle in ('month','year')),
  due_day int not null check (due_day between 1 and 31),
  due_month int check (due_month between 1 and 12),
  mode text not null default 'solo' check (mode in ('solo','collect','payFriend')),
  friends jsonb not null default '[]',               -- [{id, name, share}]
  pay_to text,
  my_share numeric(12,2),
  collected jsonb not null default '{}',             -- {"YYYY-MM": [friend id]}
  created_at timestamptz not null default now()
);

alter table bills enable row level security;
drop policy if exists bill_rw on bills;
create policy bill_rw on bills for all using (is_member(household_id)) with check (is_member(household_id));
grant select, insert, update, delete on bills to authenticated;
revoke all on bills from anon;

do $$ begin
  alter publication supabase_realtime add table bills;
exception when duplicate_object then null; end $$;

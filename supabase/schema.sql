-- กระเป๋ากระปุก: โครงสร้างฐานข้อมูล Supabase (Postgres)
-- รันทั้งไฟล์ใน Supabase > SQL Editor ครั้งเดียว
-- เงินเก็บเป็นบาท (numeric 12,2) ทุกแถวผูกกับ household (กระเป๋า)

create extension if not exists pgcrypto;

create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'กระเป๋ากระปุก',
  rules jsonb not null default '{"prepayPct":70,"method":"avalanche","split":"ratio","emergencyBoost":true}',
  bonus_mix int[] not null default '{50,30,20}',
  created_at timestamptz not null default now()
);

create table members (
  household_id uuid references households on delete cascade,
  user_id uuid references auth.users on delete cascade,
  display_name text not null,
  initial text not null,
  base_salary numeric(12,2) not null default 0,
  privacy jsonb not null default '{"debts":"total","salary":"show"}',
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table invites (
  code text primary key,
  household_id uuid references households on delete cascade,
  created_by uuid references auth.users,
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users
);

create table debts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  owner_id uuid references auth.users,           -- null = หนี้ร่วม
  kind text not null check (kind in ('card','revolving','installment','hirePurchase')),
  visibility text not null default 'all' check (visibility in ('all','total','hidden')),
  -- ข้อมูลเปิด ใช้คำนวณแผนได้ทั้งคู่
  balance numeric(12,2) not null,
  original numeric(12,2) not null,
  min_due numeric(12,2),
  due_day int not null check (due_day between 1 and 31),
  -- รายละเอียดเปิด (เมื่อ visibility = 'all')
  name text, rate_pct numeric(6,3), min_pct numeric(5,2), installment numeric(12,2), terms_left int, credit_limit numeric(12,2),
  -- รายละเอียดที่เข้ารหัสบนเครื่องเจ้าของ (เมื่อ visibility <> 'all')
  enc_detail text,
  closed_at date,
  created_at timestamptz not null default now()
);

create table debt_snapshots (
  id bigserial primary key,
  debt_id uuid references debts on delete cascade,
  household_id uuid not null references households on delete cascade,
  taken_on date not null default current_date,
  before numeric(12,2), after numeric(12,2)
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  name text not null, kind text not null check (kind in ('expense','income','system')),
  color text not null, budget numeric(12,2) not null default 0, hidden boolean not null default false
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  owner_id uuid not null references auth.users,
  secret boolean not null default false,          -- กระปุกลับ: อีกคนอ่านแถวนี้ไม่ได้เลย
  emergency boolean not null default false,
  who text not null default 'both',
  name text, target numeric(12,2), saved numeric(12,2) not null default 0, monthly numeric(12,2) not null default 0,
  enc_detail text                                  -- ชื่อและยอดของกระปุกลับ เข้ารหัสบนเครื่อง
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  user_id uuid not null references auth.users,
  happened_on date not null default current_date,
  kind text not null check (kind in ('income','expense')),
  category text not null,
  amount numeric(12,2) not null check (amount > 0),
  note text,
  source text not null default 'manual' check (source in ('manual','debt','goal','bonus','recurring')),
  ref_id uuid,
  private boolean not null default false,          -- รายจ่ายส่วนตัว: อีกคนอ่านไม่ได้
  enc_detail text,
  created_at timestamptz not null default now()
);
create index on transactions (household_id, happened_on desc);

create table daily_checks (
  household_id uuid references households on delete cascade,
  user_id uuid references auth.users,
  day date not null,
  primary key (household_id, user_id, day)
);

create table activity (
  id bigserial primary key,
  household_id uuid not null references households on delete cascade,
  user_id uuid references auth.users,
  action text not null, payload jsonb, at timestamptz not null default now()
);

-- ===== สิทธิ์ระดับแถว: เห็นได้เฉพาะคนในกระเป๋าเดียวกัน และข้อมูลลับเห็นได้เฉพาะเจ้าของ =====
create or replace function is_member(h uuid) returns boolean language sql security definer stable as $$
  select exists (select 1 from members m where m.household_id = h and m.user_id = auth.uid())
$$;

alter table households enable row level security;
alter table members enable row level security;
alter table invites enable row level security;
alter table debts enable row level security;
alter table debt_snapshots enable row level security;
alter table categories enable row level security;
alter table goals enable row level security;
alter table transactions enable row level security;
alter table daily_checks enable row level security;
alter table activity enable row level security;

create policy hh on households for all using (is_member(id)) with check (is_member(id));
create policy mem_read on members for select using (is_member(household_id));
create policy mem_self on members for update using (user_id = auth.uid());
create policy inv on invites for all using (is_member(household_id)) with check (is_member(household_id));
create policy debt_rw on debts for all
  using (is_member(household_id) and (visibility <> 'hidden' or owner_id = auth.uid()))
  with check (is_member(household_id) and (owner_id is null or owner_id = auth.uid() or visibility = 'all'));
create policy snap on debt_snapshots for all using (is_member(household_id)) with check (is_member(household_id));
create policy cat on categories for all using (is_member(household_id)) with check (is_member(household_id));
create policy goal_rw on goals for all
  using (is_member(household_id) and (not secret or owner_id = auth.uid()))
  with check (is_member(household_id) and (not secret or owner_id = auth.uid()));
create policy tx_rw on transactions for all
  using (is_member(household_id) and (not private or user_id = auth.uid()))
  with check (is_member(household_id) and user_id = auth.uid());
create policy day_rw on daily_checks for all using (is_member(household_id)) with check (user_id = auth.uid());
create policy act on activity for all using (is_member(household_id)) with check (is_member(household_id));

-- สร้างกระเป๋าใหม่พร้อมสมาชิกคนแรก
create or replace function create_household(p_name text, p_display text, p_initial text) returns uuid language plpgsql security definer as $$
declare h uuid;
begin
  insert into households (name) values (p_name) returning id into h;
  insert into members (household_id, user_id, display_name, initial) values (h, auth.uid(), p_display, p_initial);
  return h;
end $$;

-- เข้าร่วมด้วยรหัสเชิญ (ใช้ได้ครั้งเดียว ไม่เกิน 2 คนต่อกระเป๋า)
create or replace function join_household(p_code text, p_display text, p_initial text) returns uuid language plpgsql security definer as $$
declare h uuid;
begin
  select household_id into h from invites where code = p_code and used_by is null and expires_at > now();
  if h is null then raise exception 'รหัสเชิญไม่ถูกต้องหรือหมดอายุ'; end if;
  if (select count(*) from members where household_id = h) >= 2 then raise exception 'กระเป๋านี้มีสมาชิกครบ 2 คนแล้ว'; end if;
  insert into members (household_id, user_id, display_name, initial) values (h, auth.uid(), p_display, p_initial);
  update invites set used_by = auth.uid() where code = p_code;
  return h;
end $$;

-- เปิดการซิงก์ทันทีให้ตารางที่สองคนต้องเห็นตรงกัน
alter publication supabase_realtime add table debts, goals, transactions, daily_checks, members;

-- ===== สิทธิ์การใช้ตาราง (เหมือน fix-01-permissions.sql) =====
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;

alter function is_member(uuid) set search_path = public;
alter function create_household(text, text, text) set search_path = public;
alter function join_household(text, text, text) set search_path = public;
revoke execute on function is_member(uuid), create_household(text, text, text), join_household(text, text, text) from public, anon;
grant execute on function is_member(uuid), create_household(text, text, text), join_household(text, text, text) to authenticated;

-- ===== บิลประจำ (เหมือน fix-02-bills.sql) =====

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

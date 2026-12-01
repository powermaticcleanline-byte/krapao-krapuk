-- บิลแบบ "กันไว้ใช้" เช่น น้ำมัน: กันเงินไว้ทั้งเดือน แล้วทยอยจดรายจ่ายตามใช้จริง
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid='public.bills'::regclass and contype='c' and pg_get_constraintdef(oid) like '%kind%';
  if c is not null then execute format('alter table bills drop constraint %I', c); end if;
end $$;
alter table bills add constraint bills_kind_check check (kind in ('sub','fixed','envelope'));

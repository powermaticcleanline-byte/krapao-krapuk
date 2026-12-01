// ซิงก์ AppState กับ Supabase
// แนวคิด: ตรรกะเดิมในแอปทำงานกับ AppState เหมือนเดิมทุกอย่าง
// แล้วชั้นนี้เทียบสถานะก่อน-หลัง ส่งเฉพาะแถวที่เปลี่ยนขึ้นฐานข้อมูล และโหลดใหม่เมื่ออีกเครื่องแก้
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Bill, Category, Debt, Goal, Owner, Who } from '../logic/money'
import type { AppState, Snapshot, Tx } from './store'

export interface CloudCtx { householdId: string; myId: string; partnerId: string | null }

const db = () => {
  if (!supabase) throw new Error('ยังไม่ได้ตั้งค่า Supabase')
  return supabase
}
// created_at เป็นเวลา UTC แปลงเป็นวันที่ตามเครื่อง
const localDay = (v: string | null | undefined) => { if (!v) return undefined; const d = new Date(v); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const num = (v: unknown) => (v == null ? 0 : Number(v))
const opt = (v: unknown) => (v == null ? undefined : Number(v))

// ===== แปลง me / partner / both <-> user id =====
const toUid = (c: CloudCtx, w: Owner): string | null => (w === 'both' ? null : w === 'me' ? c.myId : c.partnerId)
const toWho = (c: CloudCtx, id: string | null): Owner => (id == null ? 'both' : id === c.myId ? 'me' : 'partner')

// ===== แถวในฐานข้อมูล <-> ออบเจกต์ในแอป =====
const debtRow = (c: CloudCtx, d: Debt) => ({
  id: d.id, household_id: c.householdId, owner_id: toUid(c, d.owner), kind: d.kind, visibility: d.visibility,
  balance: d.balance, original: d.original, due_day: d.dueDay, name: d.name, rate_pct: d.ratePct,
  min_pct: d.minPct ?? null, installment: d.installment ?? null, terms_left: d.termsLeft ?? null,
  credit_limit: d.limit ?? null, closed_at: d.closedAt ?? null, min_due: d.billMin ?? null,
  ...(billsReady ? { bill_month: d.billMonth ?? null } : {})
})
const debtFrom = (c: CloudCtx, r: any): Debt => ({
  id: r.id, name: r.name ?? 'หนี้', kind: r.kind, owner: toWho(c, r.owner_id), original: num(r.original), balance: num(r.balance),
  ratePct: num(r.rate_pct), minPct: opt(r.min_pct), installment: opt(r.installment), termsLeft: opt(r.terms_left),
  limit: opt(r.credit_limit), dueDay: r.due_day, visibility: r.visibility, closedAt: r.closed_at ?? undefined,
  billMin: opt(r.min_due), billMonth: r.bill_month ?? undefined, since: localDay(r.created_at)
})

// ตารางบิลประจำมาทีหลัง ถ้ายังไม่ได้รัน fix-02-bills.sql แอปยังใช้ได้ แค่ยังไม่มีบิลประจำ
export let billsReady = true
export let billsError = ''
const billRow = (c: CloudCtx, b: Bill) => ({
  id: b.id, household_id: c.householdId, owner_id: toUid(c, b.owner), kind: b.kind, name: b.name, amount: b.amount, cycle: b.cycle,
  due_day: b.dueDay, due_month: b.dueMonth ?? null, mode: b.mode, friends: b.friends, pay_to: b.payTo ?? null, my_share: b.myShare ?? null, collected: b.collected
})
const billFrom = (c: CloudCtx, r: any): Bill => ({
  id: r.id, name: r.name, kind: r.kind, amount: num(r.amount), cycle: r.cycle, dueDay: r.due_day, dueMonth: r.due_month ?? undefined,
  owner: toWho(c, r.owner_id), mode: r.mode, friends: r.friends ?? [], payTo: r.pay_to ?? undefined, myShare: opt(r.my_share), collected: r.collected ?? {}, since: localDay(r.created_at)
})

const goalRow = (c: CloudCtx, g: Goal) => ({
  id: g.id, household_id: c.householdId, owner_id: toUid(c, g.owner) ?? c.myId, secret: !!g.secret, emergency: !!g.emergency,
  who: g.who === 'both' ? 'both' : toUid(c, g.who), name: g.name, target: g.target, saved: g.saved, monthly: g.monthly
})
const goalFrom = (c: CloudCtx, r: any): Goal => ({
  id: r.id, name: r.name ?? 'กระปุก', target: num(r.target), saved: num(r.saved), monthly: num(r.monthly),
  who: r.who === 'both' ? 'both' : (toWho(c, r.who) as Who), emergency: r.emergency || undefined, secret: r.secret || undefined,
  owner: toWho(c, r.owner_id) as Who
})

const txRow = (c: CloudCtx, t: Tx) => ({
  id: t.id, household_id: c.householdId, user_id: toUid(c, t.who), happened_on: t.date, kind: t.kind, category: t.cat,
  amount: t.amount, note: t.note, source: t.source, ref_id: t.refId ?? null, private: !!t.private, pot: t.pot ?? null
})
const txFrom = (c: CloudCtx, r: any): Tx => ({
  id: r.id, date: r.happened_on, kind: r.kind, cat: r.category, amount: num(r.amount), who: toWho(c, r.user_id) as Who,
  note: r.note ?? '', source: r.source, refId: r.ref_id ?? undefined, private: r.private || undefined, pot: r.pot ?? undefined
})

const catRow = (c: CloudCtx, x: Category) => ({ id: x.id, household_id: c.householdId, name: x.name, kind: x.kind, color: x.color, budget: x.budget })

// ===== โหลดทั้งกระเป๋า =====
export async function loadHousehold(c: CloudCtx, base: AppState): Promise<{ state: AppState; ctx: CloudCtx }> {
  const s = db()
  const h = c.householdId
  const [hh, mem, debts, goals, txs, cats, days, snaps, inv] = await Promise.all([
    s.from('households').select('*').eq('id', h).single(),
    s.from('members').select('*').eq('household_id', h),
    s.from('debts').select('*').eq('household_id', h).order('created_at'),
    s.from('goals').select('*').eq('household_id', h),
    s.from('transactions').select('*').eq('household_id', h).order('happened_on', { ascending: false }).order('created_at', { ascending: false }),
    s.from('categories').select('*').eq('household_id', h),
    s.from('daily_checks').select('*').eq('household_id', h),
    s.from('debt_snapshots').select('*').eq('household_id', h).order('id'),
    s.from('invites').select('code').eq('household_id', h).is('used_by', null).gt('expires_at', new Date().toISOString()).limit(1)
  ])
  for (const r of [hh, mem, debts, goals, txs, cats, days, snaps, inv]) if (r.error) throw r.error
  const bills = await s.from('bills').select('*').eq('household_id', h).order('created_at')
  billsReady = !bills.error
  billsError = bills.error ? `${bills.error.code ?? ''} ${bills.error.message}` : ''

  const meRow = mem.data!.find((m: any) => m.user_id === c.myId)
  const pRow = mem.data!.find((m: any) => m.user_id !== c.myId)
  const ctx: CloudCtx = { ...c, partnerId: pRow?.user_id ?? null }

  const dayMap: AppState['days'] = {}
  for (const d of days.data!) {
    const w = toWho(ctx, d.user_id) as Who
    dayMap[d.day] = { ...dayMap[d.day], [w]: true }
  }

  const state: AppState = {
    ...base,
    me: { name: meRow?.display_name ?? 'ฉัน', initial: meRow?.initial ?? 'ฉ' },
    partner: { name: pRow?.display_name ?? 'แฟน', initial: pRow?.initial ?? 'ฟ', joined: !!pRow },
    actingAs: 'me',
    incomes: { me: num(meRow?.base_salary), partner: num(pRow?.base_salary) },
    privacy: meRow?.privacy ?? base.privacy,
    rules: { ...base.rules, ...hh.data!.rules },
    bonusMix: (hh.data!.bonus_mix ?? base.bonusMix) as [number, number, number],
    debts: debts.data!.map((r) => debtFrom(ctx, r)),
    bills: (bills.data ?? []).map((r) => billFrom(ctx, r)),
    goals: goals.data!.map((r) => goalFrom(ctx, r)),
    txs: txs.data!.map((r) => txFrom(ctx, r)),
    categories: cats.data!.length ? cats.data!.map((r: any) => ({ id: r.id, name: r.name, kind: r.kind, color: r.color, budget: num(r.budget) })) : base.categories,
    days: dayMap,
    snapshots: snaps.data!.map((r: any): Snapshot => ({ debtId: r.debt_id, date: r.taken_on, before: num(r.before), after: num(r.after) })),
    inviteCode: inv.data![0]?.code ?? ''
  }
  return { state, ctx }
}

// ===== ส่งเฉพาะส่วนที่เปลี่ยน =====
function diff<T extends { id: string }>(a: T[], b: T[]) {
  const before = new Map(a.map((x) => [x.id, x]))
  const after = new Set(b.map((x) => x.id))
  const changed = b.filter((x) => { const o = before.get(x.id); return !o || JSON.stringify(o) !== JSON.stringify(x) })
  const removed = a.filter((x) => !after.has(x.id)).map((x) => x.id)
  return { changed, removed }
}

const check = (r: { error: unknown }) => { if (r.error) throw r.error }

export async function pushChanges(c: CloudCtx, a: AppState, b: AppState) {
  const s = db()
  const h = c.householdId

  if (JSON.stringify(a.rules) !== JSON.stringify(b.rules) || a.bonusMix.join() !== b.bonusMix.join()) {
    check(await s.from('households').update({ rules: b.rules, bonus_mix: b.bonusMix }).eq('id', h))
  }
  // แก้ได้เฉพาะข้อมูลของตัวเอง เงินเดือนแฟน แฟนแก้จากเครื่องตัวเอง
  if (a.incomes.me !== b.incomes.me || JSON.stringify(a.privacy) !== JSON.stringify(b.privacy) || a.me.name !== b.me.name || a.me.initial !== b.me.initial) {
    check(await s.from('members').update({ base_salary: b.incomes.me, privacy: b.privacy, display_name: b.me.name, initial: b.me.initial }).eq('household_id', h).eq('user_id', c.myId))
  }

  const cats = diff(a.categories, b.categories)
  if (cats.changed.length) check(await s.from('categories').upsert(cats.changed.map((x) => catRow(c, x))))

  const debts = diff(a.debts, b.debts)
  if (debts.changed.length) check(await s.from('debts').upsert(debts.changed.map((x) => debtRow(c, x))))
  const bills = diff(a.bills, b.bills)
  if (billsReady && bills.changed.length) check(await s.from('bills').upsert(bills.changed.map((x) => billRow(c, x))))
  const goals = diff(a.goals, b.goals)
  if (goals.changed.length) check(await s.from('goals').upsert(goals.changed.map((x) => goalRow(c, x))))

  const newSnaps = b.snapshots.slice(a.snapshots.length)
  if (newSnaps.length) check(await s.from('debt_snapshots').insert(newSnaps.map((x) => ({ debt_id: x.debtId, household_id: h, taken_on: x.date, before: x.before, after: x.after }))))

  const txs = diff(a.txs, b.txs)
  if (txs.removed.length) check(await s.from('transactions').delete().in('id', txs.removed))
  if (txs.changed.length) check(await s.from('transactions').upsert(txs.changed.map((x) => txRow(c, x))))

  // วันที่จด เพิ่มได้อย่างเดียว ส่งเฉพาะของตัวเอง
  const newDays = Object.keys(b.days).filter((k) => b.days[k]?.me && !a.days[k]?.me)
  if (newDays.length) check(await s.from('daily_checks').upsert(newDays.map((day) => ({ household_id: h, user_id: c.myId, day }))))

  if (debts.removed.length) check(await s.from('debts').delete().in('id', debts.removed))
  if (goals.removed.length) check(await s.from('goals').delete().in('id', goals.removed))
  if (billsReady && bills.removed.length) check(await s.from('bills').delete().in('id', bills.removed))
}

// ===== ฟังการเปลี่ยนแปลงจากอีกเครื่อง =====
export function subscribe(c: CloudCtx, onChange: () => void): () => void {
  const s = db()
  let ch: RealtimeChannel = s.channel('hh-' + c.householdId)
  for (const table of ['debts', 'bills', 'goals', 'transactions', 'daily_checks', 'members']) {
    ch = ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `household_id=eq.${c.householdId}` }, onChange)
  }
  ch.subscribe()
  return () => { s.removeChannel(ch) }
}

// ===== กระเป๋าและรหัสเชิญ =====
export async function myHousehold(userId: string): Promise<string | null> {
  const r = await db().from('members').select('household_id').eq('user_id', userId).order('joined_at').limit(1)
  if (r.error) throw r.error
  return r.data[0]?.household_id ?? null
}

export async function createHousehold(display: string, initial: string, cats: Category[]): Promise<string> {
  const s = db()
  const r = await s.rpc('create_household', { p_name: 'กระเป๋ากระปุก', p_display: display, p_initial: initial })
  if (r.error) throw r.error
  const h = r.data as string
  const { data: u } = await s.auth.getUser()
  check(await s.from('categories').insert(cats.map((x) => ({ household_id: h, name: x.name, kind: x.kind, color: x.color, budget: x.budget }))))
  check(await s.from('goals').insert({ household_id: h, owner_id: u.user!.id, emergency: true, who: 'both', name: 'เงินฉุกเฉิน', target: 0, saved: 0, monthly: 0 }))
  return h
}

export async function joinHousehold(code: string, display: string, initial: string): Promise<string> {
  const r = await db().rpc('join_household', { p_code: code.trim().toUpperCase(), p_display: display, p_initial: initial })
  if (r.error) throw r.error
  return r.data as string
}

export async function newInvite(c: CloudCtx): Promise<string> {
  const code = 'KRP-' + Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  check(await db().from('invites').insert({ code, household_id: c.householdId, created_by: c.myId }))
  return code
}

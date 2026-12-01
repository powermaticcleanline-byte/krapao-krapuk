import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { computePlan, prepayOrder, splitBonus, billPay, addMonths, type Bill, type Category, type Debt, type Goal, type Incomes, type MonthPlan, type Rules, type Visibility, type Who } from '../logic/money'
import { todayISO } from '../logic/dates'
import { supabase } from './supabase'
import { loadHousehold, newInvite, pushChanges, subscribe, type CloudCtx } from './cloud'

export type TxKind = 'income' | 'expense'
export type TxSource = 'manual' | 'debt' | 'goal' | 'bonus' | 'recurring'

export interface Tx {
  id: string
  date: string
  kind: TxKind
  cat: string
  amount: number
  who: Who
  note: string
  source: TxSource
  refId?: string
  private?: boolean
  /** prev = จ่ายจากเงินเหลือเดือนก่อน, lump = ก้อนที่กันไว้แล้ว ทั้งสองแบบไม่หักงบกินอยู่ของรอบ */
  pot?: 'prev' | 'lump'
}

export interface Snapshot { debtId: string; date: string; before: number; after: number }

export interface AppState {
  version: 1
  me: { name: string; initial: string }
  partner: { name: string; initial: string; joined: boolean }
  actingAs: Who
  incomes: Incomes
  debts: Debt[]
  bills: Bill[]
  goals: Goal[]
  categories: Category[]
  txs: Tx[]
  rules: Rules
  bonusMix: [number, number, number]
  days: Record<string, { me?: boolean; partner?: boolean }>
  freezes: string[]
  snapshots: Snapshot[]
  reminders: { due: boolean; payday: boolean; recap: boolean; lock: boolean; hideHome: boolean }
  privacy: { debts: Visibility; salary: 'show' | 'range' | 'hidden' }
  inviteCode: string
}

const KEY = 'krapao:v1'
const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10))

export const EXPENSE_CATS: Category[] = [
  { id: 'food', name: 'กับข้าว', kind: 'expense', color: 'var(--c-butter)', budget: 9000 },
  { id: 'util', name: 'น้ำไฟเน็ต', kind: 'expense', color: 'var(--c-sky)', budget: 3200 },
  { id: 'fuel', name: 'น้ำมัน', kind: 'expense', color: 'var(--c-sand)', budget: 0 },
  { id: 'travel', name: 'เดินทาง', kind: 'expense', color: 'var(--c-mint)', budget: 4000 },
  { id: 'house', name: 'ของใช้บ้าน', kind: 'expense', color: 'var(--c-lilac)', budget: 2500 },
  { id: 'misc', name: 'จิปาถะ', kind: 'expense', color: 'var(--c-rose)', budget: 3000 },
  { id: 'debt', name: 'จ่ายหนี้', kind: 'system', color: 'var(--c-sand)', budget: 0 },
  { id: 'jar', name: 'หยอดกระปุก', kind: 'system', color: 'var(--pig)', budget: 0 },
  { id: 'salary', name: 'เงินเดือน', kind: 'income', color: 'var(--c-mint)', budget: 0 },
  { id: 'bonus', name: 'เงินพิเศษ', kind: 'income', color: 'var(--c-butter)', budget: 0 },
  { id: 'ot', name: 'OT', kind: 'income', color: 'var(--c-lilac)', budget: 0 },
  { id: 'side', name: 'รายได้เสริม', kind: 'income', color: 'var(--c-sky)', budget: 0 },
  { id: 'other', name: 'อื่นๆ', kind: 'income', color: 'var(--c-sand)', budget: 0 }
]

function sample(): AppState {
  const t = new Date()
  const d = (back: number) => { const x = new Date(t); x.setDate(x.getDate() - back); return x.toISOString().slice(0, 10) }
  const days: AppState['days'] = {}
  for (let i = 1; i <= 12; i++) days[d(i)] = { me: true, partner: true }
  days[d(0)] = { me: true }
  return {
    version: 1,
    me: { name: 'ฉัน', initial: 'ฉ' },
    partner: { name: 'แฟน', initial: 'ฟ', joined: false },
    actingAs: 'me',
    incomes: { me: 35000, partner: 28000 },
    debts: [
      { id: 'card', name: 'บัตรเครดิต', kind: 'card', owner: 'me', original: 32000, balance: 32000, ratePct: 16, minPct: 10, limit: 80000, dueDay: 5, visibility: 'all' },
      { id: 'pers', name: 'สินเชื่อส่วนบุคคล', kind: 'installment', owner: 'me', original: 90000, balance: 58500, ratePct: 20.16, installment: 4200, termsLeft: 16, dueDay: 15, visibility: 'all' },
      { id: 'car', name: 'ผ่อนรถ', kind: 'hirePurchase', owner: 'partner', original: 411500, balance: 214000, ratePct: 2.79, installment: 7450, termsLeft: 29, dueDay: 10, visibility: 'all' },
      { id: 'home', name: 'ผ่อนบ้าน', kind: 'installment', owner: 'both', original: 1256000, balance: 980000, ratePct: 3.9, installment: 8900, dueDay: 1, visibility: 'all' }
    ],
    bills: [
      { id: 'net', name: 'เน็ตบ้าน NT', kind: 'fixed', amount: 599, cycle: 'month', dueDay: 20, owner: 'both', mode: 'solo', friends: [], collected: {} },
      { id: 'nf', name: 'Netflix', kind: 'sub', amount: 419, cycle: 'month', dueDay: 8, owner: 'me', mode: 'collect', friends: [{ id: 'f1', name: 'เก่ง', share: 104 }, { id: 'f2', name: 'มิว', share: 104 }, { id: 'f3', name: 'บีม', share: 104 }], collected: {} },
      { id: 'yt', name: 'YouTube Premium', kind: 'sub', amount: 299, cycle: 'month', dueDay: 12, owner: 'partner', mode: 'payFriend', friends: [], payTo: 'พี่ต้น', myShare: 60, collected: {} }
    ],
    goals: [
      { id: 'em', name: 'เงินฉุกเฉิน', target: 65100, saved: 8000, monthly: 3000, who: 'both', emergency: true, owner: 'me' },
      { id: 'trip', name: 'ทริปของเรา', target: 40000, saved: 6500, monthly: 2000, who: 'both', owner: 'me' },
      { id: 'gift', name: 'ของขวัญครบรอบ', target: 5000, saved: 1200, monthly: 500, who: 'me', secret: true, owner: 'me' }
    ],
    categories: EXPENSE_CATS.map((c) => ({ ...c })),
    txs: [
      { id: uid(), date: d(0), kind: 'expense', cat: 'กับข้าว', amount: 420, who: 'me', note: 'กับข้าวตลาดเช้า', source: 'manual' },
      { id: uid(), date: d(1), kind: 'expense', cat: 'จิปาถะ', amount: 180, who: 'partner', note: 'ชานมไข่มุก', source: 'manual' },
      { id: uid(), date: d(2), kind: 'expense', cat: 'เดินทาง', amount: 1200, who: 'partner', note: 'เติมน้ำมัน', source: 'manual' },
      { id: uid(), date: d(4), kind: 'expense', cat: 'น้ำไฟเน็ต', amount: 899, who: 'me', note: 'ค่าเน็ตบ้าน', source: 'manual' },
      { id: uid(), date: d(4), kind: 'expense', cat: 'ของใช้บ้าน', amount: 650, who: 'me', note: 'ผงซักฟอก ทิชชู่', source: 'manual' },
      { id: uid(), date: d(6), kind: 'income', cat: 'รายได้เสริม', amount: 1200, who: 'partner', note: 'ขายเสื้อมือสอง', source: 'manual' }
    ],
    rules: { prepayPct: 70, method: 'avalanche', split: 'ratio', customTransfer: { me: 30000, partner: 25000 }, emergencyBoost: true },
    bonusMix: [50, 30, 20],
    days,
    freezes: [],
    snapshots: [],
    reminders: { due: true, payday: true, recap: false, lock: true, hideHome: false },
    privacy: { debts: 'total', salary: 'show' },
    inviteCode: 'KRP-' + Math.floor(1000 + Math.random() * 9000)
  }
}

export function empty(): AppState {
  const s = sample()
  return { ...s, debts: [], bills: [], goals: [{ id: 'em', name: 'เงินฉุกเฉิน', target: 0, saved: 0, monthly: 0, who: 'both', emergency: true, owner: 'me' }], txs: [], days: {}, incomes: { me: 0, partner: 0 } }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) { const s = JSON.parse(raw); if (s.version === 1) return { ...s, bills: s.bills ?? [] } }
  } catch { /* storage blocked: start fresh */ }
  return sample()
}

// หนี้ส่วนตัวของฉันใช้การตั้งค่า "แฟนเห็นอะไร" เสมอ หนี้ร่วมเห็นทั้งคู่
function withVisibility(st: AppState): AppState {
  let changed = false
  const debts = st.debts.map((d) => {
    const v = d.owner === 'me' ? st.privacy.debts : d.owner === 'both' ? 'all' : d.visibility
    if (v === d.visibility) return d
    changed = true
    return { ...d, visibility: v }
  })
  return changed ? { ...st, debts } : st
}

export interface Toast { id: number; text: string; undo?: () => void }

function useAppStore(cloud?: CloudCtx) {
  const [s, setS] = useState<AppState>(() => (cloud ? { ...empty(), goals: [], inviteCode: '' } : load()))
  const [ready, setReady] = useState(!cloud)
  const [toast, setToast] = useState<Toast | null>(null)
  const lastDeleted = useRef<Tx | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => { if (!cloud) try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ } }, [s, cloud])

  // ===== ซิงก์กับ Supabase =====
  const ctx = useRef<CloudCtx | undefined>(cloud)
  const synced = useRef<AppState | null>(null)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const busy = useRef(0)

  const reload = useCallback(async function reloadAll(): Promise<void> {
    if (!ctx.current) return
    if (busy.current > 0) { window.setTimeout(() => void reloadAll(), 600); return }
    try {
      const { state, ctx: next } = await loadHousehold(ctx.current, empty())
      ctx.current = next
      setS((prev) => { const st = { ...state, reminders: prev.reminders, freezes: prev.freezes, inviteCode: state.inviteCode || prev.inviteCode }; synced.current = st; return withVisibility(st) })
      setReady(true)
    } catch (e) {
      console.error(e)
      setToast({ id: Date.now(), text: 'โหลดข้อมูลจากออนไลน์ไม่สำเร็จ ลองเปิดแอปใหม่อีกครั้ง' })
    }
  }, [])

  useEffect(() => {
    if (!cloud) return
    void reload()
    let t: number | undefined
    const off = subscribe(cloud, () => { window.clearTimeout(t); t = window.setTimeout(() => void reload(), 400) })
    const onFocus = () => { if (document.visibilityState === 'visible') void reload() }
    document.addEventListener('visibilitychange', onFocus)
    return () => { off(); window.clearTimeout(t); document.removeEventListener('visibilitychange', onFocus) }
  }, [cloud, reload])

  useEffect(() => {
    const c = ctx.current
    const prev = synced.current
    if (!c || !ready || !prev || prev === s) return
    synced.current = s
    busy.current++
    queue.current = queue.current
      .then(() => pushChanges(c, prev, s))
      .catch((e) => {
        console.error(e)
        setToast({ id: Date.now(), text: 'บันทึกขึ้นออนไลน์ไม่สำเร็จ กำลังโหลดข้อมูลล่าสุด' })
        busy.current = 0
        void reload()
      })
      .finally(() => { busy.current = Math.max(0, busy.current - 1) })
  }, [s, ready, reload])

  // รหัสเชิญจริง สร้างเมื่อแฟนยังไม่เข้าร่วม
  useEffect(() => {
    const c = ctx.current
    if (!c || !ready || s.partner.joined || s.inviteCode) return
    newInvite(c).then((code) => setS((st) => { const next = { ...st, inviteCode: code }; if (synced.current) synced.current = { ...synced.current, inviteCode: code }; return next })).catch(console.error)
  }, [ready, s.partner.joined, s.inviteCode])

  const say = useCallback((text: string, undo?: () => void) => {
    window.clearTimeout(timer.current)
    setToast({ id: Date.now(), text, undo })
    timer.current = window.setTimeout(() => setToast(null), undo ? 5000 : 2400)
  }, [])

  const plan: MonthPlan = useMemo(() => computePlan(s), [s])

  const update = useCallback((fn: (draft: AppState) => AppState) => setS((prev) => withVisibility(fn(prev))), [])

  const markDay = (st: AppState, who: Who): AppState => {
    const k = todayISO()
    return { ...st, days: { ...st.days, [k]: { ...st.days[k], [who]: true } } }
  }

  const actions = useMemo(() => {
    // โหมดออนไลน์ บันทึกได้ในชื่อตัวเองเท่านั้น
    const withTx = (st: AppState, raw: Omit<Tx, 'id'>): AppState => {
      const tx = cloud ? { ...raw, who: 'me' as Who } : raw
      return markDay({ ...st, txs: [{ ...tx, id: uid() }, ...st.txs] }, tx.who)
    }

    const reverse = (st: AppState, tx: Tx, sign: 1 | -1): AppState => {
      if (tx.source === 'debt' && tx.refId) {
        return { ...st, debts: st.debts.map((d) => d.id === tx.refId ? reopen({ ...d, balance: Math.max(0, d.balance + sign * tx.amount) }) : d) }
      }
      if (tx.source === 'goal' && tx.refId) {
        return { ...st, goals: st.goals.map((g) => g.id === tx.refId ? { ...g, saved: Math.max(0, g.saved - sign * tx.amount) } : g) }
      }
      return st
    }

    return {
      addTx: (tx: Omit<Tx, 'id' | 'who' | 'date' | 'source'> & { who?: Who }) => {
        update((st) => withTx(st, { ...tx, who: tx.who ?? st.actingAs, date: todayISO(), source: 'manual' }))
        say(`บันทึก${tx.kind === 'income' ? 'รายรับ' : 'รายจ่าย'} ฿${tx.amount.toLocaleString('en-US')} แล้ว`)
      },
      setTxPot: (id: string, pot?: Tx['pot']) => update((st) => ({ ...st, txs: st.txs.map((t) => (t.id === id ? { ...t, pot } : t)) })),
      editTxAmount: (id: string, amount: number) => update((st) => {
        const tx = st.txs.find((t) => t.id === id)
        if (!tx) return st
        // คืนผลของยอดเดิม แล้วใส่ผลของยอดใหม่ เพื่อให้หนี้และกระปุกตรงกับรายการเสมอ
        let next = reverse(st, tx, 1)
        next = reverse(next, { ...tx, amount }, -1)
        return { ...next, txs: next.txs.map((t) => (t.id === id ? { ...t, amount } : t)) }
      }),
      deleteTx: (id: string) => {
        update((st) => {
          const tx = st.txs.find((t) => t.id === id)
          if (!tx) return st
          lastDeleted.current = tx
          return { ...reverse(st, tx, 1), txs: st.txs.filter((t) => t.id !== id) }
        })
        say('ลบรายการแล้ว', () => {
          const tx = lastDeleted.current
          if (!tx) return
          update((st) => ({ ...reverse(st, tx, -1), txs: [tx, ...st.txs].sort((a, b) => b.date.localeCompare(a.date)) }))
          lastDeleted.current = null
          setToast(null)
        })
      },
      payDebt: (id: string, amount: number) => update((st) => {
        const d = st.debts.find((x) => x.id === id)
        if (!d || amount <= 0) return st
        const pay = Math.min(amount, d.balance)
        const debts = st.debts.map((x) => x.id === id ? close({ ...x, balance: x.balance - pay, termsLeft: x.termsLeft ? Math.max(0, x.termsLeft - 1) : x.termsLeft }) : x)
        return withTx({ ...st, debts }, { kind: 'expense', cat: 'จ่ายหนี้', amount: pay, who: st.actingAs, note: d.name, source: 'debt', refId: id, date: todayISO() })
      }),
      setDebtBalance: (id: string, balance: number) => update((st) => {
        const d = st.debts.find((x) => x.id === id)
        if (!d) return st
        return { ...st, snapshots: [...st.snapshots, { debtId: id, date: todayISO(), before: d.balance, after: balance }], debts: st.debts.map((x) => x.id === id ? close(reopen({ ...x, balance })) : x) }
      }),
      addDebt: (d: Omit<Debt, 'id'>) => { update((st) => ({ ...st, debts: [...st.debts, { ...d, id: uid(), since: todayISO() }] })); say(`เพิ่ม${d.name}แล้ว`) },
      deleteDebt: (id: string) => {
        const d = s.debts.find((x) => x.id === id)
        update((st) => ({ ...st, debts: st.debts.filter((x) => x.id !== id), snapshots: st.snapshots.filter((x) => x.debtId !== id) }))
        if (d) say(`ลบ${d.name}แล้ว`)
      },
      addBill: (b: Omit<Bill, 'id'>) => { update((st) => ({ ...st, bills: [...st.bills, { ...b, id: uid(), since: todayISO() }] })); say(`เพิ่ม${b.name}แล้ว`) },
      updateBill: (id: string, patch: Partial<Bill>) => update((st) => ({ ...st, bills: st.bills.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      deleteBill: (id: string) => {
        const b = s.bills.find((x) => x.id === id)
        update((st) => ({ ...st, bills: st.bills.filter((x) => x.id !== id) }))
        if (b) say(`ลบ${b.name}แล้ว`)
      },
      payBill: (id: string) => update((st) => {
        const b = st.bills.find((x) => x.id === id)
        if (!b || billPay(b) <= 0) return st
        const note = b.mode === 'payFriend' ? `${b.name} โอนให้${b.payTo ?? 'เพื่อน'}` : b.name
        return withTx(st, { kind: 'expense', cat: b.kind === 'sub' ? 'ค่าสมาชิก' : 'บิลประจำ', amount: billPay(b), who: st.actingAs, note, source: 'recurring', refId: id, date: todayISO() })
      }),
      // เพื่อนคืนเงินค่าสมาชิก: ติ๊กแล้วจดเป็นรายรับ เอาติ๊กออกก็ลบรายรับนั้น
      collectBill: (id: string, friendId: string, on: boolean) => update((st) => {
        const b = st.bills.find((x) => x.id === id)
        const f = b?.friends.find((x) => x.id === friendId)
        if (!b || !f) return st
        const m = todayISO().slice(0, 7)
        const got = b.collected[m] ?? []
        const collected = { ...b.collected, [m]: on ? [...new Set([...got, friendId])] : got.filter((x) => x !== friendId) }
        const next = { ...st, bills: st.bills.map((x) => (x.id === id ? { ...x, collected } : x)) }
        const note = `${b.name} ส่วนของ${f.name}`
        if (on) return f.share > 0 ? withTx(next, { kind: 'income', cat: 'อื่นๆ', amount: f.share, who: st.actingAs, note, source: 'recurring', refId: id, date: todayISO() }) : next
        const tx = next.txs.find((t) => t.source === 'recurring' && t.refId === id && t.kind === 'income' && t.note === note && t.date.startsWith(m))
        return tx ? { ...next, txs: next.txs.filter((t) => t.id !== tx.id) } : next
      }),
      // เพื่อนจ่ายล่วงหน้าหลายเดือน: ต่อจากเดือนที่จ่ายถึงล่าสุด แล้วจดเป็นรายรับก้อนเดียว
      prepayFriend: (id: string, friendId: string, months: number, amount: number) => update((st) => {
        const b = st.bills.find((x) => x.id === id)
        const f = b?.friends.find((x) => x.id === friendId)
        if (!b || !f || months < 1) return st
        const now = todayISO().slice(0, 7)
        const step = b.cycle === 'year' ? 12 : 1
        const from = f.paidUntil && f.paidUntil >= now ? addMonths(f.paidUntil, step) : now
        const paidUntil = addMonths(from, months * step - 1)
        const next = { ...st, bills: st.bills.map((x) => (x.id === id ? { ...x, friends: x.friends.map((y) => (y.id === friendId ? { ...y, paidUntil } : y)) } : x)) }
        return amount > 0 ? withTx(next, { kind: 'income', cat: 'อื่นๆ', amount, who: st.actingAs, note: `${b.name} ${f.name}จ่ายล่วงหน้า ${months} ${b.cycle === 'year' ? 'ปี' : 'เดือน'}`, source: 'recurring', refId: id, date: todayISO() }) : next
      }),
      clearPrepay: (id: string, friendId: string) => update((st) => ({ ...st, bills: st.bills.map((x) => (x.id === id ? { ...x, friends: x.friends.map((y) => (y.id === friendId ? { ...y, paidUntil: undefined } : y)) } : x)) })),
      updateDebt: (id: string, patch: Partial<Debt>) => update((st) => ({ ...st, debts: st.debts.map((d) => (d.id === id ? { ...d, ...patch } : d)) })),
      deposit: (goalId: string, amount: number, note?: string) => update((st) => {
        const g = st.goals.find((x) => x.id === goalId)
        if (!g || amount <= 0) return st
        const goals = st.goals.map((x) => (x.id === goalId ? { ...x, saved: x.saved + amount } : x))
        return withTx({ ...st, goals }, { kind: 'expense', cat: 'หยอดกระปุก', amount, who: st.actingAs, note: note ?? g.name, source: 'goal', refId: goalId, private: !!g.secret, date: todayISO() })
      }),
      addGoal: (g: Omit<Goal, 'id'>) => update((st) => ({ ...st, goals: [...st.goals, { ...g, id: uid() }] })),
      updateGoal: (id: string, patch: Partial<Goal>) => update((st) => ({ ...st, goals: st.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
      setIncome: (who: Who, n: number) => update((st) => ({ ...st, incomes: { ...st.incomes, [who]: n } })),
      setBudget: (catId: string, n: number) => update((st) => ({ ...st, categories: st.categories.map((c) => (c.id === catId ? { ...c, budget: n } : c)) })),
      setRules: (patch: Partial<Rules>) => update((st) => ({ ...st, rules: { ...st.rules, ...patch } })),
      setBonusMix: (mix: [number, number, number]) => update((st) => ({ ...st, bonusMix: mix })),
      setReminder: (k: keyof AppState['reminders'], v: boolean) => update((st) => ({ ...st, reminders: { ...st.reminders, [k]: v } })),
      setPrivacy: (patch: Partial<AppState['privacy']>) => update((st) => ({ ...st, privacy: { ...st.privacy, ...patch } })),
      applyBonus: (amount: number, kindLabel: string, who: Who, mix: [number, number, number]) => update((st) => {
        const split = splitBonus(amount, mix)
        let next = withTx(st, { kind: 'income', cat: 'เงินพิเศษ', amount, who, note: kindLabel, source: 'bonus', date: todayISO() })
        let left = split.pay
        for (const d of prepayOrder(next.debts, next.rules.method)) {
          if (left <= 0) break
          const pay = Math.min(left, d.balance)
          next = { ...next, debts: next.debts.map((x) => (x.id === d.id ? close({ ...x, balance: x.balance - pay }) : x)) }
          next = withTx(next, { kind: 'expense', cat: 'จ่ายหนี้', amount: pay, who, note: `โปะ${d.name}ด้วย${kindLabel}`, source: 'debt', refId: d.id, date: todayISO() })
          left -= pay
        }
        const jar = next.goals.find((g) => g.emergency && g.saved < g.target) ?? next.goals.find((g) => !g.secret && g.saved < g.target)
        if (jar && split.save > 0) {
          next = { ...next, goals: next.goals.map((g) => (g.id === jar.id ? { ...g, saved: g.saved + split.save } : g)) }
          next = withTx(next, { kind: 'expense', cat: 'หยอดกระปุก', amount: split.save, who, note: `${jar.name}จาก${kindLabel}`, source: 'goal', refId: jar.id, date: todayISO() })
        }
        return next
      }),
      markNoSpend: () => { update((st) => markDay(st, st.actingAs)); say('บันทึกว่าวันนี้ไม่ได้ใช้เงินแล้ว') },
      switchActing: (who: Who) => { if (!cloud) update((st) => ({ ...st, actingAs: who })) },
      joinPartner: () => { if (cloud) return; update((st) => ({ ...st, partner: { ...st.partner, joined: true } })); say('แฟนเข้าร่วมกระเป๋าแล้ว') },
      resetSample: () => { if (cloud) return; setS(sample()); say('โหลดข้อมูลตัวอย่างแล้ว') },
      resetEmpty: () => { if (cloud) return; setS(empty()); say('ล้างข้อมูลแล้ว เริ่มใหม่ได้เลย') },
      signOut: async () => { await supabase?.auth.signOut(); location.hash = ''; location.reload() },
      say
    }
  }, [update, say, cloud])

  return { s, plan, actions, toast, dismissToast: () => setToast(null), cloud: !!cloud, ready }
}

function close(d: Debt): Debt { return d.balance <= 0.5 ? { ...d, balance: 0, closedAt: d.closedAt ?? todayISO() } : d }
function reopen(d: Debt): Debt { return d.balance > 0.5 ? { ...d, closedAt: undefined } : d }

type Store = ReturnType<typeof useAppStore>
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children, cloud }: { children: ReactNode; cloud?: CloudCtx }) {
  const store = useAppStore(cloud)
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore outside StoreProvider')
  return v
}

export const baht = (n: number) => '฿' + Math.round(n).toLocaleString('en-US')
export const whoName = (s: AppState, w: Who | 'both') => (w === 'both' ? 'เราสองคน' : w === 'me' ? s.me.name : s.partner.name)

/** ข้อมูลที่ผู้ใช้ที่กำลังใช้อยู่มองเห็นได้ ตามสิทธิ์การมองเห็น */
export function visibleTxs(s: AppState): Tx[] {
  return s.txs.filter((t) => !t.private || t.who === s.actingAs)
}
export function visibleGoals(s: AppState): Goal[] {
  return s.goals.filter((g) => !g.secret || g.owner === s.actingAs)
}

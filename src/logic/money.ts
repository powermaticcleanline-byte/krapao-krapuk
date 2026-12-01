// Pure money logic for กระเป๋ากระปุก. No React, no storage: everything here is testable.

export type Who = 'me' | 'partner'
export type Owner = Who | 'both'
export type DebtKind = 'card' | 'revolving' | 'installment' | 'hirePurchase'
export type Visibility = 'all' | 'total' | 'hidden'
export type PayoffMethod = 'avalanche' | 'snowball'
export type SplitRule = 'ratio' | 'half' | 'custom'

export interface Debt {
  id: string
  name: string
  kind: DebtKind
  owner: Owner
  original: number // ยอดตั้งต้น ใช้คิด % ที่ปลดแล้ว
  balance: number
  ratePct: number // ดอกเบี้ยต่อปี
  minPct?: number // บัตร / วงเงินหมุนเวียน: ขั้นต่ำ % ของยอด
  installment?: number // ผ่อนงวด / เช่าซื้อ: ค่างวด
  termsLeft?: number
  limit?: number
  dueDay: number
  visibility: Visibility
  closedAt?: string
  billMin?: number // บัตร / วงเงิน: ยอดขั้นต่ำตามบิลล่าสุด
  billMonth?: string // บิลล่าสุดเป็นของเดือนไหน YYYY-MM
  since?: string // วันที่เพิ่มเข้าแอป YYYY-MM-DD รอบก่อนหน้านั้นไม่นับว่าค้าง
}

/** บิลประจำ: ค่าสมาชิก (สตรีมมิ่ง) หรือบิลคงที่ (เน็ต โทรศัพท์) */
export type BillMode = 'solo' | 'collect' | 'payFriend'
export interface Friend { id: string; name: string; share: number; paidUntil?: string } // paidUntil: จ่ายล่วงหน้าถึงเดือน YYYY-MM

/** เลื่อนเดือน YYYY-MM ไป n เดือน */
export function addMonths(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
/** เพื่อนคนนี้จ่ายรอบเดือนนี้แล้วหรือยัง (คืนเงินแล้ว หรือจ่ายล่วงหน้าครอบคลุม) */
export function friendPaid(b: Bill, f: Friend, ym: string): boolean {
  return (b.collected[ym] ?? []).includes(f.id) || (!!f.paidUntil && f.paidUntil >= ym)
}
export interface Bill {
  id: string
  name: string
  kind: 'sub' | 'fixed' | 'envelope' // envelope = กันเงินไว้ทยอยใช้ เช่น น้ำมัน
  amount: number // ราคาเต็มต่อรอบ
  cycle: 'month' | 'year'
  dueDay: number
  dueMonth?: number // รายปี: เดือนที่จ่าย 1-12
  owner: Owner
  mode: BillMode // solo: จ่ายเอง, collect: เราจ่ายเต็มแล้วเก็บเพื่อน, payFriend: โอนส่วนของเราให้เพื่อน
  friends: Friend[]
  payTo?: string
  myShare?: number
  collected: Record<string, string[]> // รอบ YYYY-MM -> id เพื่อนที่คืนเงินแล้ว
  since?: string // วันที่เพิ่มเข้าแอป YYYY-MM-DD
}

/** ยอดที่ต้องจ่ายออกไปในรอบนี้ */
export function billPay(b: Bill): number {
  return b.mode === 'payFriend' ? (b.myShare ?? 0) : b.amount
}
/** ส่วนที่เป็นของเราจริงๆ ต่อรอบ */
export function billOurs(b: Bill): number {
  if (b.mode === 'payFriend') return b.myShare ?? 0
  if (b.mode === 'collect') return Math.max(0, b.amount - b.friends.reduce((a, f) => a + f.share, 0))
  return b.amount
}
/** ค่าเฉลี่ยต่อเดือน ใช้ในแผนแบ่งเงิน */
export function billMonthly(b: Bill): number {
  return b.cycle === 'year' ? billOurs(b) / 12 : billOurs(b)
}
/** เดือนนี้ (1-12) ต้องจ่ายบิลนี้ไหม */
export function billDueIn(b: Bill, month: number): boolean {
  return b.cycle === 'month' || (b.dueMonth ?? 1) === month
}
/** แบ่งเท่ากันทุกคนรวมเรา ปัดเศษให้เราเป็นคนรับส่วนต่าง */
export function equalShare(amount: number, friends: number): number {
  return friends <= 0 ? 0 : Math.floor(amount / (friends + 1))
}

export interface Goal {
  id: string
  name: string
  target: number
  saved: number
  monthly: number
  who: Who | 'both'
  emergency?: boolean
  secret?: boolean // กระปุกลับ: เงินส่วนตัว ไม่นับในแผนกระเป๋ากลาง
  owner: Who
}

export interface Category {
  id: string
  name: string
  kind: 'expense' | 'income' | 'system'
  color: string
  budget: number
}

export interface Rules {
  prepayPct: number
  method: PayoffMethod
  split: SplitRule
  customTransfer: { me: number; partner: number }
  emergencyBoost: boolean // เงินฉุกเฉินแย่งเงินโปะครึ่งหนึ่ง จนกว่าจะถึง 1 เดือนของงบบ้าน
  // หน้าแผนปลดหนี้
  living?: number // กินอยู่ต่อเดือน รวมค่าน้ำไฟ
  deductions?: number // หักประกันสังคม ภาษี รวมสองคนต่อเดือน
  emergencyTarget?: number // เงินฉุกเฉินที่กันไว้ก่อนเริ่มโปะ
  expectedOt?: number // OT หรือรายได้เสริมที่คาดว่าจะได้ต่อเดือน (0 = คิดแบบปลอดภัย)
  windfalls?: Windfall[] // เงินพิเศษที่รู้ล่วงหน้า เช่น โบนัส
  lumps?: Lump[] // เงินก้อนที่กันจากเงินกินอยู่ จ่ายครั้งเดียว เกลี่ยทั้งรอบ
}

/** เงินก้อนที่กันจากเงินกินอยู่ by = ชื่อคนจ่าย */
export interface Lump { id: string; name: string; amount: number; date: string; by: string; paid?: boolean }
export const lumpsIn = (lumps: Lump[] | undefined, start: string, end: string) => (lumps ?? []).filter((l) => l.date >= start && l.date <= end)

export interface Windfall { id: string; month: string; amount: number; save: number; note: string }

export interface Incomes { me: number; partner: number }

export const MIN_FLOOR = 500 // ขั้นต่ำบัตรไม่ต่ำกว่านี้ ถ้ายอดยังเหลือ

const round = (n: number) => Math.round(n)
const floor100 = (n: number) => Math.floor(n / 100) * 100

export function isOpen(d: Debt) {
  return d.balance > 0.5 && !d.closedAt
}

/** ยอดที่ต้องจ่ายอย่างน้อยรอบนี้ */
export function minPayment(d: Debt): number {
  if (!isOpen(d)) return 0
  if (d.kind === 'card' || d.kind === 'revolving') {
    if (d.billMin != null) return round(Math.min(d.balance, d.billMin))
    const pct = d.minPct ?? (d.kind === 'card' ? 8 : 3)
    return round(Math.min(d.balance, Math.max(d.balance * pct / 100, MIN_FLOOR)))
  }
  return round(Math.min(d.balance, d.installment ?? 0))
}

/** ดอกเบี้ยประมาณการของ 1 รอบ (30 วัน) */
export function monthlyInterest(d: Debt, days = 30): number {
  if (!isOpen(d) || d.kind === 'hirePurchase') return 0
  if (d.kind === 'card' || d.kind === 'revolving') return d.balance * d.ratePct / 100 / 365 * days
  return d.balance * d.ratePct / 100 / 12
}

/** ค่างวดของเงินกู้ลดต้นลดดอก */
export function pmt(monthlyRate: number, n: number, principal: number): number {
  if (n <= 0) return principal
  if (monthlyRate === 0) return principal / n
  return principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -n))
}

/** หาอัตราดอกเบี้ยต่อปีจากเงินต้น ค่างวด และงวดที่เหลือ (แบ่งครึ่งหา) */
export function solveAnnualRate(principal: number, installment: number, n: number): number {
  if (principal <= 0 || n <= 0 || installment * n <= principal) return 0
  let lo = 0, hi = 0.2
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (pmt(mid, n, principal) > installment) hi = mid
    else lo = mid
  }
  return Math.round(lo * 12 * 100 * 100) / 100
}

/** ลำดับหนี้ที่รับเงินโปะ (เช่าซื้อไม่รับ เพราะโปะทีละนิดไม่ลดดอก) */
export function prepayOrder(debts: Debt[], method: PayoffMethod): Debt[] {
  return debts
    .filter((d) => isOpen(d) && d.kind !== 'hirePurchase')
    .sort((a, b) => (method === 'avalanche' ? b.ratePct - a.ratePct || a.balance - b.balance : a.balance - b.balance || b.ratePct - a.ratePct))
}

export interface DebtLine { id: string; min: number; extra: number; shouldPay: number }

export interface MonthPlan {
  income: number
  budget: number // งบบ้าน รวมบิลประจำแล้ว
  fixed: number // บิลประจำเฉลี่ยต่อเดือน (ส่วนของเรา)
  mins: number
  save: number
  emergencyTopUp: number
  extra: number
  buffer: number
  free: number
  short: number
  lines: DebtLine[]
  transfer: { me: number; partner: number }
  keep: { me: number; partner: number }
}

/** แผนแบ่งเงินรายเดือน ตามสเปก: ขั้นต่ำ → เก็บก่อน → โปะ → เหลือใช้เอง */
export function computePlan(input: { incomes: Incomes; debts: Debt[]; goals: Goal[]; categories: Category[]; rules: Rules; bills?: Bill[] }): MonthPlan {
  const { incomes, debts, goals, categories, rules } = input
  const income = incomes.me + incomes.partner
  const fixed = Math.round((input.bills ?? []).reduce((a, b) => a + billMonthly(b), 0))
  const budget = categories.filter((c) => c.kind === 'expense').reduce((a, c) => a + c.budget, 0) + fixed
  const open = debts.filter(isOpen)
  const mins = open.reduce((a, d) => a + minPayment(d), 0)
  const shared = goals.filter((g) => !g.secret && g.saved < g.target)
  const save = shared.reduce((a, g) => a + Math.min(g.monthly, g.target - g.saved), 0)
  const free = income - budget - mins - save
  let pool = free > 0 ? floor100(free * rules.prepayPct / 100) : 0
  const buffer = free > 0 ? free - pool : 0

  let emergencyTopUp = 0
  const emergency = goals.find((g) => g.emergency)
  if (rules.emergencyBoost && emergency && emergency.saved < budget && pool > 0) {
    emergencyTopUp = Math.min(floor100(pool / 2), Math.max(0, emergency.target - emergency.saved))
    pool -= emergencyTopUp
  }

  const extraById = new Map<string, number>()
  for (const d of prepayOrder(open, rules.method)) {
    if (pool <= 0) break
    const room = d.balance - minPayment(d)
    const add = Math.max(0, Math.min(pool, room))
    if (add > 0) extraById.set(d.id, add)
    pool -= add
  }
  const extra = [...extraById.values()].reduce((a, b) => a + b, 0)
  const unplaced = pool > 0 ? pool : 0 // ไม่มีหนี้ให้โปะแล้ว: กลับไปเป็นเงินเหลือ

  const lines = open.map((d) => {
    const min = minPayment(d)
    const add = extraById.get(d.id) ?? 0
    return { id: d.id, min, extra: add, shouldPay: min + add }
  })

  const need = budget + mins + save + emergencyTopUp + extra
  let transfer: { me: number; partner: number }
  if (rules.split === 'custom') transfer = { ...rules.customTransfer }
  else if (rules.split === 'half' || income <= 0) transfer = { me: round(need / 2), partner: need - round(need / 2) }
  else {
    const me = round(need * incomes.me / income)
    transfer = { me, partner: need - me }
  }
  return {
    income, budget, fixed, mins, save, emergencyTopUp, extra,
    buffer: buffer + unplaced, free, short: free < 0 ? -free : 0, lines, transfer,
    keep: { me: incomes.me - transfer.me, partner: incomes.partner - transfer.partner }
  }
}

export interface Payoff { closeMonth: Record<string, number>; months: number; interest: number }

/**
 * จำลองทีละเดือน: จ่ายขั้นต่ำทุกก้อน เงินโปะรายเดือน + ค่างวดของก้อนที่ปิดแล้ว ไหลไปก้อนถัดไปตามวิธีโปะ
 * lump = เงินก้อนเข้ารอบแรก (เช่น เงินพิเศษ)
 */
export function simulatePayoff(debts: Debt[], monthlyExtra: number, method: PayoffMethod, lump = 0, maxMonths = 600): Payoff {
  const ds = debts.filter(isOpen).map((d) => ({ ...d }))
  const base = new Map(ds.map((d) => [d.id, minPayment(d)]))
  const closeMonth: Record<string, number> = {}
  let interest = 0
  let carry = lump
  for (let m = 1; m <= maxMonths && ds.some((d) => d.balance > 0.5); m++) {
    let pool = monthlyExtra + carry
    carry = 0
    for (const d of ds) {
      const scheduled = base.get(d.id) ?? 0
      if (d.balance <= 0.5) { pool += scheduled; continue }
      const it = monthlyInterest(d)
      interest += it
      d.balance += it
      const pay = Math.min(scheduled || minPayment(d), d.balance)
      d.balance -= pay
      pool += scheduled - pay
      if (d.balance <= 0.5) { d.balance = 0; closeMonth[d.id] = m }
    }
    for (const d of prepayOrder(ds, method)) {
      if (pool <= 0) break
      const pay = Math.min(pool, d.balance)
      d.balance -= pay
      pool -= pay
      if (d.balance <= 0.5) { d.balance = 0; closeMonth[d.id] = m }
    }
  }
  const months = Math.max(0, ...Object.values(closeMonth))
  return { closeMonth, months, interest: round(interest) }
}

export interface BonusSplit { pay: number; save: number; treat: number }

export function splitBonus(amount: number, mix: [number, number, number]): BonusSplit {
  const pay = floor100(amount * mix[0] / 100)
  const save = floor100(amount * mix[1] / 100)
  return { pay, save, treat: Math.max(0, amount - pay - save) }
}

/** % ปลดหนี้รวม */
export function paidFraction(debts: Debt[]): number {
  const orig = debts.reduce((a, d) => a + d.original, 0)
  const bal = debts.reduce((a, d) => a + Math.max(0, d.balance), 0)
  return orig > 0 ? Math.max(0, Math.min(1, 1 - bal / orig)) : 0
}

/** จำนวนเดือนจนเก็บครบเป้า (นับจากเดือนนี้) */
export function monthsToGoal(g: Goal): number | null {
  const left = g.target - g.saved
  if (left <= 0) return 0
  if (g.monthly <= 0) return null
  return Math.ceil(left / g.monthly)
}


// ---------- แผนปลดหนี้รายเดือน ----------

/** รอบเงินเดือน: เงินเดือนออกปลายเดือน (ตั้งแต่วันที่ 25) จ่ายบิลของเดือนถัดไป */
export function cycleOf(date: Date): string {
  const d = date.getDate() >= 25 ? new Date(date.getFullYear(), date.getMonth() + 1, 1) : date
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
/** ช่วงวันของรอบ YYYY-MM: 25 ของเดือนก่อน ถึง 24 ของเดือนนั้น */
export function cycleRange(ym: string): [string, string] {
  const [y, m] = ym.split('-').map(Number)
  const from = new Date(y, m - 2, 25), to = new Date(y, m - 1, 24)
  const f = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return [f(from), f(to)]
}

export interface ProjMonth {
  month: string // YYYY-MM
  income: number
  fixed: number // บิลประจำส่วนของเรา
  living: number
  spent: number // จ่ายไปแล้วก่อนวันนี้ในรอบนี้
  mins: number // จ่ายหนี้ตามงวดและขั้นต่ำ
  extra: number // โปะเพิ่ม
  saved: number // เข้าเงินฉุกเฉินเดือนนี้
  fund: number // เงินฉุกเฉินสะสม
  short: number // เงินไม่พอ ขาดเท่าไหร่
  balance: number // หนี้คงเหลือสิ้นเดือน
  closed: string[] // ชื่อหนี้ที่ปิดได้เดือนนี้
  pays: { id: string; name: string; amount: number }[]
}
export interface Projection { months: ProjMonth[]; interest: number; done: boolean }

export function projectPlan(o: {
  debts: Debt[]; bills: Bill[]; income: number; living: number; emergencyTarget: number; emergencySaved: number
  windfalls: Windfall[]; method: PayoffMethod; start: string; paidDebts: Set<string>; paidBills: Set<string>; maxMonths?: number
  extraFirst?: number // OT และเงินพิเศษที่จดแล้วในรอบนี้
  monthlyExtra?: number // OT ที่คาดว่าจะได้ทุกเดือน
  spentFirst?: number // หนี้และบิลที่จ่ายไปแล้วในรอบแรก (จ่ายจากเงินเดือนรอบเดียวกัน)
  incomeFirst?: number // เงินเดือนที่เข้าจริงในรอบแรก ถ้าจดแล้วใช้ตัวนี้แทนฐานเงินเดือน
}): Projection {
  const ds = o.debts.filter(isOpen).map((d) => ({ ...d }))
  const months: ProjMonth[] = []
  let interest = 0, fund = o.emergencySaved
  let ym = o.start
  for (let i = 0; i < (o.maxMonths ?? 120) && ds.some((d) => d.balance > 0.5); i++) {
    const monthNo = Number(ym.slice(5))
    const wf = o.windfalls.filter((w) => w.month === ym)
    const ot = i === 0 ? Math.max(o.extraFirst ?? 0, o.monthlyExtra ?? 0) : o.monthlyExtra ?? 0
    const base = i === 0 && (o.incomeFirst ?? 0) > 0 ? o.incomeFirst! : o.income
    const income = base + ot + wf.reduce((a, w) => a + w.amount, 0)
    const fixed = o.bills.filter((b) => billDueIn(b, monthNo) && !(i === 0 && o.paidBills.has(b.id))).reduce((a, b) => a + billOurs(b), 0)
    const pays = new Map<string, number>()
    let mins = 0
    for (const d of ds) {
      if (d.balance <= 0.5) continue
      if (i === 0 && o.paidDebts.has(d.id)) continue
      const it = monthlyInterest(d)
      interest += it
      d.balance += it
      const p = Math.min(d.balance, minPayment(d) || d.balance)
      d.balance -= p
      mins += p
      pays.set(d.id, p)
    }
    let cash = income - fixed - mins - (i === 0 ? o.spentFirst ?? 0 : 0)
    // รอบแรกเงินส่วนหนึ่งจ่ายไปแล้ว ค่ากินอยู่ใช้เท่าที่เหลือจริง ไม่ฝืนตามงบ
    const living = i === 0 ? Math.max(0, Math.min(o.living, cash)) : o.living
    cash -= living
    const short = cash < 0 ? -cash : 0
    let saved = 0
    if (cash > 0) {
      const fromWf = Math.min(cash, wf.reduce((a, w) => a + w.save, 0))
      saved += fromWf
      cash -= fromWf
      const need = Math.max(0, o.emergencyTarget - (fund + saved))
      const put = Math.min(cash, need)
      saved += put
      cash -= put
    }
    fund += saved
    let extra = 0
    for (const d of prepayOrder(ds.filter((x) => x.balance > 0.5), o.method)) {
      if (cash <= 0) break
      const x = Math.min(cash, d.balance)
      d.balance -= x
      cash -= x
      extra += x
      pays.set(d.id, (pays.get(d.id) ?? 0) + x)
    }
    if (cash > 0) { fund += cash; saved += cash }
    const closed: string[] = []
    for (const d of ds) if (d.balance <= 0.5 && d.balance !== -1) { if (pays.has(d.id)) closed.push(d.name); d.balance = -1 }
    for (const d of ds) if (d.balance === -1) d.balance = 0
    months.push({
      month: ym, income: round(income), fixed: round(fixed), living: round(living), spent: i === 0 ? round(o.spentFirst ?? 0) : 0, mins: round(mins), extra: round(extra), saved: round(saved), fund: round(fund), short: round(short),
      balance: round(ds.reduce((a, d) => a + Math.max(0, d.balance), 0)), closed,
      pays: ds.filter((d) => pays.has(d.id)).map((d) => ({ id: d.id, name: d.name, amount: round(pays.get(d.id)!) }))
    })
    ym = addMonths(ym, 1)
  }
  return { months, interest: round(interest), done: !ds.some((d) => d.balance > 0.5) }
}

// ---------- ปฏิทินเงินกินอยู่รายวัน ----------
export interface DayMoney { date: string; base: number; carryIn: number; spent: number; saved: number; carryOut: number }

const addDay = (iso: string, n: number) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10) }
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1

/** แบ่งเงินกินอยู่เท่ากันทุกวัน วันไหนใช้ไม่หมดทบไปวันถัดไป ใช้เกินก็หักจากวันถัดไป
 *  รายจ่ายก่อนวันเริ่มนับรวมไว้ที่วันแรก หยุดคิดที่วันนี้ (วันหลังจากนี้มีแค่งบวันละเท่าเดิม) */
export function dailyMoney({ money, start, end, today, spent, saved }: { money: number; start: string; end: string; today: string; spent: Record<string, number>; saved: Record<string, number> }) {
  const n = Math.max(1, daysBetween(start, end))
  const base = Math.floor(Math.max(0, money) / n)
  const before = (rec: Record<string, number>) => Object.entries(rec).filter(([d]) => d < start).reduce((a, [, v]) => a + v, 0)
  const days: DayMoney[] = []
  let carry = 0
  for (let i = 0; i < n; i++) {
    const date = addDay(start, i)
    const sp = (spent[date] ?? 0) + (i === 0 ? before(spent) : 0)
    const sv = (saved[date] ?? 0) + (i === 0 ? before(saved) : 0)
    const past = date <= today
    const out = past ? carry + base - sp - sv : carry
    days.push({ date, base, carryIn: carry, spent: past ? sp : 0, saved: past ? sv : 0, carryOut: past ? out : carry })
    if (past) carry = out
  }
  return { base, days }
}

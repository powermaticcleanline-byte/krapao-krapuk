import { useMemo } from 'react'
import { useStore, type AppState } from './store'
import { cycleOf, cycleRange, lumpsIn, projectPlan } from '../logic/money'

/** เงินกินอยู่ที่เหลือแล้วย้ายไปเก็บจากหน้าปฏิทินรายวัน */
export const DAILY_SAVE = 'เก็บจากเงินกินอยู่ที่เหลือ'
export const isDailySave = (t: AppState['txs'][number]) => t.kind === 'expense' && t.cat === 'หยอดกระปุก' && t.note === DAILY_SAVE

/** หมวดที่ไม่ใช่ค่ากินอยู่: หนี้ หยอดกระปุก และบิลที่จดผ่านหน้าเดือนนี้ */
export function isLivingSpend(t: AppState['txs'][number], envelopes: string[]) {
  return t.kind === 'expense' && t.source === 'manual' && !t.pot && t.cat !== 'จ่ายหนี้' && t.cat !== 'หยอดกระปุก' && !envelopes.includes(t.cat)
}

/** แผนรายเดือนที่หน้าแผนปลดหนี้และหน้ารายรับจ่ายใช้ร่วมกัน คิดจากข้อมูลในแอปทุกครั้ง */
export function useProjection() {
  const { s } = useStore()
  const r = s.rules
  const living = r.living ?? 8000
  const deductions = r.deductions ?? 0
  const target = r.emergencyTarget ?? 3000
  const windfalls = r.windfalls ?? []
  const expectedOt = r.expectedOt ?? 0
  const gross = s.incomes.me + s.incomes.partner
  const other = s.actingAs === 'me' ? 'partner' : 'me'
  const start = cycleOf(new Date())
  const [from, to] = cycleRange(start)

  const proj = useMemo(() => {
    const inCycle = (d: string) => d >= from && d <= to
    const paidDebts = new Set(s.txs.filter((t) => t.source === 'debt' && t.kind === 'expense' && inCycle(t.date)).map((t) => t.refId!))
    const paidBills = new Set(s.txs.filter((t) => t.source === 'recurring' && t.kind === 'expense' && inCycle(t.date)).map((t) => t.refId!))
    const saved = s.goals.find((g) => g.emergency)?.saved ?? 0
    // OT และเงินพิเศษที่จดในรายรับจ่ายรอบนี้ (ไม่นับเงินเดือน และเงินที่เพื่อนคืนค่าบิล)
    const extras = s.txs.filter((t) => t.kind === 'income' && inCycle(t.date) && t.cat !== 'เงินเดือน' && (t.source === 'manual' || t.source === 'bonus'))
    const extraFirst = extras.reduce((a, t) => a + t.amount, 0)
    const incomeFirst = s.txs.filter((t) => t.kind === 'income' && inCycle(t.date) && t.cat === 'เงินเดือน').reduce((a, t) => a + t.amount, 0)
    // หนี้และบิลที่จ่ายไปแล้วในรอบนี้ ใช้เงินจากเงินเดือนรอบเดียวกัน
    const spentFirst = s.txs.filter((t) => t.kind === 'expense' && inCycle(t.date) && (t.source === 'debt' || t.source === 'recurring' || t.cat === 'จ่ายหนี้')).reduce((a, t) => a + t.amount, 0)
    // โบนัสที่จดผ่านหน้าเงินพิเศษเข้าแล้ว ไม่ต้องนับเงินพิเศษที่วางแผนไว้ของรอบนี้ซ้ำ
    const gotBonus = extras.some((t) => t.source === 'bonus')
    const wfs = gotBonus ? windfalls.filter((w) => w.month !== start) : windfalls
    return {
      extraFirst, spentFirst, ...projectPlan({
        debts: s.debts.filter((d) => !(d.owner === other && d.visibility === 'hidden')), bills: s.bills, income: gross - deductions, living,
        emergencyTarget: target, emergencySaved: saved, windfalls: wfs, method: r.method, start, paidDebts, paidBills, extraFirst, monthlyExtra: expectedOt, spentFirst, incomeFirst
      })
    }
  }, [s.debts, s.bills, s.txs, s.goals, gross, deductions, living, target, windfalls, expectedOt, r.method, start, other, from, to])

  return { proj, start, from, to, living, deductions, target, windfalls, expectedOt, gross }
}

/** เงินกินอยู่ของรอบเงินเดือนนี้: มีเท่าไหร่ ใช้ไปเท่าไหร่ เหลือวันละเท่าไหร่ */
export function useLiving() {
  const { s } = useStore()
  const { proj, living, start, from, to } = useProjection()
  const envelopes = s.bills.filter((b) => b.kind === 'envelope').map((b) => b.name)
  const money = proj.months[0]?.living ?? living
  // วันเริ่มนับ = วันที่เงินเดือนเข้าครั้งแรกในรอบนี้ ถึงวันสุดท้ายของเดือนของรอบ
  const [y, m] = start.split('-').map(Number)
  const salary = s.txs.filter((t) => t.kind === 'income' && t.cat === 'เงินเดือน' && t.date >= from && t.date <= to).map((t) => t.date).sort()[0]
  const periodStart = salary ?? from
  const periodEnd = `${start}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
  // เงินก้อนที่กันไว้ในรอบนี้ หักออกจากเงินกินอยู่ก่อนแบ่งรายวัน
  const lumps = lumpsIn(s.rules.lumps, periodStart, periodEnd)
  const lumpTotal = lumps.reduce((a, l) => a + l.amount, 0)
  const lumpUnpaid = lumps.filter((l) => !l.paid).reduce((a, l) => a + l.amount, 0)
  const used = s.txs.filter((t) => t.date >= from && t.date <= to && (isLivingSpend(t, envelopes) || isDailySave(t))).reduce((a, t) => a + t.amount, 0)
  const left = money - lumpTotal - used
  // นับถึงวันสุดท้ายของเดือนของรอบ (เงินเดือนรอบหน้าออกปลายเดือนนั้น)
  const now = new Date(); now.setHours(0, 0, 0, 0)
  const daysLeft = Math.max(1, Math.round((new Date(y, m, 0).getTime() - now.getTime()) / 86400000) + 1)
  return { money, used, left, daysLeft, perDay: Math.floor(Math.max(0, left) / daysLeft), periodStart, periodEnd, envelopes, from, to, lumps, lumpTotal, lumpUnpaid }
}

import { describe, expect, it } from 'vitest'
import { computePlan, minPayment, monthlyInterest, simulatePayoff, solveAnnualRate, splitBonus, paidFraction, type Debt, type Goal, type Category, type Rules , billPay, billOurs, billMonthly, billDueIn, equalShare} from './money'
import { lastBusinessDay, coupleStreak, iso } from './dates'

const debts: Debt[] = [
  { id: 'card', name: 'บัตรเครดิต', kind: 'card', owner: 'me', original: 32000, balance: 32000, ratePct: 16, minPct: 10, dueDay: 5, visibility: 'all' },
  { id: 'pers', name: 'สินเชื่อส่วนบุคคล', kind: 'installment', owner: 'me', original: 90000, balance: 58500, ratePct: 22, installment: 4200, termsLeft: 16, dueDay: 15, visibility: 'total' },
  { id: 'car', name: 'ผ่อนรถ', kind: 'hirePurchase', owner: 'partner', original: 411500, balance: 214000, ratePct: 2.79, installment: 7450, dueDay: 10, visibility: 'all' },
  { id: 'home', name: 'ผ่อนบ้าน', kind: 'installment', owner: 'both', original: 1256000, balance: 980000, ratePct: 3.9, installment: 8900, dueDay: 1, visibility: 'all' }
]
const cats: Category[] = [
  { id: 'food', name: 'กับข้าว', kind: 'expense', color: '', budget: 9000 },
  { id: 'util', name: 'น้ำไฟเน็ต', kind: 'expense', color: '', budget: 3200 },
  { id: 'trip', name: 'เดินทาง', kind: 'expense', color: '', budget: 4000 },
  { id: 'home', name: 'ของใช้บ้าน', kind: 'expense', color: '', budget: 2500 },
  { id: 'misc', name: 'จิปาถะ', kind: 'expense', color: '', budget: 3000 }
]
const goals: Goal[] = [
  { id: 'em', name: 'เงินฉุกเฉิน', target: 65100, saved: 8000, monthly: 3000, who: 'both', emergency: true, owner: 'me' },
  { id: 'trip', name: 'ทริป', target: 40000, saved: 6500, monthly: 2000, who: 'both', owner: 'me' },
  { id: 'gift', name: 'ของขวัญ', target: 5000, saved: 1200, monthly: 500, who: 'me', secret: true, owner: 'me' }
]
const rules: Rules = { prepayPct: 70, method: 'avalanche', split: 'ratio', customTransfer: { me: 0, partner: 0 }, emergencyBoost: false }

describe('debt basics', () => {
  it('card minimum is % of balance with a floor', () => {
    expect(minPayment(debts[0])).toBe(3200)
    expect(minPayment({ ...debts[0], balance: 1000 })).toBe(500)
    expect(minPayment({ ...debts[0], balance: 300 })).toBe(300)
  })
  it('installment minimum is the installment, capped at balance', () => {
    expect(minPayment(debts[1])).toBe(4200)
    expect(minPayment({ ...debts[1], balance: 1000 })).toBe(1000)
  })
  it('hire purchase has no extra interest; card interest is daily', () => {
    expect(monthlyInterest(debts[2])).toBe(0)
    expect(Math.round(monthlyInterest(debts[0]))).toBe(421)
  })
  it('solves the hidden rate of an installment loan', () => {
    const r = solveAnnualRate(58500, 4200, 16)
    expect(r).toBeGreaterThan(19.5)
    expect(r).toBeLessThan(21)
  })
})

describe('monthly plan', () => {
  it('matches the preview example: mins, savings, prepay into the 22% loan', () => {
    const p = computePlan({ incomes: { me: 35000, partner: 28000 }, debts, goals, categories: cats, rules })
    expect(p.mins).toBe(23750)
    expect(p.save).toBe(5000) // secret jar excluded
    expect(p.free).toBe(63000 - 21700 - 23750 - 5000)
    expect(p.extra).toBe(Math.floor(p.free * 0.7 / 100) * 100)
    expect(p.lines.find((l) => l.id === 'pers')!.extra).toBe(p.extra)
    expect(p.transfer.me + p.transfer.partner).toBe(21700 + 23750 + 5000 + p.extra)
  })
  it('emergency boost takes half the prepay while the fund is under one month of budget', () => {
    const p = computePlan({ incomes: { me: 35000, partner: 28000 }, debts, goals, categories: cats, rules: { ...rules, emergencyBoost: true } })
    expect(p.emergencyTopUp).toBeGreaterThan(0)
    expect(p.emergencyTopUp + p.extra).toBeLessThanOrEqual(Math.floor(p.free * 0.7 / 100) * 100)
  })
  it('flags a shortfall', () => {
    const p = computePlan({ incomes: { me: 20000, partner: 10000 }, debts, goals, categories: cats, rules })
    expect(p.short).toBeGreaterThan(0)
    expect(p.extra).toBe(0)
  })
  it('never prepays hire purchase', () => {
    const p = computePlan({ incomes: { me: 300000, partner: 0 }, debts, goals, categories: cats, rules: { ...rules, prepayPct: 100 } })
    expect(p.lines.find((l) => l.id === 'car')!.extra).toBe(0)
  })
})

describe('payoff simulation', () => {
  it('closes the 22% loan first and a lump sum makes it sooner', () => {
    const base = simulatePayoff(debts, 8400, 'avalanche')
    const bonus = simulatePayoff(debts, 8400, 'avalanche', 20000)
    expect(base.closeMonth.pers).toBeLessThan(base.closeMonth.card)
    expect(bonus.months).toBeLessThanOrEqual(base.months)
    expect(bonus.interest).toBeLessThan(base.interest)
  })
})

describe('helpers', () => {
  it('splits a bonus in hundreds', () => expect(splitBonus(12345, [50, 30, 20])).toEqual({ pay: 6100, save: 3700, treat: 2545 }))
  it('paid fraction', () => expect(Math.round(paidFraction(debts) * 100)).toBe(28))
  it('payday is the last business day, before weekends and 31 Dec', () => {
    expect(iso(lastBusinessDay(2026, 10))).toBe('2026-11-30') // Mon
    expect(iso(lastBusinessDay(2026, 4))).toBe('2026-05-29') // 31 May is Sun, 30 Sat
    expect(iso(lastBusinessDay(2026, 11))).toBe('2026-12-30') // 31 Dec holiday
  })
  it('couple streak counts only days both logged', () => {
    const days = { '2026-11-28': { me: true }, '2026-11-27': { me: true, partner: true }, '2026-11-26': { me: true, partner: true }, '2026-11-25': { me: true } }
    expect(coupleStreak(days, new Date(2026, 10, 28))).toBe(2)
  })
})

describe('บิลประจำและหนี้ตามบิล', () => {
  const nf = { id: 'nf', name: 'Netflix', kind: 'sub' as const, amount: 419, cycle: 'month' as const, dueDay: 8, owner: 'me' as const, mode: 'collect' as const, friends: [{ id: 'a', name: 'เก่ง', share: 104 }, { id: 'b', name: 'มิว', share: 104 }, { id: 'c', name: 'บีม', share: 104 }], collected: {} }
  it('เราจ่ายเต็ม ส่วนของเราคือที่เหลือจากเพื่อน', () => {
    expect(billPay(nf)).toBe(419)
    expect(billOurs(nf)).toBe(107)
    expect(equalShare(419, 3)).toBe(104)
  })
  it('รายปีเฉลี่ยต่อเดือน และขึ้นเฉพาะเดือนที่จ่าย', () => {
    const y = { ...nf, mode: 'solo' as const, friends: [], cycle: 'year' as const, amount: 1200, dueMonth: 3 }
    expect(billMonthly(y)).toBe(100)
    expect(billDueIn(y, 3)).toBe(true)
    expect(billDueIn(y, 4)).toBe(false)
  })
  it('ขั้นต่ำใช้ยอดตามบิลเมื่อมี', () => {
    const d = { id: 'l', name: 'LINE BK', kind: 'revolving' as const, owner: 'me' as const, original: 10000, balance: 10000, ratePct: 0, dueDay: 5, visibility: 'all' as const, billMin: 200 }
    expect(minPayment(d)).toBe(200)
  })
  it('บิลประจำนับรวมในงบบ้านของแผน', () => {
    const base = computePlan({ incomes: { me: 30000, partner: 0 }, debts: [], goals: [], categories: [], rules: { prepayPct: 50, method: 'snowball', split: 'half', customTransfer: { me: 0, partner: 0 }, emergencyBoost: false } })
    const withBill = computePlan({ incomes: { me: 30000, partner: 0 }, debts: [], goals: [], categories: [], rules: { prepayPct: 50, method: 'snowball', split: 'half', customTransfer: { me: 0, partner: 0 }, emergencyBoost: false }, bills: [nf] })
    expect(withBill.fixed).toBe(107)
    expect(withBill.budget - base.budget).toBe(107)
  })
})

import { billMonthFor } from './dates'
describe('บิลครบเดือนไหน', () => {
  it('ใส่บิลวันที่ 30 พ.ย. ครบวันที่ 2 = บิลของ ธ.ค.', () => expect(billMonthFor(2, new Date(2026, 10, 30))).toBe('2026-12'))
  it('ครบวันที่ 31 ในเดือนที่มี 30 วัน ยังเป็นเดือนนี้', () => expect(billMonthFor(31, new Date(2026, 10, 30))).toBe('2026-11'))
  it('ข้ามปี', () => expect(billMonthFor(5, new Date(2026, 11, 20))).toBe('2027-01'))
})

import { projectPlan, cycleOf, cycleRange } from './money'
describe('แผนปลดหนี้รายเดือน', () => {
  const debt = (id: string, balance: number, rate: number, inst: number) => ({ id, name: id, kind: 'installment' as const, owner: 'both' as const, original: balance, balance, ratePct: rate, installment: inst, dueDay: 1, visibility: 'all' as const })
  it('โปะก้อนดอกแพงก่อน กันเงินฉุกเฉินก่อน และปิดหมดได้', () => {
    const p = projectPlan({ debts: [debt('a', 3000, 33, 300), debt('b', 6000, 0, 500)], bills: [], income: 10000, living: 7000, emergencyTarget: 1000, emergencySaved: 0, windfalls: [], method: 'avalanche', start: '2027-01', paidDebts: new Set(), paidBills: new Set() })
    expect(p.done).toBe(true)
    expect(p.months[0].saved).toBe(1000)
    expect(p.months[0].pays.find((x) => x.id === 'a')!.amount).toBeGreaterThan(300)
    expect(p.months.at(-1)!.balance).toBe(0)
  })
  it('เงินไม่พอจ่ายขั้นต่ำ บอกว่าขาดเท่าไหร่', () => {
    const p = projectPlan({ debts: [debt('a', 3000, 0, 1000)], bills: [], income: 1500, living: 1000, emergencyTarget: 0, emergencySaved: 0, windfalls: [], method: 'avalanche', start: '2027-01', paidDebts: new Set(), paidBills: new Set() })
    expect(p.months[0].living).toBe(500) // รอบแรกกินอยู่เท่าที่เหลือ
    expect(p.months[1].short).toBe(500)
  })
  it('รอบเงินเดือน', () => {
    expect(cycleOf(new Date(2026, 10, 30))).toBe('2026-12')
    expect(cycleOf(new Date(2026, 11, 10))).toBe('2026-12')
    expect(cycleRange('2026-12')).toEqual(['2026-11-25', '2026-12-24'])
  })
})

import { dailyMoney } from './money'
describe('dailyMoney', () => {
  it('carries leftovers and overspend into the next day', () => {
    const { base, days } = dailyMoney({ money: 300, start: '2026-12-01', end: '2026-12-03', today: '2026-12-02', spent: { '2026-11-30': 20, '2026-12-01': 50, '2026-12-02': 200 }, saved: {} })
    expect(base).toBe(100)
    expect(days[0]).toMatchObject({ spent: 70, carryOut: 30 })
    expect(days[1]).toMatchObject({ carryIn: 30, spent: 200, carryOut: -70 })
    expect(days[2]).toMatchObject({ carryIn: -70, spent: 0 })
  })
  it('counts money moved to savings', () => {
    const { days } = dailyMoney({ money: 200, start: '2026-12-01', end: '2026-12-02', today: '2026-12-01', spent: {}, saved: { '2026-12-01': 60 } })
    expect(days[0].carryOut).toBe(40)
  })
})

import { lumpsIn } from './money'
import { isLivingSpend } from '../store/useProjection'
describe('pots and lumps', () => {
  const base = { id: 'x', date: '2026-11-30', kind: 'expense' as const, cat: 'กับข้าว', amount: 75, who: 'me' as const, note: 'ข้าวเช้า', source: 'manual' as const }
  it('spending from last month money does not use this month living money', () => {
    expect(isLivingSpend(base, [])).toBe(true)
    expect(isLivingSpend({ ...base, pot: 'prev' }, [])).toBe(false)
    expect(isLivingSpend({ ...base, pot: 'lump' }, [])).toBe(false)
  })
  it('a lump in the period lowers the daily budget evenly', () => {
    const lumps = [{ id: 'f', name: 'ฟิตเนส 90 วัน', amount: 1990, date: '2026-12-09', by: 'Ton' }, { id: 'o', name: 'นอกรอบ', amount: 500, date: '2027-01-05', by: 'Ton' }]
    const inside = lumpsIn(lumps, '2026-11-30', '2026-12-31')
    expect(inside.map((l) => l.id)).toEqual(['f'])
    const money = 7040
    const before = dailyMoney({ money, start: '2026-11-30', end: '2026-12-31', today: '2026-11-30', spent: {}, saved: {} }).base
    const after = dailyMoney({ money: money - 1990, start: '2026-11-30', end: '2026-12-31', today: '2026-11-30', spent: {}, saved: {} }).base
    expect(before).toBe(220)
    expect(after).toBe(Math.floor((money - 1990) / 32))
    expect(before - after).toBeGreaterThanOrEqual(Math.floor(1990 / 32))
  })
})

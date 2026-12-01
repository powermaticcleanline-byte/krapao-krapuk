import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { baht, useStore, visibleTxs } from '../store/store'
import { billDueIn, billOurs, billPay, cycleOf, cycleRange, equalShare, friendPaid, isOpen, minPayment, paidFraction, type Bill, type Debt } from '../logic/money'
import { MONTHS_LONG, MONTHS_SHORT, billMonthFor } from '../logic/dates'
import { Confetti, EditField, EditText, Icon, ICON, SEAMUS, Sheet, Switch, sparkPath, Clover } from '../components/ui'
import type { Route } from '../components/nav'
import { useLiving } from '../store/useProjection'
import { billsReady } from '../store/cloud'
import { cloudEnabled } from '../store/supabase'
import { SetupNotice } from './AddBill'
import { useDaily } from './Daily'

const pad = (n: number) => String(n).padStart(2, '0')
const today = () => new Date()
const monthKey = (d = today()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10))
const statement = (d: Debt) => d.kind === 'card' || d.kind === 'revolving'

/** จำนวนวันจากวันนี้ถึงวันครบกำหนดของเดือนนี้ ติดลบ = เลยกำหนดแล้ว */
function daysLeft(dueDay: number) {
  const t = today()
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()
  return Math.min(dueDay, last) - t.getDate()
}
/** เพิ่มเข้าแอปหลังวันครบกำหนดของเดือนนี้: รอบเดือนนี้ผ่านไปก่อนเริ่มใช้แอป ไม่นับว่าค้าง */
function startsNextCycle(since: string | undefined, dueDay: number) {
  if (!since) return false
  const t = today()
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()
  return since > `${monthKey(t)}-${pad(Math.min(dueDay, last))}`
}
const nextLabel = (dueDay: number) => { const t = today(); return `รอบแรก ${dueDay} ${MONTHS_SHORT[(t.getMonth() + 1) % 12]}` }
const whenText = (_day: number, days: number) => (days === 0 ? 'ครบวันนี้' : days === 1 ? 'ครบพรุ่งนี้' : days < 0 ? `เลยกำหนดมา ${-days} วัน` : `อีก ${days} วัน`)
/** จำนวนวันถึงวันครบกำหนดของเดือนหน้า */
function daysToNext(dueDay: number) {
  const t = today()
  const last = new Date(t.getFullYear(), t.getMonth() + 2, 0).getDate()
  const due = new Date(t.getFullYear(), t.getMonth() + 1, Math.min(dueDay, last))
  const now = new Date(t.getFullYear(), t.getMonth(), t.getDate())
  return Math.round((due.getTime() - now.getTime()) / 86400000)
}
const SOON = 7 // รอบเดือนหน้าที่ครบภายใน 7 วัน นับเป็นใกล้ถึง ไม่ใช่รอบหน้า

const DEBT_TINT: Record<Debt['kind'], string> = { card: 'var(--c-sky)', revolving: 'var(--c-sky)', installment: 'var(--c-butter)', hirePurchase: 'var(--c-sand)' }
const DEBT_ICON: Record<Debt['kind'], string> = { card: ICON.card, revolving: ICON.card, installment: ICON.bag, hirePurchase: ICON.car }

// ป้ายบริการ: วาดเองแล้ววางไว้ที่ public/brands/<ชื่อ>.png ชื่อบิลที่มีคำเหล่านี้จะใช้รูปนั้น
const BRANDS: [RegExp, string][] = [[/netflix/i, 'netflix'], [/youtube/i, 'youtube'], [/spotify/i, 'spotify'], [/disney/i, 'disney'], [/prime|amazon/i, 'prime'], [/max\b|hbo/i, 'max'], [/viu/i, 'viu'], [/wetv/i, 'wetv'], [/iqiyi/i, 'iqiyi'], [/apple|icloud/i, 'apple'], [/google|gemini/i, 'google'], [/chatgpt|openai/i, 'chatgpt'], [/claude/i, 'claude'], [/line/i, 'line'], [/true/i, 'true'], [/\bais\b/i, 'ais'], [/3bb/i, '3bb'], [/dtac/i, 'dtac'], [/\bnt\b|ทีโอที|tot/i, 'nt']]
const brandOf = (name: string) => BRANDS.find(([re]) => re.test(name))?.[1]
const brandSrc = (slug: string) => `${import.meta.env.BASE_URL}brands/${slug}.png`

type State = 'wait' | 'due' | 'paid' | 'next'
interface Item { key: string; kind: 'debt' | 'bill'; id: string; name: string; brand?: string; nextMonth?: boolean; amount: number; day: number; days: number; state: State; tint: string; icon: string; note: string }

export default function Home({ go }: { go: (r: Route) => void }) {
  const { s, plan, actions } = useStore()
  const food = useLiving()
  const daily = useDaily()
  const [fixBal, setFixBal] = useState(false)
  const [open, setOpen] = useState<{ kind: 'debt' | 'bill'; id: string } | null>(null)
  const [showPaid, setShowPaid] = useState(false)
  const [showLater, setShowLater] = useState(false)
  const [tip, setTip] = useState(0)
  const [jump, setJump] = useState(0)
  const [done, setDone] = useState<{ name: string; amt: number; note: string } | null>(null)

  const month = monthKey()
  const [cFrom, cTo] = cycleRange(cycleOf(new Date()))
  const usedOf = (b: Bill) => s.txs.filter((t) => t.kind === 'expense' && t.cat === b.name && t.date >= cFrom && t.date <= cTo).reduce((a, t) => a + t.amount, 0)
  const monthNo = today().getMonth() + 1
  const me = s.actingAs
  const other = me === 'me' ? 'partner' : 'me'
  const masked = (d: Debt) => d.owner === other && d.visibility === 'total'
  const ownerName = (o: Debt['owner']) => (o === 'both' ? 'เราสองคน' : o === 'partner' ? s.partner.name : s.me.name)
  const label = (d: Debt) => (masked(d) ? `หนี้ส่วนตัวของ${ownerName(d.owner)}` : d.name)
  const paidSum = (src: 'debt' | 'recurring', id: string) => s.txs.filter((t) => t.source === src && t.refId === id && t.kind === 'expense' && t.date.startsWith(month)).reduce((a, t) => a + t.amount, 0)
  const line = (d: Debt) => plan.lines.find((l) => l.id === d.id)

  const debts = s.debts.filter(isOpen).filter((d) => !(d.owner === other && d.visibility === 'hidden'))
  const envelopes = s.bills.filter((b) => b.kind === 'envelope')
  const dueBills = s.bills.filter((b) => b.kind !== 'envelope' && billDueIn(b, monthNo))
  const laterBills = s.bills.filter((b) => b.kind !== 'envelope' && !billDueIn(b, monthNo))

  const items: Item[] = useMemo(() => {
    const out: Item[] = []
    for (const d of debts) {
      const paid = paidSum('debt', d.id)
      const fresh = !paid && startsNextCycle(d.since, d.dueDay)
      const soon = fresh && daysToNext(d.dueDay) <= SOON
      // บิลที่ใส่ไว้แล้วเป็นของเดือนนี้หรือเดือนหน้า ไม่ต้องรอบิล
      const wait = !fresh && statement(d) && (!d.billMonth || d.billMonth < month) && !paid
      const days = soon ? daysToNext(d.dueDay) : daysLeft(d.dueDay)
      const note = paid ? `จ่ายแล้ว ${baht(paid)}` : soon ? `${whenText(d.dueDay, days)} ${d.dueDay} ${MONTHS_SHORT[monthNo % 12]}` : fresh ? nextLabel(d.dueDay)
        : wait ? (d.billMin != null ? `รอบิลเดือนนี้ บิลก่อนขั้นต่ำ ${baht(d.billMin)}` : 'รอบิล แตะเพื่อใส่ยอดจากบิล')
        : whenText(d.dueDay, days) + (d.termsLeft ? ` เหลือ ${d.termsLeft} งวด` : '')
      out.push({ key: 'd' + d.id, kind: 'debt', id: d.id, name: label(d), amount: paid || (line(d)?.shouldPay ?? minPayment(d)), day: d.dueDay, days, nextMonth: soon, state: paid ? 'paid' : soon ? 'due' : fresh ? 'next' : wait ? 'wait' : 'due', tint: DEBT_TINT[d.kind], icon: DEBT_ICON[d.kind], note })
    }
    for (const b of dueBills) {
      const paid = paidSum('recurring', b.id)
      const days = daysLeft(b.dueDay)
      const how = b.mode === 'collect' ? `หาร ${b.friends.length + 1} คน ส่วนเรา ${baht(billOurs(b))}` : b.mode === 'payFriend' ? `โอนส่วนของเราให้${b.payTo ?? 'เพื่อน'}` : b.cycle === 'year' ? 'รายปี' : ''
      const fresh = !paid && startsNextCycle(b.since, b.dueDay)
      const soon = fresh && daysToNext(b.dueDay) <= SOON
      const bdays = soon ? daysToNext(b.dueDay) : days
      const note = paid ? `จ่ายแล้ว ${baht(paid)}` : soon ? [whenText(b.dueDay, bdays), how].filter(Boolean).join(' ') : fresh ? [nextLabel(b.dueDay), how].filter(Boolean).join(' ') : [brandOf(b.name) ? `วันที่ ${b.dueDay}` : '', whenText(b.dueDay, days), how].filter(Boolean).join(' ')
      out.push({ key: 'b' + b.id, kind: 'bill', id: b.id, name: b.name, brand: brandOf(b.name), amount: paid || billPay(b), day: b.dueDay, days: bdays, nextMonth: soon, state: paid ? 'paid' : soon ? 'due' : fresh ? 'next' : 'due', tint: b.kind === 'sub' ? 'var(--c-lilac)' : 'var(--c-mint)', icon: b.kind === 'sub' ? ICON.play : ICON.wifi, note })
    }
    return out
  }, [s, plan, month]) // eslint-disable-line react-hooks/exhaustive-deps

  const todo = items.filter((i) => i.state !== 'paid' && i.state !== 'next').sort((a, b) => a.days - b.days)
  const upcoming = items.filter((i) => i.state === 'next')
  const paid = items.filter((i) => i.state === 'paid')
  const collect = dueBills.filter((b) => b.mode === 'collect').map((b) => {
    const owe = b.friends.filter((f) => !friendPaid(b, f, month))
    return { b, owe, sum: owe.reduce((a, f) => a + f.share, 0) }
  }).filter((x) => x.owe.length > 0)

  const left = todo.reduce((a, i) => a + i.amount, 0)
  const paidAmt = paid.reduce((a, i) => a + i.amount, 0)
  const frac = left + paidAmt > 0 ? paidAmt / (left + paidAmt) : 0
  const debtTotal = s.debts.reduce((a, d) => a + d.balance, 0)
  const freed = paidFraction(s.debts)

  const urgent = todo.find((i) => i.state === 'due' && i.days <= 3)
  const waiting = todo.filter((i) => i.state === 'wait')
  const tips: [keyof typeof SEAMUS, string][] = [
    urgent ? ['alert', urgent.days < 0 ? `${urgent.name}เลยกำหนดแล้ว รีบจ่าย ${baht(urgent.amount)} นะ` : `${urgent.days === 0 ? 'วันนี้' : `อีก ${urgent.days} วัน`}ครบกำหนด${urgent.name} ควรจ่าย ${baht(urgent.amount)}`]
      : todo.length ? ['cozy', `เดือนนี้เหลือต้องจ่ายอีก ${todo.length} รายการ ไซมัสเรียงตามวันให้แล้ว`] : ['happy', 'เดือนนี้จ่ายครบทุกรายการแล้ว เก่งมาก'],
    waiting.length ? ['cozy', `มี ${waiting.length} ใบรอบิลเดือนนี้ เปิดแอปเจ้าหนี้ แล้วมาใส่ยอดนะ`] : ['happy', `จ่ายแล้ว ${Math.round(frac * 100)}% ของเดือนนี้`],
    collect.length ? ['cozy', `ยังไม่ได้เงินค่า${collect[0].b.name}จากเพื่อน ${collect[0].owe.length} คน`] : ['happy', `หนี้ทั้งหมดปลดไปแล้ว ${Math.round(freed * 100)}%`]
  ]
  const [mood, say] = jump && done ? (['happy', `จ่าย${done.name}แล้ว เก่งมาก`] as const) : tips[tip % tips.length]
  const hide = s.reminders.hideHome

  // เงินในมือเราสองคน = รายรับ − รายจ่าย ที่จดไว้ในรอบเงินเดือนนี้
  const cycleTxs = visibleTxs(s).filter((t) => t.date >= cFrom && t.date <= cTo)
  const inHand = cycleTxs.reduce((a, t) => a + (t.kind === 'income' ? t.amount : -t.amount), 0)
  const dueNow = todo.filter((i) => !i.nextMonth && i.day < 25)
  const dues = dueNow.reduce((a, i) => a + i.amount, 0)
  const envLeft = envelopes.reduce((a, b) => a + Math.max(0, b.amount - usedOf(b)), 0)
  const eat = Math.max(0, food.left)
  const rest = inHand - dues - envLeft - food.lumpUnpaid - eat
  const parts: { key: string; label: string; amt: number; color: string; go?: Route }[] = [
    { key: 'due', label: `ต้องจ่ายก่อนเงินเดือนรอบหน้า ${dueNow.length} รายการ`, amt: dues, color: 'var(--c-rose)' },
    ...(envelopes.length ? [{ key: 'env', label: `กันไว้${envelopes.map((b) => b.name).join(' ')}`, amt: envLeft, color: 'var(--c-sky)' }] : []),
    ...(food.lumpUnpaid > 0 ? [{ key: 'lump', label: `กันไว้ ${food.lumps.filter((l) => !l.paid).map((l) => l.name).join(' ')}`, amt: food.lumpUnpaid, color: 'var(--c-sand)', go: 'daily' as Route }] : []),
    { key: 'eat', label: `กินอยู่ วันนี้ใช้ได้ ${baht(Math.max(0, daily.canUse))}`, amt: eat, color: 'var(--c-butter)', go: 'daily' },
    { key: 'rest', label: rest >= 0 ? 'เหลือไว้เก็บฉุกเฉินหรือโปะหนี้' : 'เงินไม่พอตามแผน', amt: rest, color: rest >= 0 ? 'var(--clover)' : 'var(--tomato)', go: 'plan' },
  ]

  const quickPay = (i: Item) => {
    if (i.kind === 'debt') {
      const d = s.debts.find((x) => x.id === i.id)
      if (!d) return
      const a = Math.min(i.amount, d.balance)
      actions.payDebt(d.id, a)
      celebrate(i.name, a, d.balance - a <= 0.5 ? 'ปิดหนี้ก้อนนี้ได้แล้ว ไซมัสภูมิใจมาก' : `ก้อนนี้เหลือ ${baht(d.balance - a)} กดผิด ลบได้ที่หน้ารายรับจ่าย`)
    } else {
      actions.payBill(i.id)
      celebrate(i.name, i.amount, 'บันทึกเป็นรายจ่ายแล้ว กดผิด ลบได้ที่หน้ารายรับจ่าย')
    }
  }
  const celebrate = (name: string, amt: number, note: string) => { setOpen(null); setDone({ name, amt, note }); setJump((j) => j + 1) }
  const openDebt = open?.kind === 'debt' ? s.debts.find((d) => d.id === open.id) : undefined
  const openBill = open?.kind === 'bill' ? s.bills.find((b) => b.id === open.id) : undefined

  return (
    <div className="screen">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
        <h1 className="h1">กระเป๋ากระปุก <Clover size={22} /></h1>
        <button onClick={() => go('couple')} aria-label="เราสองคน ตั้งค่าและเชิญแฟน" style={{ display: 'flex', alignItems: 'center', height: 44, border: 0, background: 'transparent', cursor: 'pointer', padding: 0 }}>
          <Avatar ch={s.me.initial} bg="var(--c-sky)" />
          <Avatar ch={s.partner.joined ? s.partner.initial : '?'} bg={s.partner.joined ? 'var(--pig)' : 'var(--hair)'} style={{ marginLeft: -8 }} />
        </button>
      </div>

      <div style={{ position: 'relative', marginTop: 46, minHeight: 150, borderRadius: 28, backgroundColor: 'var(--c-mint)', backgroundImage: 'radial-gradient(var(--dot) 1.6px, transparent 1.8px)', backgroundSize: '14px 14px', padding: '18px 20px' }}>
        <div role="status" key={say} style={{ position: 'absolute', left: 20, top: -36, maxWidth: 'calc(100% - 170px)', padding: '7px 12px', borderRadius: '16px 16px 16px 4px', background: 'var(--surface)', boxShadow: '0 4px 14px rgba(74,52,40,.1)', fontSize: 12, lineHeight: 1.5, animation: 'fade .35s' }}>{say}</div>
        <svg aria-hidden="true" width="140" height="200" viewBox="0 0 140 200" style={{ position: 'absolute', right: 0, top: -40, pointerEvents: 'none', overflow: 'visible' }}>
          <g filter="url(#crayon)">
            <path className="tw" d={sparkPath(14, 22, 8)} style={{ fill: 'var(--spark)' }} />
            <path className="tw tw2" d={sparkPath(130, 70, 5)} style={{ fill: 'var(--spark)' }} />
            <path className="tw" d={sparkPath(112, 18, 4)} style={{ fill: 'var(--confetti-1)' }} />
            <rect x="4" y="64" width="7" height="12" rx="2" transform="rotate(22 7 70)" style={{ fill: 'var(--confetti-1)' }} />
          </g>
        </svg>
        <div style={{ position: 'relative', zIndex: 1, maxWidth: 'calc(100% - 110px)' }}>
          <div style={{ fontSize: 14 }}>เงินเราสองคนตอนนี้</div>
          <div className="fig" style={{ fontSize: 'clamp(32px, 10.5vw, 42px)', lineHeight: 1.15, whiteSpace: 'nowrap', color: inHand < 0 ? 'var(--tomato)' : 'var(--ink)' }}>{hide ? '฿ • • • • •' : (inHand < 0 ? '−' : '') + baht(Math.abs(inHand))}</div>
          <button onClick={() => setFixBal(true)} style={{ display: 'block', textAlign: 'left', border: 0, background: 'transparent', padding: '6px 0', cursor: 'pointer', fontSize: 12, color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3, font: 'inherit' }}>ปรับให้ตรงกับธนาคาร</button>
        </div>
        {!hide && (
          <div style={{ position: 'relative', zIndex: 2, marginTop: 16 }}>
            <div aria-hidden="true" style={{ display: 'flex', gap: 3, height: 12 }}>
              {parts.filter((p) => p.amt > 0).map((p) => <div key={p.key} style={{ flex: `${p.amt} 1 0`, borderRadius: 6, background: p.color, boxShadow: 'inset 0 0 0 1.5px rgba(74,52,40,.15)' }} />)}
            </div>
            <div style={{ marginTop: 8, borderRadius: 18, background: 'var(--surface)', padding: '4px 14px' }}>
              {parts.map((p, k) => {
                const body = <>
                  <span style={{ width: 12, height: 12, borderRadius: 6, background: p.color, flex: 'none', boxShadow: 'inset 0 0 0 1.5px rgba(74,52,40,.15)' }} />
                  <span style={{ flex: 1, textAlign: 'left' }}>{p.label}</span>
                  <span className="fig" style={{ fontSize: 17, color: p.amt < 0 ? 'var(--tomato)' : undefined }}>{(p.amt < 0 ? '−' : '') + baht(Math.abs(p.amt))}</span>
                  {p.go && <Icon d={ICON.chev} size={12} />}
                </>
                const st: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 44, fontSize: 14, borderTop: k ? '1px dashed var(--hair)' : 0, color: 'var(--ink)' }
                return p.go
                  ? <button key={p.key} onClick={() => go(p.go!)} style={{ ...st, border: 0, borderTop: st.borderTop, background: 'transparent', padding: 0, cursor: 'pointer', font: 'inherit' }}>{body}</button>
                  : <div key={p.key} style={st}>{body}</div>
              })}
            </div>
          </div>
        )}
        <button onClick={() => { setTip((t) => t + 1); setDone(null); setJump((j) => j + 1) }} aria-label="จิ้มน้องไซมัส" style={{ position: 'absolute', right: -6, top: -34, width: 120, height: 156, border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}>
          <img key={jump} className="mascot jump" src={SEAMUS[mood]} alt="" width={120} height={156} style={{ width: 120, height: 156, objectFit: 'contain', objectPosition: '50% 100%' }} />
        </button>
      </div>

      <div style={{ marginTop: 10 }}>
        <Shortcut tint="var(--c-sand)" label="หนี้ทั้งหมด" value={hide ? '•••' : baht(debtTotal)} sub={`ปลดแล้ว ${Math.round(freed * 100)}% ดูแผนปลดหนี้`} onClick={() => go('plan')} />
      </div>

      {cloudEnabled && !billsReady && <SetupNotice />}

      {items.length === 0 && collect.length === 0 ? (
        <div style={{ textAlign: 'center', marginTop: 32 }}>
          <p className="h2">ยังไม่มีอะไรต้องจ่าย</p>
          <p className="muted" style={{ fontSize: 14 }}>เพิ่มหนี้ หรือบิลประจำอย่างค่าเน็ต ค่าสตรีมมิ่ง แล้วไซมัสจะเรียงให้ทุกเดือน</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button className="btn" onClick={() => go('add-debt')}>เพิ่มหนี้</button>
            <button className="btn" onClick={() => go('add-bill')} style={{ background: 'var(--ink)' }}>เพิ่มบิลประจำ</button>
          </div>
        </div>
      ) : (
        <>
          {(() => {
            const rowOf = (i: Item) => <Row key={i.key} item={i} hide={hide} onClick={() => setOpen({ kind: i.kind, id: i.id })} onPay={i.state === 'due' ? () => quickPay(i) : undefined} />
            const late = todo.filter((i) => i.state === 'due' && i.days < 0)
            const now = todo.filter((i) => i.state === 'wait' || (i.state === 'due' && !i.nextMonth && i.day < 25 && i.days >= 0)).sort((x, y) => x.day - y.day)
            return <>
              {late.length > 0 && <Group title="เลยกำหนดแล้ว">{late.map(rowOf)}</Group>}
              {now.length > 0 && <Group title="ต้องจ่ายก่อนเงินเดือนรอบหน้า">{now.map(rowOf)}</Group>}
            </>
          })()}
          {collect.length > 0 && (
            <Group title="รอเก็บเงินเพื่อน">
              {collect.map(({ b, owe, sum }) => (
                <Row key={'c' + b.id} hide={hide} onClick={() => setOpen({ kind: 'bill', id: b.id })}
                  item={{ key: 'c' + b.id, kind: 'bill', id: b.id, brand: brandOf(b.name), name: `เก็บค่า ${b.name}`, amount: sum, day: 0, days: 0, state: 'due', tint: 'var(--pig)', icon: ICON.users, note: `ยังไม่ได้จาก ${owe.map((f) => f.name).join(' ')}` }} />
              ))}
            </Group>
          )}
          {envelopes.length > 0 && (
            <Group title="เงินกันไว้ใช้รอบนี้">
              {envelopes.map((b) => <Envelope key={b.id} b={b} used={usedOf(b)} onClick={() => setOpen({ kind: 'bill', id: b.id })} />)}
            </Group>
          )}
          {(() => {
            const rowOf = (i: Item) => <Row key={i.key} item={i} hide={hide} onClick={() => setOpen({ kind: i.kind, id: i.id })} onPay={i.state === 'due' ? () => quickPay(i) : undefined} />
            const after = todo.filter((i) => i.state === 'due' && i.days >= 0 && (i.day >= 25 || i.nextMonth)).sort((x, y) => x.day - y.day)
            const yearly = laterBills.map((b): Item => ({ key: 'l' + b.id, kind: 'bill', id: b.id, brand: brandOf(b.name), name: b.name, amount: billPay(b), day: b.dueDay, days: 99, state: 'due', tint: 'var(--hair)', icon: b.kind === 'sub' ? ICON.play : ICON.wifi, note: `จ่าย${MONTHS_LONG[(b.dueMonth ?? 1) - 1]} วันที่ ${b.dueDay}` }))
            const n = after.length + upcoming.length + yearly.length
            return (
              <div style={{ marginTop: 18 }}>
                {n > 0 && <Fold label={`จ่ายด้วยเงินเดือนรอบหน้า ${n} รายการ`} total={hide ? '' : baht(after.reduce((x, i) => x + i.amount, 0))} open={showLater} onToggle={() => setShowLater(!showLater)} />}
                {showLater && (
                  <div>
                    {after.map(rowOf)}
                    {upcoming.length > 0 && <Group title="เดือนหน้า">{upcoming.map(rowOf)}</Group>}
                    {yearly.length > 0 && <Group title="รายปี">{yearly.map(rowOf)}</Group>}
                  </div>
                )}
                {paid.length > 0 && <Fold label={`จ่ายแล้ว ${paid.length} รายการ`} total={hide ? '' : baht(paidAmt)} open={showPaid} onToggle={() => setShowPaid(!showPaid)} />}
                {showPaid && <div>{paid.map(rowOf)}</div>}
              </div>
            )
          })()}
        </>
      )}

      {openDebt && <DebtSheet d={openDebt} title={label(openDebt)} masked={masked(openDebt)} canDelete={openDebt.owner !== other} ownerName={ownerName(openDebt.owner)} month={month}
        paid={paidSum('debt', openDebt.id)} should={line(openDebt)?.shouldPay ?? minPayment(openDebt)} extra={line(openDebt)?.extra ?? 0}
        onClose={() => setOpen(null)} onPaid={celebrate} />}
      {openBill && <BillSheet b={openBill} used={usedOf(openBill)} month={month} due={billDueIn(openBill, monthNo)} paid={paidSum('recurring', openBill.id)} onClose={() => setOpen(null)} onPaid={celebrate} />}

      {fixBal && <FixBalance inHand={inHand} onClose={() => setFixBal(false)} onSave={(real) => {
        const diff = Math.round((real - inHand) * 100) / 100
        if (diff) actions.addTx({ kind: diff > 0 ? 'income' : 'expense', cat: 'อื่นๆ', amount: Math.abs(diff), note: diff > 0 ? 'ปรับยอดให้ตรงกับธนาคาร' : 'ใช้ไปแต่ไม่ได้จด (ปรับยอดให้ตรงกับธนาคาร)' })
        setFixBal(false)
      }} />}

      {done && (
        <Sheet title="จ่ายสำเร็จ" onClose={() => setDone(null)}>
          <div style={{ position: 'relative', textAlign: 'center' }}>
            <Confetti />
            <img className="cheer" src={SEAMUS.happy} alt="น้องไซมัสดีใจ ถือมือถือที่ขึ้นว่าชำระสำเร็จ" width={200} height={200} style={{ objectFit: 'contain', position: 'relative' }} />
            <div className="fig" style={{ fontSize: 24 }}>จ่าย{done.name}แล้ว</div>
            <div className="fig" style={{ fontSize: 42, color: 'var(--accent)', lineHeight: 1.2 }}>{baht(done.amt)}</div>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>{done.note}</p>
            <button className="btn" onClick={() => setDone(null)} style={{ marginTop: 16 }}>เยี่ยมเลย</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginTop: 18 }}>
      <h2 className="h2" style={{ fontSize: 18, margin: '0 0 2px' }}>{title}</h2>
      <div>{children}</div>
    </section>
  )
}

function DateTag({ i }: { i: Item }) {
  const late = i.state === 'due' && i.days < 0
  const wait = i.state === 'wait'
  const done = i.state === 'paid'
  const bg = late ? 'var(--c-rose)' : wait ? 'transparent' : i.tint
  return (
    <span aria-hidden="true" style={{ position: 'relative', width: 50, height: 54, flex: 'none', borderRadius: '16px 16px 16px 6px', background: bg, boxShadow: wait ? 'inset 0 0 0 2px var(--coin)' : 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: late ? 'var(--tomato)' : 'var(--ink)', opacity: done ? 0.55 : 1, transform: `rotate(${late ? -3 : 0}deg)` }}>
      {i.day > 0 ? <>
        <span style={{ fontFamily: 'var(--display)', fontSize: 23, lineHeight: 1 }}>{i.day}</span>
        <span style={{ fontSize: 10, marginTop: 2 }}>{late ? 'เลยกำหนด' : wait ? 'รอบิล' : i.days === 0 ? 'วันนี้' : i.days === 1 ? 'พรุ่งนี้' : 'วันที่'}</span>
      </> : <Icon d={i.icon} size={20} width={2} />}
      {done && <span style={{ position: 'absolute', right: -6, bottom: -6, width: 24, height: 24, borderRadius: 12, background: 'var(--accent)', color: 'var(--white)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 3px var(--bg)' }}><Icon d={ICON.check} size={13} width={3} /></span>}
    </span>
  )
}

function Sticker({ i, onMissing }: { i: Item; onMissing: () => void }) {
  const late = i.state === 'due' && i.days < 0
  return (
    <span style={{ position: 'relative', width: 56, height: 56, flex: 'none', marginLeft: -3, opacity: i.state === 'paid' ? 0.55 : 1 }}>
      <img src={brandSrc(i.brand!)} alt="" width={56} height={56} onError={onMissing} style={{ width: 56, height: 56, objectFit: 'contain' }} />
      <span aria-hidden="true" style={{ position: 'absolute', left: -2, bottom: -2, minWidth: 22, height: 22, padding: '0 5px', borderRadius: 11, background: i.day === 0 ? 'var(--pig)' : late ? 'var(--tomato)' : i.state === 'paid' ? 'var(--accent)' : 'var(--surface)', color: late || i.state === 'paid' ? 'var(--white)' : 'var(--ink)', boxShadow: '0 0 0 2px var(--bg)', fontFamily: 'var(--display)', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {i.state === 'paid' ? <Icon d={ICON.check} size={12} width={3} /> : i.day > 0 ? i.day : <Icon d={ICON.users} size={12} width={2.4} />}
      </span>
    </span>
  )
}

function Row({ item: it, onClick, hide, onPay }: { item: Item; onClick: () => void; hide: boolean; onPay?: () => void }) {
  const [missing, setMissing] = useState(false)
  const i = missing ? { ...it, brand: undefined } : it
  const late = i.state === 'due' && i.days < 0
  return (
    <div className="bill-row">
      <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, minWidth: 0, border: 0, background: 'transparent', padding: 0, cursor: 'pointer', textAlign: 'left', color: 'inherit', font: 'inherit' }}>
        {i.brand ? <Sticker i={i} onMissing={() => setMissing(true)} /> : <DateTag i={i} />}
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 600 }}>
            {!i.brand && <Icon d={i.icon} size={14} width={2} style={{ flex: 'none', opacity: 0.55 }} />}
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.name}</span>
          </span>
          <span style={{ display: 'block', fontSize: 12, color: late ? 'var(--tomato)' : 'var(--muted)', lineHeight: 1.45, marginTop: 1 }}>{i.note}</span>
        </span>
      </button>
      <span style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
        <span className="fig" style={{ fontSize: 19, color: i.state === 'paid' ? 'var(--muted)' : 'var(--ink)', textDecoration: i.state === 'paid' ? 'line-through' : 'none', textDecorationThickness: 1.5 }}>
          {hide ? '•••' : (i.state === 'wait' ? '~' : '') + baht(i.amount)}
        </span>
        {onPay && <button onClick={onPay} aria-label={`จ่าย${i.name}แล้ว`} style={{ minHeight: 34, padding: '0 14px', borderRadius: 17, border: 0, background: 'var(--accent)', color: 'var(--white)', fontSize: 13, fontWeight: 600, cursor: 'pointer', font: 'inherit' }}>จ่ายแล้ว</button>}
      </span>
    </div>
  )
}

/** เส้นเดือน: เหรียญปักตามวันครบกำหนด เห็นทันทีว่าช่วงไหนจ่ายหนัก */
function Shortcut({ tint, label, value, sub, onClick }: { tint: string; label: string; value: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: 76, padding: '12px 14px', border: 0, borderRadius: 22, background: tint, color: 'var(--ink)', cursor: 'pointer', font: 'inherit' }}>
      <div style={{ fontSize: 12 }}>{label}</div>
      <div className="fig" style={{ fontSize: 21, lineHeight: 1.25 }}>{value}</div>
      <div style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 2 }}>{sub}<Icon d={ICON.chev} size={12} /></div>
    </button>
  )
}

function Fold({ label, total, open, onToggle }: { label: string; total: string; open: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} aria-expanded={open} style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 6, minHeight: 48, border: 0, borderTop: '1px dashed var(--hair)', background: 'transparent', padding: 0, cursor: 'pointer', color: 'var(--muted)', fontSize: 14, font: 'inherit' }}>
      <span style={{ flex: 1, textAlign: 'left' }}>{label}</span>
      {total && <span className="fig">{total}</span>}
      <Icon d={ICON.chev} size={14} style={{ transform: `rotate(${open ? 90 : 0}deg)`, transition: 'transform .2s' }} />
    </button>
  )
}

const btn = (bg: string, fg: string): CSSProperties => ({ flex: 1, minHeight: 48, borderRadius: 24, border: 0, background: bg, color: fg, fontSize: 15, fontWeight: 600, cursor: 'pointer', padding: '0 14px' })

function FixBalance({ inHand, onClose, onSave }: { inHand: number; onClose: () => void; onSave: (n: number) => void }) {
  const [v, setV] = useState('')
  const n = Number(v)
  const diff = v === '' ? 0 : n - inHand
  return (
    <Sheet title="ปรับยอดให้ตรงกับธนาคาร" onClose={onClose}>
      <p style={{ fontSize: 14, margin: '0 0 6px' }}>เปิดแอปธนาคารของทั้งสองคน แล้วใส่ยอดรวมกัน ในแอปตอนนี้คิดได้ <span className="fig">{baht(inHand)}</span></p>
      <NumInput label="เงินในธนาคารรวมกันจริง" value={v} onChange={setV} />
      {v !== '' && diff !== 0 && <p className="small" style={{ margin: '10px 0 0' }}>{diff < 0 ? `น้อยกว่าในแอป ${baht(-diff)} จะจดเป็นรายจ่ายที่ลืมจด` : `มากกว่าในแอป ${baht(diff)} จะจดเป็นรายรับเพิ่ม`}</p>}
      <button className="btn" disabled={v === '' || !(n >= 0)} onClick={() => onSave(n)} style={{ marginTop: 14, width: '100%' }}>บันทึกยอด</button>
    </Sheet>
  )
}

function NumInput({ label, value, onChange, suffix = '฿' }: { label: string; value: string; onChange: (v: string) => void; suffix?: string }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 56, borderBottom: '1px solid var(--hair)' }}>
      <span style={{ fontSize: 14 }}>{label}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, height: 44, padding: '0 12px', borderRadius: 14, background: 'var(--bg)' }}>
        {suffix === '฿' && <span className="fig" aria-hidden="true">฿</span>}
        <input type="number" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} style={{ width: 96, border: 0, background: 'transparent', textAlign: 'right', fontFamily: 'var(--display)', fontSize: 18, color: 'var(--ink)', outline: 'none' }} />
        {suffix !== '฿' && <span style={{ fontSize: 13 }}>{suffix}</span>}
      </span>
    </label>
  )
}

function OtherAmount({ onPay, label = 'จ่ายจำนวนอื่น' }: { onPay: (n: number) => void; label?: string }) {
  const [on, setOn] = useState(false)
  const [v, setV] = useState('')
  if (!on) return <button onClick={() => setOn(true)} style={{ ...btn('transparent', 'var(--accent)'), flex: 'none', width: '100%', minHeight: 44, textDecoration: 'underline', textUnderlineOffset: 3 }}>{label}</button>
  const n = Number(v)
  return (
    <div style={{ marginTop: 6 }}>
      <NumInput label="จ่ายไป" value={v} onChange={setV} />
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button onClick={() => setOn(false)} style={btn('var(--hair)', 'var(--ink)')}>ยกเลิก</button>
        <button disabled={!(n > 0)} onClick={() => onPay(n)} style={{ ...btn('var(--accent)', 'var(--white)'), opacity: n > 0 ? 1 : 0.5 }}>บันทึกการจ่าย</button>
      </div>
    </div>
  )
}

function ConfirmDelete({ what, note, onDelete }: { what: string; note: string; onDelete: () => void }) {
  const [ask, setAsk] = useState(false)
  if (!ask) return <button onClick={() => setAsk(true)} style={{ ...btn('transparent', 'var(--tomato)'), flex: 'none', width: '100%', minHeight: 44, marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icon d={ICON.trash} size={16} />ลบ{what}</button>
  return (
    <div style={{ marginTop: 12, padding: 14, borderRadius: 18, background: 'var(--bg)' }}>
      <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.55 }}>{note} ลบแล้วกู้คืนไม่ได้</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => setAsk(false)} style={btn('var(--hair)', 'var(--ink)')}>เก็บไว้</button>
        <button onClick={onDelete} style={btn('var(--tomato)', 'var(--white)')}>ลบ{what}</button>
      </div>
    </div>
  )
}

function DebtSheet({ d, title, masked, canDelete, ownerName, month, paid, should, extra, onClose, onPaid }: {
  d: Debt; title: string; masked: boolean; canDelete: boolean; ownerName: string; month: string; paid: number; should: number; extra: number
  onClose: () => void; onPaid: (name: string, amt: number, note: string) => void
}) {
  const { actions } = useStore()
  const st = statement(d)
  const waiting = st && (!d.billMonth || d.billMonth < month)
  const [bill, setBill] = useState({ balance: String(d.balance), min: '', day: String(d.dueDay) })
  const pay = (amt: number) => {
    const a = Math.min(amt, d.balance)
    if (a <= 0) return
    actions.payDebt(d.id, a)
    const left = d.balance - a
    onPaid(title, a, left <= 0.5 ? 'ปิดหนี้ก้อนนี้ได้แล้ว ไซมัสภูมิใจมาก' : `ก้อนนี้เหลือ ${baht(left)}`)
  }
  const saveBill = () => {
    const balance = Number(bill.balance), min = Number(bill.min), day = Math.round(Number(bill.day))
    if (!(balance >= 0) || !(min >= 0) || bill.min === '' || !(day >= 1 && day <= 31)) return
    actions.updateDebt(d.id, { billMin: min, billMonth: billMonthFor(day), dueDay: day })
    if (balance !== d.balance) actions.setDebtBalance(d.id, balance)
    actions.say(`ใส่บิล${d.name}เดือนนี้แล้ว`)
  }

  if (masked) return (
    <Sheet title={title} onClose={onClose}>
      <p className="fig" style={{ fontSize: 32, margin: '4px 0' }}>{baht(d.balance)}</p>
      <p className="muted" style={{ fontSize: 14 }}>{ownerName}ตั้งให้เห็นแค่ยอดรวมของหนี้ก้อนนี้</p>
    </Sheet>
  )

  return (
    <Sheet title={title} onClose={onClose}>
      <p className="muted" style={{ fontSize: 13, margin: '0 0 8px' }}>ของ{ownerName} {st ? 'ยอดตามบิลทุกเดือน' : 'ผ่อนเท่ากันทุกเดือน'}</p>
      <EditText label="ชื่อ" value={d.name} onSave={(v) => actions.updateDebt(d.id, { name: v })} />

      {waiting ? (
        <div style={{ padding: '4px 14px 14px', borderRadius: 18, background: 'var(--c-butter)' }}>
          <p style={{ fontSize: 14, fontWeight: 600, margin: '10px 0 2px' }}>ใส่บิลเดือนนี้</p>
          <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>ดูในแอปหรือใบแจ้งยอดของเจ้าหนี้ ไม่ต้องรู้ดอกเบี้ย</p>
          <NumInput label="ยอดค้างทั้งหมด" value={bill.balance} onChange={(v) => setBill({ ...bill, balance: v })} />
          <NumInput label="ยอดขั้นต่ำ" value={bill.min} onChange={(v) => setBill({ ...bill, min: v })} />
          <NumInput label="ครบกำหนดวันที่" value={bill.day} onChange={(v) => setBill({ ...bill, day: v })} suffix="ของเดือน" />
          <button onClick={saveBill} disabled={bill.min === ''} style={{ ...btn('var(--ink)', 'var(--white)'), width: '100%', marginTop: 12, opacity: bill.min === '' ? 0.5 : 1 }}>บันทึกบิลเดือนนี้</button>
        </div>
      ) : (
        <div>
          {st && <EditField label="ยอดขั้นต่ำตามบิล" value={d.billMin ?? minPayment(d)} onSave={(n) => actions.updateDebt(d.id, { billMin: n })} />}
          {!st && <EditField label="ค่างวดต่อเดือน" value={d.installment ?? 0} onSave={(n) => actions.updateDebt(d.id, { installment: n })} />}
          <EditField label={st ? 'ยอดค้างทั้งหมด' : 'เงินต้นคงเหลือ'} value={d.balance} onSave={(n) => actions.setDebtBalance(d.id, n)} />
          {!st && <EditField label="เหลืออีก" value={d.termsLeft ?? 0} prefix="" suffix="งวด" onSave={(n) => actions.updateDebt(d.id, { termsLeft: Math.round(n) || undefined })} />}
          <EditField label="ครบกำหนดวันที่" value={d.dueDay} prefix="" min={1} max={31} onSave={(n) => actions.updateDebt(d.id, { dueDay: Math.round(n) })} />
        </div>
      )}
      <EditField label="ดอกเบี้ยต่อปี" help="ไม่บังคับ ถ้ารู้ ไซมัสจะแนะนำได้ว่าควรโปะก้อนไหนก่อน" value={d.ratePct} prefix="" suffix="%" max={100} divider={false} onSave={(n) => actions.updateDebt(d.id, { ratePct: n })} />

      <div style={{ marginTop: 14 }}>
        {paid > 0 && <p style={{ fontSize: 14, margin: '0 0 8px' }}>เดือนนี้จ่ายแล้ว <span className="fig">{baht(paid)}</span></p>}
        {paid === 0 && !waiting && (
          <>
            {extra > 0 && <p className="small muted" style={{ margin: '0 0 8px' }}>ขั้นต่ำ {baht(should - extra)} บวกโปะเพิ่มตามแผน {baht(extra)}</p>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => pay(should)} style={btn('var(--accent)', 'var(--white)')}>จ่ายแล้ว {baht(Math.min(should, d.balance))}</button>
              {st && d.balance > should && <button onClick={() => pay(d.balance)} style={{ ...btn('var(--accent-soft)', 'var(--accent)'), flex: 'none' }}>จ่ายเต็ม {baht(d.balance)}</button>}
            </div>
          </>
        )}
        {!waiting && <OtherAmount onPay={pay} label={paid > 0 ? 'จ่ายเพิ่มอีก' : 'จ่ายจำนวนอื่น'} />}
      </div>
      {canDelete && <ConfirmDelete what="หนี้ก้อนนี้" note="หนี้ก้อนนี้จะหายจากทั้งสองเครื่อง รายการจ่ายที่จดไว้ในรายรับจ่ายยังอยู่" onDelete={() => { actions.deleteDebt(d.id); onClose() }} />}
    </Sheet>
  )
}

function BillSheet({ b, used, month, due, paid, onClose, onPaid }: { b: Bill; used: number; month: string; due: boolean; paid: number; onClose: () => void; onPaid: (name: string, amt: number, note: string) => void }) {
  const { actions } = useStore()
  const [friend, setFriend] = useState('')
  const got = b.collected[month] ?? []
  const setFriends = (friends: Bill['friends']) => actions.updateBill(b.id, { friends })
  const resplit = () => { const sh = equalShare(b.amount, b.friends.length); setFriends(b.friends.map((f) => ({ ...f, share: sh }))) }
  const addFriend = () => {
    const name = friend.trim()
    if (!name) return
    setFriends([...b.friends, { id: uid(), name, share: equalShare(b.amount, b.friends.length + 1) }])
    setFriend('')
  }
  const pay = () => {
    actions.payBill(b.id)
    onPaid(b.name, billPay(b), b.mode === 'collect' ? `อย่าลืมเก็บจากเพื่อน ${b.friends.length} คน ไซมัสจดไว้ให้แล้ว` : b.mode === 'payFriend' ? `โอนให้${b.payTo ?? 'เพื่อน'}เรียบร้อย` : 'บันทึกเป็นรายจ่ายให้แล้ว')
  }

  return (
    <Sheet title={b.name} onClose={onClose}>
      {brandOf(b.name) && <BigSticker slug={brandOf(b.name)!} />}
      <p className="muted" style={{ fontSize: 13, margin: '0 0 8px' }}>
        {b.kind === 'sub' ? 'ค่าสมาชิก' : b.kind === 'envelope' ? 'กันเงินไว้ทยอยใช้ จดรายจ่ายหมวดนี้ตามใช้จริง' : 'บิลประจำ'} {b.cycle === 'year' ? `รายปี จ่าย${MONTHS_LONG[(b.dueMonth ?? 1) - 1]}` : 'รายเดือน'}
        {b.mode === 'collect' ? ' เราจ่ายเต็มแล้วเก็บเพื่อน' : b.mode === 'payFriend' ? ` โอนส่วนของเราให้${b.payTo ?? 'เพื่อน'}` : ''}
      </p>
      <EditText label="ชื่อ" value={b.name} onSave={(v) => actions.updateBill(b.id, { name: v })} />
      <EditField label={b.kind === 'envelope' ? 'กันไว้ต่อรอบ' : 'ราคาเต็มต่อรอบ'} value={b.amount} onSave={(n) => actions.updateBill(b.id, { amount: n })} />
      {b.mode === 'payFriend' && <EditField label={`ส่วนของเราที่โอนให้${b.payTo ?? 'เพื่อน'}`} value={b.myShare ?? 0} onSave={(n) => actions.updateBill(b.id, { myShare: n })} />}
      <EditField label="ครบกำหนดวันที่" value={b.dueDay} prefix="" min={1} max={31} divider={b.mode === 'collect'} onSave={(n) => actions.updateBill(b.id, { dueDay: Math.round(n) })} />

      {b.mode === 'collect' && (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <h3 style={{ fontSize: 14, margin: 0 }}>เพื่อนที่หารด้วย</h3>
            <span className="small muted">ส่วนของเรา {baht(billOurs(b))}</span>
          </div>
          <p className="small muted" style={{ margin: '2px 0 4px' }}>เปิดสวิตช์เมื่อเพื่อนคืนเงินเดือนนี้แล้ว ไซมัสจะจดเป็นรายรับให้</p>
          {b.friends.map((f) => {
            const pre = !!f.paidUntil && f.paidUntil >= month
            const [py, pm] = (f.paidUntil ?? '').split('-').map(Number)
            return (
              <div key={f.id} style={{ borderBottom: '1px solid var(--hair)', paddingBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {pre ? <span aria-label="จ่ายล่วงหน้าแล้ว" style={{ width: 52, height: 32, flex: 'none', borderRadius: 16, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={ICON.check} size={16} width={2.6} /></span>
                    : <Switch on={got.includes(f.id)} onChange={(on) => actions.collectBill(b.id, f.id, on)} label={`${f.name}คืนเงินเดือนนี้แล้ว`} />}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <EditField label={f.name} divider={false} help={pre ? `จ่ายล่วงหน้าถึง ${MONTHS_SHORT[pm - 1]} ${py + 543}` : got.includes(f.id) ? 'คืนแล้ว' : 'ยังไม่คืน'} value={f.share} onSave={(n) => setFriends(b.friends.map((x) => (x.id === f.id ? { ...x, share: n } : x)))} onDelete={() => setFriends(b.friends.filter((x) => x.id !== f.id))} />
                  </div>
                </div>
                <Prepay b={b} f={f} pre={pre} />
              </div>
            )
          })}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input className="field" value={friend} onChange={(e) => setFriend(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addFriend() }} placeholder="ชื่อเพื่อนที่หารเพิ่ม" aria-label="ชื่อเพื่อนที่หารเพิ่ม" style={{ flex: 1, minWidth: 0, background: 'var(--bg)' }} />
            <button onClick={addFriend} disabled={!friend.trim()} style={{ ...btn('var(--ink)', 'var(--white)'), flex: 'none', opacity: friend.trim() ? 1 : 0.5 }}>เพิ่ม</button>
          </div>
          {b.friends.length > 0 && <button onClick={resplit} style={{ ...btn('transparent', 'var(--accent)'), flex: 'none', width: '100%', minHeight: 44, textDecoration: 'underline', textUnderlineOffset: 3 }}>หารเท่ากันใหม่ {b.friends.length + 1} คน</button>}
        </div>
      )}

      {b.kind === 'envelope' && <SpendFromEnvelope b={b} used={used} />}
      {due && b.kind !== 'envelope' && (
        <div style={{ marginTop: 14 }}>
          {paid > 0 ? <p style={{ fontSize: 14, margin: 0 }}>รอบนี้จ่ายแล้ว <span className="fig">{baht(paid)}</span></p>
            : <button onClick={pay} style={{ ...btn('var(--accent)', 'var(--white)'), width: '100%' }}>{b.mode === 'payFriend' ? `โอนให้${b.payTo ?? 'เพื่อน'}แล้ว` : 'จ่ายแล้ว'} {baht(billPay(b))}</button>}
        </div>
      )}
      <ConfirmDelete what="บิลนี้" note="บิลนี้จะหายจากทั้งสองเครื่อง รายการที่จดไว้ในรายรับจ่ายยังอยู่" onDelete={() => { actions.deleteBill(b.id); onClose() }} />
    </Sheet>
  )
}

function Prepay({ b, f, pre }: { b: Bill; f: Bill['friends'][number]; pre: boolean }) {
  const { actions } = useStore()
  const unit = b.cycle === 'year' ? 'ปี' : 'เดือน'
  const [on, setOn] = useState(false)
  const [n, setN] = useState(b.cycle === 'year' ? '1' : '12')
  const [amt, setAmt] = useState('')
  const months = Math.max(0, Math.round(Number(n) || 0))
  const total = amt === '' ? months * f.share : Number(amt)
  const link: CSSProperties = { border: 0, background: 'transparent', color: 'var(--accent)', fontSize: 13, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer', minHeight: 36, padding: '0 8px 0 0' }
  if (!on) return (
    <div style={{ paddingLeft: 62 }}>
      <button onClick={() => setOn(true)} style={link}>{pre ? 'จ่ายล่วงหน้าเพิ่ม' : 'จ่ายล่วงหน้าหลายรอบ'}</button>
      {pre && <button onClick={() => actions.clearPrepay(b.id, f.id)} style={{ ...link, color: 'var(--muted)' }}>ยกเลิกจ่ายล่วงหน้า</button>}
    </div>
  )
  return (
    <div style={{ margin: '4px 0 8px', padding: '4px 12px 12px', borderRadius: 16, background: 'var(--bg)' }}>
      <NumInput label={`${f.name}จ่ายล่วงหน้ากี่${unit}`} value={n} onChange={setN} suffix={unit} />
      <NumInput label="ได้เงินมา" value={amt === '' ? String(months * f.share) : amt} onChange={setAmt} />
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button onClick={() => setOn(false)} style={btn('var(--hair)', 'var(--ink)')}>ยกเลิก</button>
        <button disabled={months < 1} onClick={() => { actions.prepayFriend(b.id, f.id, months, total); setOn(false) }} style={{ ...btn('var(--accent)', 'var(--white)'), opacity: months < 1 ? 0.5 : 1 }}>บันทึก</button>
      </div>
    </div>
  )
}

function Envelope({ b, used, onClick }: { b: Bill; used: number; onClick: () => void }) {
  const left = b.amount - used
  const frac = b.amount > 0 ? Math.min(1, used / b.amount) : 0
  return (
    <button className="bill-row" onClick={onClick}>
      <span aria-hidden="true" style={{ width: 50, height: 54, flex: 'none', borderRadius: '16px 16px 16px 6px', background: 'var(--c-sand)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={ICON.wallet} size={20} width={2} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 600 }}>{b.name}</span>
        <span style={{ display: 'block', height: 8, borderRadius: 4, background: 'var(--hair)', margin: '6px 0 4px', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${frac * 100}%`, borderRadius: 4, background: left < 0 ? 'var(--tomato)' : 'var(--clover)' }} />
        </span>
        <span style={{ display: 'block', fontSize: 12, color: left < 0 ? 'var(--tomato)' : 'var(--muted)' }}>ใช้ไป {baht(used)} จาก {baht(b.amount)}</span>
      </span>
      <span style={{ textAlign: 'right', flex: 'none' }}>
        <span className="small muted" style={{ display: 'block', fontSize: 11 }}>{left < 0 ? 'เกินไป' : 'เหลือ'}</span>
        <span className="fig" style={{ fontSize: 18, color: left < 0 ? 'var(--tomato)' : 'var(--ink)' }}>{baht(Math.abs(left))}</span>
      </span>
    </button>
  )
}

/** จดรายจ่ายจากเงินที่กันไว้ เช่น เติมน้ำมัน */
function SpendFromEnvelope({ b, used }: { b: Bill; used: number }) {
  const { actions } = useStore()
  const [v, setV] = useState('')
  const n = Number(v)
  return (
    <div style={{ marginTop: 14, padding: '4px 14px 14px', borderRadius: 18, background: 'var(--bg)' }}>
      <p style={{ fontSize: 14, margin: '10px 0 0' }}>รอบนี้ใช้ไป <span className="fig">{baht(used)}</span> เหลือ <span className="fig">{baht(b.amount - used)}</span></p>
      <NumInput label={`จด${b.name}ที่ใช้วันนี้`} value={v} onChange={setV} />
      <button disabled={!(n > 0)} onClick={() => { actions.addTx({ kind: 'expense', cat: b.name, amount: n, note: b.name }); setV('') }} style={{ ...btn('var(--accent)', 'var(--white)'), width: '100%', marginTop: 10, opacity: n > 0 ? 1 : 0.5 }}>จดรายจ่าย {n > 0 ? baht(n) : ''}</button>
    </div>
  )
}

function BigSticker({ slug }: { slug: string }) {
  const [bad, setBad] = useState(false)
  if (bad) return null
  return <img className="cheer" src={brandSrc(slug)} alt="" width={132} height={132} onError={() => setBad(true)} style={{ display: 'block', margin: '-6px auto 4px', width: 132, height: 132, objectFit: 'contain' }} />
}

export function Avatar({ ch, bg, style, size = 34 }: { ch: string; bg: string; style?: CSSProperties; size?: number }) {
  return <span aria-hidden="true" style={{ width: size, height: size, borderRadius: size / 2, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--display)', fontSize: size * 0.44, boxShadow: '0 0 0 3px var(--bg)', ...style }}>{ch}</span>
}

import { useMemo, useState, type CSSProperties } from 'react'
import { baht, useStore } from '../store/store'
import { billDueIn, billMonthly, billOurs, cycleOf, cycleRange, projectPlan, addMonths, type ProjMonth, type Windfall } from '../logic/money'
import { MONTHS_LONG, MONTHS_SHORT } from '../logic/dates'
import { Clover, EditField, Header, Icon, ICON, SEAMUS, Seg } from '../components/ui'
import type { Route } from '../components/nav'

const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10))
const short = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${MONTHS_SHORT[m - 1]} ${(y + 543) % 100}` }
const long = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${MONTHS_LONG[m - 1]} ${y + 543}` }

/** แผนปลดหนี้: คิดใหม่ทุกครั้งจากหนี้ บิล และรายได้ที่อยู่ในแอป */
export default function Plan({ go }: { go: (r: Route) => void }) {
  const { s, actions } = useStore()
  const [open, setOpen] = useState<string | null>(null)
  const r = s.rules
  const living = r.living ?? 8000
  const deductions = r.deductions ?? 0
  const target = r.emergencyTarget ?? 3000
  const windfalls = r.windfalls ?? []
  const expectedOt = r.expectedOt ?? 0
  const gross = s.incomes.me + s.incomes.partner
  const other = s.actingAs === 'me' ? 'partner' : 'me'
  const start = cycleOf(new Date())

  const proj = useMemo(() => {
    const [from, to] = cycleRange(start)
    const inCycle = (d: string) => d >= from && d <= to
    const paidDebts = new Set(s.txs.filter((t) => t.source === 'debt' && t.kind === 'expense' && inCycle(t.date)).map((t) => t.refId!))
    const paidBills = new Set(s.txs.filter((t) => t.source === 'recurring' && t.kind === 'expense' && inCycle(t.date)).map((t) => t.refId!))
    const saved = s.goals.find((g) => g.emergency)?.saved ?? 0
    // OT และเงินพิเศษที่จดในรายรับจ่ายรอบนี้ (ไม่นับเงินเดือน และเงินที่เพื่อนคืนค่าบิล)
    const extras = s.txs.filter((t) => t.kind === 'income' && inCycle(t.date) && t.cat !== 'เงินเดือน' && (t.source === 'manual' || t.source === 'bonus'))
    const extraFirst = extras.reduce((a, t) => a + t.amount, 0)
    // หนี้และบิลที่จ่ายไปแล้วในรอบนี้ ใช้เงินจากเงินเดือนรอบเดียวกัน
    const incomeFirst = s.txs.filter((t) => t.kind === 'income' && inCycle(t.date) && t.cat === 'เงินเดือน').reduce((a, t) => a + t.amount, 0)
    const spentFirst = s.txs.filter((t) => t.kind === 'expense' && inCycle(t.date) && (t.source === 'debt' || t.source === 'recurring' || t.cat === 'จ่ายหนี้')).reduce((a, t) => a + t.amount, 0)
    // โบนัสที่จดผ่านหน้าเงินพิเศษเข้าแล้ว ไม่ต้องนับเงินพิเศษที่วางแผนไว้ของรอบนี้ซ้ำ
    const gotBonus = extras.some((t) => t.source === 'bonus')
    const wfs = gotBonus ? windfalls.filter((w) => w.month !== start) : windfalls
    return { extraFirst, ...projectPlan({
      debts: s.debts.filter((d) => !(d.owner === other && d.visibility === 'hidden')), bills: s.bills, income: gross - deductions, living,
      emergencyTarget: target, emergencySaved: saved, windfalls: wfs, method: r.method, start, paidDebts, paidBills, extraFirst, monthlyExtra: expectedOt, spentFirst, incomeFirst
    }) }
  }, [s.debts, s.bills, s.txs, s.goals, gross, deductions, living, target, windfalls, expectedOt, r.method, start, other])

  const last = proj.months.at(-1)
  const max = Math.max(1, ...proj.months.map((m) => m.balance + m.mins + m.extra))
  const shortMonths = proj.months.filter((m) => m.short > 0)
  const billsMonthly = Math.round(s.bills.reduce((a, b) => a + billMonthly(b), 0))
  const setWindfalls = (w: Windfall[]) => actions.setRules({ windfalls: w })
  const byAmount = [...s.bills].sort((a, b) => billMonthly(b) - billMonthly(a))
  const family = byAmount.filter((b) => FAMILY.test(b.name))
  const others = byAmount.filter((b) => !FAMILY.test(b.name))
  const fundNow = proj.months[0]?.fund ?? 0
  const emGoal = s.goals.find((g) => g.emergency)
  const surplus = Math.round(gross - deductions + expectedOt - billsMonthly - living)
  const fundMax = Math.max(0, ...proj.months.slice(0, -1).map((m) => m.fund))

  return (
    <div className="screen">
      <Header back={() => go('home')} title="แผนปลดหนี้" />

      <div style={{ position: 'relative', marginTop: 8, padding: '18px 20px', minHeight: 150, borderRadius: 28, backgroundColor: 'var(--c-mint)', backgroundImage: 'radial-gradient(var(--dot) 1.6px, transparent 1.8px)', backgroundSize: '14px 14px' }}>
        <div style={{ position: 'relative', zIndex: 1, maxWidth: 'calc(100% - 120px)' }}>
          {proj.done && last ? (
            <>
              <div className="small muted" style={{ fontSize: 13 }}>ถ้าทำตามแผนนี้ ปลดหนี้หมด</div>
              <div className="fig" style={{ fontSize: 'clamp(28px, 9vw, 36px)', lineHeight: 1.2 }}>{long(last.month)}</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>อีก {proj.months.length} เดือน ดอกเบี้ยรวมราว {baht(proj.interest)}</div>
            </>
          ) : (
            <>
              <div className="small muted" style={{ fontSize: 13 }}>ตอนนี้</div>
              <div className="fig" style={{ fontSize: 26, lineHeight: 1.25 }}>{proj.months.length ? 'ยังปลดไม่หมดใน 10 ปี' : 'ไม่มีหนี้ค้างแล้ว'}</div>
              {proj.months.length > 0 && <div style={{ fontSize: 13, marginTop: 4 }}>ลองลดค่ากินอยู่ หรือดูว่ามีเดือนไหนเงินไม่พอ</div>}
            </>
          )}
        </div>
        <img className="mascot" src={SEAMUS.happy} alt="" width={130} height={160} style={{ position: 'absolute', right: -4, bottom: 0, width: 130, height: 160, objectFit: 'contain', objectPosition: '50% 100%' }} />
      </div>

      {proj.done && last && emGoal && emGoal.target > last.fund && (
        <div style={{ marginTop: 12, padding: '14px 16px', borderRadius: 22, background: 'var(--c-sky)' }}>
          <div className="small" style={{ fontSize: 13 }}>หลังปลดหนี้ ย้ายเงินที่เคยจ่ายหนี้มาเก็บแทน เงินฉุกเฉินครบเป้า</div>
          <div className="fig" style={{ fontSize: 26, lineHeight: 1.3 }}>{surplus > 0 ? long(addMonths(last.month, Math.ceil((emGoal.target - last.fund) / surplus))) : 'ยังเก็บไม่ได้'}</div>
          <div style={{ fontSize: 13, lineHeight: 1.5 }}>{surplus > 0 ? `เก็บเดือนละ ${baht(surplus)} อีกราว ${Math.ceil((emGoal.target - last.fund) / surplus)} เดือนหลังปลดหนี้` : 'รายได้ไม่พอเหลือเก็บ'}</div>
          <div style={{ marginTop: 6, padding: '0 12px', borderRadius: 16, background: 'var(--surface)' }}>
            <EditField label="เป้าเงินฉุกเฉิน" help="เงินเดือนคนละ 6 เดือน" value={emGoal.target} divider={false} onSave={(n) => actions.updateGoal(emGoal.id, { target: n })} />
          </div>
        </div>
      )}

      {shortMonths.length > 0 && (
        <div role="alert" style={{ marginTop: 12, padding: '12px 14px', borderRadius: 18, background: 'var(--c-rose)', fontSize: 14, lineHeight: 1.55 }}>
          เงินไม่พอจ่าย {shortMonths.length} เดือน คือ {shortMonths.map((m) => `${short(m.month)} ขาด ${baht(m.short)}`).join(' ')} ลองลดค่ากินอยู่ เพิ่มรายได้ หรือขอเจ้าหนี้ลดค่างวด
        </div>
      )}

      {proj.months.length > 0 && fundMax > 0 && (
        <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 18, background: 'var(--c-butter)', fontSize: 14, lineHeight: 1.55 }}>
          <b>เงินฉุกเฉินเก็บไว้ ไม่เอาไปโปะ</b> มีอยู่ {baht(fundNow)} ตั้งแต่เดือนนี้ และขึ้นเป็น {baht(fundMax)} ระหว่างทาง ใช้เฉพาะตอนมีเรื่องด่วนจริง ถ้าใช้ไป เดือนถัดไปแผนจะเติมคืนก่อนแล้วค่อยโปะต่อ ปลดหนี้หมดแล้วเงินก้อนนี้ยังอยู่ครบ
        </div>
      )}

      {proj.months.length > 0 && <BalanceBars months={proj.months} max={max} />}

      <h2 className="h2" style={{ fontSize: 18, margin: '20px 0 4px' }}>ตัวเลขที่ใช้คิด</h2>
      <p className="small muted" style={{ margin: '0 0 8px' }}>หนี้ บิลประจำ และรายได้ ดึงจากแอปเอง แก้ที่ไหนในแอป แผนก็เปลี่ยนตามทันที</p>
      <div className="group" style={{ padding: '0 16px' }}>
        <button onClick={() => go('couple')} style={rowBtn}>
          <span>รายได้สองคน<span className="small muted" style={{ display: 'block' }}>แก้ที่หน้าเราสองคน</span></span>
          <span className="fig" style={{ fontSize: 18 }}>{baht(gross)}</span>
        </button>
        <EditField label="OT ที่คาดว่าจะได้ต่อเดือน" help="ใส่ 0 ไว้ปลอดภัยสุด ได้จริงแล้วจดในรายรับจ่าย แผนจะนับเอง" value={expectedOt} onSave={(n) => actions.setRules({ expectedOt: n })} />
        {proj.extraFirst > 0 && (
          <div style={{ ...rowBtn, cursor: 'default' }}>
            <span>OT และเงินพิเศษรอบนี้<span className="small muted" style={{ display: 'block' }}>จดในรายรับจ่ายแล้ว นับเป็นเงินโปะเดือนนี้</span></span>
            <span className="fig" style={{ fontSize: 18 }}>{baht(proj.extraFirst)}</span>
          </div>
        )}
        <EditField label="หักประกันสังคม ภาษี" help="ใส่ 0 ถ้าเงินเดือนที่ใส่ไว้เป็นยอดที่เข้าจริงแล้ว" value={deductions} onSave={(n) => actions.setRules({ deductions: n })} />
        <EditField label="กินอยู่ต่อเดือน" help={`รวมค่าน้ำไฟ ประมาณวันละ ${baht(Math.round(living / 30))} สำหรับสองคน`} value={living} onSave={(n) => actions.setRules({ living: n })} />
        <EditField label="เงินฉุกเฉินที่กันไว้ก่อน" help="เก็บให้ถึงยอดนี้ก่อน แล้วค่อยโปะหนี้" value={target} divider={false} onSave={(n) => actions.setRules({ emergencyTarget: n })} />
      </div>
      <h2 className="h2" style={{ fontSize: 18, margin: '20px 0 4px' }}>จ่ายประจำทุกเดือน</h2>
      <p className="small muted" style={{ margin: '0 0 8px' }}>นับเฉพาะส่วนของเรา รวมเดือนละ {baht(billsMonthly)} กดดินสอแก้ยอดได้เลย</p>
      {family.length > 0 && (
        <>
          <h3 style={{ fontSize: 14, margin: '4px 0 6px' }}>ให้ที่บ้าน รวม {baht(Math.round(family.reduce((a, b) => a + billMonthly(b), 0)))} ต่อเดือน</h3>
          <div className="group" style={{ padding: '0 16px' }}>{family.map((b, i) => <BillLine key={b.id} b={b} last={i === family.length - 1} />)}</div>
        </>
      )}
      {others.length > 0 && (
        <>
          <h3 style={{ fontSize: 14, margin: '14px 0 6px' }}>บิลอื่น รวม {baht(Math.round(others.reduce((a, b) => a + billMonthly(b), 0)))} ต่อเดือน</h3>
          <div className="group" style={{ padding: '0 16px' }}>{others.map((b, i) => <BillLine key={b.id} b={b} last={i === others.length - 1} />)}</div>
        </>
      )}

      <div style={{ marginTop: 14 }}>
        <Seg label="วิธีโปะ" value={r.method} onChange={(m) => actions.setRules({ method: m })} options={[['avalanche', 'ดอกแพงสุดก่อน'], ['snowball', 'ก้อนเล็กสุดก่อน']]} />
      </div>

      <h2 className="h2" style={{ fontSize: 18, margin: '20px 0 4px' }}>เงินพิเศษที่จะเข้า</h2>
      <p className="small muted" style={{ margin: '0 0 8px' }}>เช่น โบนัส ส่วนที่บอกให้เก็บจะเข้าเงินฉุกเฉิน ที่เหลือเอาไปโปะ</p>
      {windfalls.length > 0 && (
        <div className="group" style={{ padding: '0 16px' }}>
          {windfalls.map((w, i) => (
            <div key={w.id} style={{ borderBottom: i < windfalls.length - 1 ? '1px solid var(--hair)' : 0 }}>
              <EditField label={`${w.note || 'เงินพิเศษ'} รอบ${short(w.month)}`} value={w.amount} onSave={(n) => setWindfalls(windfalls.map((x) => (x.id === w.id ? { ...x, amount: n } : x)))} onDelete={() => setWindfalls(windfalls.filter((x) => x.id !== w.id))} />
              <EditField label="เก็บเป็นเงินฉุกเฉิน" value={w.save} divider={false} max={w.amount} onSave={(n) => setWindfalls(windfalls.map((x) => (x.id === w.id ? { ...x, save: n } : x)))} />
            </div>
          ))}
        </div>
      )}
      <AddWindfall start={start} onAdd={(w) => setWindfalls([...windfalls, w])} />

      <h2 className="h2" style={{ fontSize: 18, margin: '24px 0 4px' }}>ทีละเดือน</h2>
      <p className="small muted" style={{ margin: '0 0 4px' }}>แตะเดือนเพื่อดูว่าต้องจ่ายเจ้าไหนเท่าไหร่ เดือนแรกนับเฉพาะที่ยังไม่ได้จ่าย</p>
      <div>
        {proj.months.map((m) => <MonthRow key={m.month} m={m} bills={s.bills} liv={living} open={open === m.month} onToggle={() => setOpen(open === m.month ? null : m.month)} />)}
      </div>
    </div>
  )
}

const FAMILY = /ให้|ที่บ้าน|พ่อ|แม่/

/** บิลหนึ่งรายการ: บิลที่จ่ายเองแก้ยอดได้ บิลที่หารกับเพื่อนไปแก้ที่หน้าบิล */
function BillLine({ b, last }: { b: import('../logic/money').Bill; last: boolean }) {
  const { actions } = useStore()
  const per = b.cycle === 'year' ? 'ต่อปี' : 'ต่อเดือน'
  if (b.mode === 'solo') return <EditField label={b.name} help={per} value={b.amount} divider={!last} onSave={(n) => actions.updateBill(b.id, { amount: n })} />
  return (
    <div style={{ ...rowBtn, cursor: 'default', borderBottom: last ? 0 : rowBtn.borderBottom }}>
      <span>{b.name}<span className="small muted" style={{ display: 'block' }}>{b.mode === 'collect' ? 'ส่วนของเรา หลังเพื่อนคืน' : `ส่วนของเราที่โอนให้${b.payTo ?? 'เพื่อน'}`} {per}</span></span>
      <span className="fig" style={{ fontSize: 18 }}>{baht(billOurs(b))}</span>
    </div>
  )
}

const rowBtn: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%', minHeight: 60, padding: '8px 0', border: 0, borderBottom: '1px solid var(--hair)', background: 'transparent', textAlign: 'left', color: 'var(--ink)', fontSize: 15, cursor: 'pointer' }

/** แท่งหนี้คงเหลือแต่ละเดือน มีโคลเวอร์ตรงเดือนที่ปิดหนี้ได้ */
function BalanceBars({ months, max }: { months: ProjMonth[]; max: number }) {
  const n = months.length, W = 340, H = 120, gap = 3
  const bw = Math.max(4, (W - gap * (n - 1)) / n)
  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} width="100%" role="img" aria-label={`หนี้ลดลงจาก ${baht(months[0].balance + months[0].mins + months[0].extra)} เหลือ ${baht(months[n - 1].balance)} ใน ${n} เดือน`} style={{ display: 'block', marginTop: 16 }}>
      {months.map((m, i) => {
        const h = Math.max(2, (m.balance / max) * (H - 18))
        const x = i * (bw + gap)
        return (
          <g key={m.month}>
            <rect x={x} y={H - h} width={bw} height={h} rx={Math.min(6, bw / 2)} style={{ fill: m.short > 0 ? 'var(--tomato)' : 'var(--c-sky)' }} />
            {m.closed.length > 0 && <circle cx={x + bw / 2} cy={H - h - 8} r={5} style={{ fill: 'var(--clover)' }} />}
            {(i === 0 || (i === n - 1 && (n - 1) % 3 >= 2) || i % 3 === 0) && <text x={i === 0 ? x : i === n - 1 ? x + bw : x + bw / 2} y={H + 16} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} style={{ font: '10px var(--text)', fill: 'var(--muted)' }}>{short(m.month)}</text>}
          </g>
        )
      })}
    </svg>
  )
}

function MonthRow({ m, open, onToggle, bills, liv }: { m: ProjMonth; open: boolean; onToggle: () => void; bills: import('../logic/money').Bill[]; liv: number }) {
  const [y, mo] = m.month.split('-').map(Number)
  const line = (label: string, v: number, strong = false) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '3px 0', fontWeight: strong ? 600 : 400 }}><span>{label}</span><span className="fig">{baht(v)}</span></div>
  )
  return (
    <div style={{ borderBottom: '1.5px dashed var(--hair)' }}>
      <button onClick={onToggle} aria-expanded={open} style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', minHeight: 72, padding: '10px 2px', border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'left', color: 'var(--ink)' }}>
        <span aria-hidden="true" style={{ width: 50, height: 54, flex: 'none', borderRadius: '16px 16px 16px 6px', background: m.short > 0 ? 'var(--c-rose)' : m.closed.length ? 'var(--c-mint)' : 'var(--c-butter)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontFamily: 'var(--display)', fontSize: 17, lineHeight: 1 }}>{MONTHS_SHORT[mo - 1]}</span>
          <span style={{ fontSize: 10, marginTop: 3 }}>{(y + 543) % 100}</span>
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 15, fontWeight: 600 }}>จ่ายหนี้ {baht(m.mins + m.extra)}</span>
          <span style={{ display: 'block', fontSize: 12, color: m.short > 0 ? 'var(--tomato)' : 'var(--muted)', lineHeight: 1.45 }}>
            {m.living < liv && m.short === 0 ? `เดือนนี้เหลือกินอยู่ ${baht(m.living)} (วันละ ${baht(Math.round(m.living / 30))}) ` : ''}
            {m.short > 0 ? `เงินไม่พอ ขาด ${baht(m.short)}` : m.extra > 0 ? `โปะเพิ่ม ${baht(m.extra)}` : 'จ่ายตามงวดและขั้นต่ำ'}
            {m.saved > 0 ? ` เติมเงินฉุกเฉิน ${baht(m.saved)} รวมเป็น ${baht(m.fund)}` : m.fund > 0 ? ` เงินฉุกเฉินยังอยู่ ${baht(m.fund)}` : ''}
          </span>
          {m.closed.length > 0 && (
            <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
              {m.closed.map((c) => <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '1px 8px 1px 4px', borderRadius: 10, background: 'var(--c-mint)', fontSize: 11 }}><Clover size={12} crayon={false} />ปิด {c}</span>)}
            </span>
          )}
        </span>
        <span style={{ textAlign: 'right', flex: 'none' }}>
          <span className="small muted" style={{ display: 'block', fontSize: 11 }}>เหลือ</span>
          <span className="fig" style={{ fontSize: 17 }}>{baht(m.balance)}</span>
        </span>
        <Icon d={ICON.chev} size={14} style={{ flex: 'none', transform: `rotate(${open ? 90 : 0}deg)`, transition: 'transform .2s', color: 'var(--muted)' }} />
      </button>
      {open && (
        <div style={{ margin: '0 0 12px', padding: '10px 14px', borderRadius: 18, background: 'var(--surface)' }}>
          {line('รายได้', m.income)}
          {bills.filter((b) => billDueIn(b, Number(m.month.slice(5)))).map((b) => <div key={b.id}>{line(b.name, -billOurs(b))}</div>)}
          {m.spent > 0 && line('จ่ายไปแล้วรอบนี้', -m.spent)}
          {line('กินอยู่', -m.living)}
          {m.saved > 0 && line('เติมเงินฉุกเฉิน', -m.saved)}
          <div style={{ borderTop: '1px solid var(--hair)', margin: '6px 0' }} />
          {m.pays.map((p) => line(p.name, p.amount))}
          <div style={{ borderTop: '1px solid var(--hair)', margin: '6px 0' }} />
          {line('รวมจ่ายหนี้', m.mins + m.extra, true)}
          <div className="small muted" style={{ marginTop: 4 }}>เงินฉุกเฉินสะสม {baht(m.fund)}</div>
        </div>
      )}
    </div>
  )
}

function AddWindfall({ start, onAdd }: { start: string; onAdd: (w: Windfall) => void }) {
  const [on, setOn] = useState(false)
  const [note, setNote] = useState('โบนัส')
  const [month, setMonth] = useState(addMonths(start, 1))
  const [amount, setAmount] = useState('')
  const [save, setSave] = useState('')
  if (!on) return <button className="chip" onClick={() => setOn(true)} style={{ marginTop: 10 }}>+ เพิ่มเงินพิเศษ</button>
  const a = Number(amount), sv = Math.min(Number(save) || 0, a)
  const field: CSSProperties = { marginTop: 4, background: 'var(--surface)' }
  return (
    <div className="group" style={{ marginTop: 10, padding: '12px 16px' }}>
      <label className="small muted" htmlFor="wf-note">ชื่อ</label>
      <input id="wf-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} style={field} />
      <label className="small muted" htmlFor="wf-month" style={{ display: 'block', marginTop: 10 }}>ใช้ในรอบเงินเดือนไหน (เงินเข้าปลายเดือน นับเป็นรอบเดือนถัดไป)</label>
      <select id="wf-month" className="field" value={month} onChange={(e) => setMonth(e.target.value)} style={field}>
        {Array.from({ length: 13 }, (_, i) => addMonths(start, i)).map((m) => <option key={m} value={m}>{long(m)}</option>)}
      </select>
      <label className="small muted" htmlFor="wf-amt" style={{ display: 'block', marginTop: 10 }}>ได้มากี่บาท</label>
      <input id="wf-amt" className="field" type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} style={field} />
      <label className="small muted" htmlFor="wf-save" style={{ display: 'block', marginTop: 10 }}>เก็บเป็นเงินฉุกเฉินกี่บาท</label>
      <input id="wf-save" className="field" type="number" inputMode="decimal" value={save} onChange={(e) => setSave(e.target.value)} placeholder="0" style={field} />
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button className="btn" onClick={() => setOn(false)} style={{ background: 'var(--hair)', color: 'var(--ink)' }}>ยกเลิก</button>
        <button className="btn" disabled={!(a > 0)} onClick={() => { onAdd({ id: uid(), month, amount: a, save: sv, note: note.trim() }); setOn(false); setAmount(''); setSave('') }} style={{ opacity: a > 0 ? 1 : 0.5 }}>เพิ่ม</button>
      </div>
    </div>
  )
}

import { useState } from 'react'
import type { Lump } from '../logic/money'
import { baht, useStore, visibleTxs } from '../store/store'
import { dailyMoney, type DayMoney } from '../logic/money'
import { MONTHS_LONG, MONTHS_SHORT, todayISO } from '../logic/dates'
import { Header, Icon, ICON, SEAMUS, Sheet } from '../components/ui'
import type { Route } from '../components/nav'
import { DAILY_SAVE, isDailySave, isLivingSpend, useLiving } from '../store/useProjection'

const WEEK = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
const sign = (n: number) => (n < 0 ? '−' : '+') + baht(Math.abs(n))

/** งบกินอยู่วันนี้ ใช้ร่วมกันกับหน้าเดือนนี้ */
export function useDaily() {
  const { s } = useStore()
  const food = useLiving()
  const today = todayISO()
  const txs = visibleTxs(s).filter((t) => t.date >= food.from && t.date <= food.to)
  const spentTx = txs.filter((t) => isLivingSpend(t, food.envelopes))
  const sum = (list: typeof txs) => list.reduce<Record<string, number>>((a, t) => ({ ...a, [t.date]: (a[t.date] ?? 0) + t.amount }), {})
  const { base, days } = dailyMoney({ money: food.money - food.lumpTotal, start: food.periodStart, end: food.periodEnd, today, spent: sum(spentTx), saved: sum(txs.filter(isDailySave)) })

  const td = days.find((d) => d.date === today) ?? days.at(-1)!
  const canUse = td.carryIn + td.base - td.spent - td.saved
  return { txs, base, days, td, canUse, food }
}

/** ปฏิทินเงินกินอยู่: งบเท่ากันทุกวัน ใช้ไม่หมดทบไปพรุ่งนี้ ใช้เกินหักจากพรุ่งนี้ */
export default function Daily({ go }: { go: (r: Route) => void }) {
  const { s, actions } = useStore()
  const food = useLiving()
  const today = todayISO()
  const [pick, setPick] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [addLump, setAddLump] = useState(false)
  const lumpsAll = s.rules.lumps ?? []
  const setLumps = (l: Lump[]) => actions.setRules({ lumps: l })
  const payLump = (l: Lump) => {
    actions.addTx({ kind: 'expense', cat: 'จิปาถะ', amount: l.amount, note: l.name, who: l.by === s.me.name ? 'me' : 'partner', pot: 'lump' })
    setLumps(lumpsAll.map((x) => (x.id === l.id ? { ...x, paid: true } : x)))
  }

  const { txs, base, days, td, canUse } = useDaily()
  const passed = days.filter((d) => d.date < today)
  const carry = td.carryIn
  const savedTotal = days.reduce((a, d) => a + d.saved, 0)
  const emGoal = s.goals.find((g) => g.emergency) ?? s.goals[0]
  const [y, m] = food.periodEnd.split('-').map(Number)
  const lead = new Date(food.periodStart + 'T00:00:00').getDay()

  return (
    <div className="screen">
      <Header title="ปฏิทินเงินกินอยู่" back={() => go('home')} />

      <div style={{ marginTop: 14, padding: '18px 18px 16px', borderRadius: 28, backgroundColor: 'var(--c-butter)', backgroundImage: 'radial-gradient(var(--dot) 1.6px, transparent 1.8px)', backgroundSize: '14px 14px', position: 'relative' }}>
        <img className="mascot" src={SEAMUS.ledger} alt="" width={92} height={116} style={{ position: 'absolute', right: 6, top: 12, width: 92, height: 116, objectFit: 'contain', objectPosition: '50% 0%' }} />
        <div style={{ position: 'relative', maxWidth: 'calc(100% - 92px)' }}>
          <div style={{ fontSize: 14 }}>วันนี้ใช้ได้อีก</div>
          <div className="fig" style={{ fontSize: 'clamp(34px, 11vw, 44px)', lineHeight: 1.1, color: canUse < 0 ? 'var(--tomato)' : 'var(--ink)' }}>{(canUse < 0 ? '−' : '') + baht(Math.abs(canUse))}</div>
          <div style={{ fontSize: 13, marginTop: 4, lineHeight: 1.55 }}>
            งบวันละ {baht(base)}{carry > 0 ? ` บวกที่เหลือจากวันก่อน ${baht(carry)}` : carry < 0 ? ` หักที่ใช้เกินวันก่อน ${baht(-carry)}` : ''}
            {td.spent > 0 && <><br />วันนี้ใช้ไปแล้ว {baht(td.spent)}</>}
          </div>
        </div>
        {carry > 0 && emGoal && (
          <button onClick={() => setSaving(true)} className="btn" style={{ marginTop: 14, width: '100%', background: 'var(--ink)' }}>
            เอาเงินที่เหลือจากวันก่อน {baht(carry)} ไปเก็บ
          </button>
        )}
      </div>
      <p className="small muted" style={{ margin: '8px 2px 0', lineHeight: 1.5 }}>ใช้ไม่หมด เงินทบไปพรุ่งนี้ ใช้เกินก็หักจากพรุ่งนี้ จดรายจ่ายด้วยปุ่ม + ตามปกติ</p>

      <section style={{ marginTop: 18 }}>
        <h2 className="h2">{MONTHS_LONG[m - 1]} {y + 543}</h2>
        <div role="grid" aria-label="ปฏิทินเงินกินอยู่" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, marginTop: 8 }}>
          {WEEK.map((w) => <div key={w} className="small muted" style={{ textAlign: 'center', padding: '2px 0' }}>{w}</div>)}
          {Array.from({ length: lead }, (_, k) => <div key={'b' + k} />)}
          {days.map((d) => <Cell key={d.date} d={d} today={today} lump={food.lumps.some((l) => l.date === d.date)} onClick={() => setPick(d.date)} />)}
        </div>
        <div className="small muted" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10 }}>
          <span><span style={{ color: 'var(--accent)' }}>+</span> ใช้ไม่หมด</span>
          <span><span style={{ color: 'var(--tomato)' }}>−</span> ใช้เกินงบวันนั้น</span>
          <span>🐷 เก็บแล้ว</span>
          <span>📌 วันจ่ายเงินก้อน</span>
        </div>
      </section>

      <section style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="h2">เงินก้อนที่กันไว้</h2>
          <button className="chip" onClick={() => setAddLump(true)}>+ กันเงินก้อน</button>
        </div>
        <p className="small muted" style={{ margin: '2px 0 8px', lineHeight: 1.5 }}>ของที่จ่ายครั้งเดียวก้อนใหญ่ กันจากเงินกินอยู่ไว้ก่อน งบรายวันจะลดลงเท่ากันทุกวัน วันจ่ายจริงจะไม่โดนหักซ้ำ</p>
        {food.lumps.length === 0 ? <p className="small" style={{ margin: 0 }}>ยังไม่มีเงินก้อนในรอบนี้</p> : (
          <div className="group" style={{ padding: '4px 16px' }}>
            {food.lumps.map((l, i) => {
              const [, mm, dd] = l.date.split('-').map(Number)
              return (
                <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 60, borderTop: i ? '1px dashed var(--hair)' : 0 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 15 }}>{l.name}</span>
                    <span className="small muted">{dd} {MONTHS_SHORT[mm - 1]} {l.by}จ่าย {l.paid ? 'จ่ายแล้ว' : 'กันไว้แล้ว'}</span>
                  </span>
                  <span className="fig" style={{ fontSize: 17, color: l.paid ? 'var(--muted)' : undefined }}>{baht(l.amount)}</span>
                  {!l.paid && <button onClick={() => payLump(l)} style={{ minHeight: 34, padding: '0 12px', borderRadius: 17, border: 0, background: 'var(--accent)', color: 'var(--white)', fontSize: 13, fontWeight: 600, cursor: 'pointer', font: 'inherit' }}>จ่ายแล้ว</button>}
                  <button className="icon-btn" aria-label={`ลบ${l.name}`} onClick={() => setLumps(lumpsAll.filter((x) => x.id !== l.id))} style={{ color: 'var(--tomato)' }}><Icon d={ICON.trash} size={17} /></button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <div className="group" style={{ marginTop: 16, padding: '4px 16px' }}>
        {([['เงินกินอยู่ทั้งรอบ', baht(food.money)], ...(food.lumpTotal ? [['กันเป็นเงินก้อน', '−' + baht(food.lumpTotal)]] : []), ['ผ่านมาแล้ว', `${passed.length} วัน`], ['ใช้ไปแล้ว', baht(days.reduce((a, d) => a + d.spent, 0))], ['เก็บจากเงินที่เหลือแล้ว', baht(savedTotal)]] as [string, string][]).map(([k, v], i) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, fontSize: 14, borderTop: i ? '1px dashed var(--hair)' : 0 }}><span>{k}</span><span className="fig" style={{ fontSize: 17 }}>{v}</span></div>
        ))}
      </div>

      {pick && (() => {
        const d = days.find((x) => x.date === pick)!
        const list = txs.filter((t) => t.date === pick && (isLivingSpend(t, food.envelopes) || isDailySave(t)))
        const [, mm, dd] = pick.split('-').map(Number)
        const future = pick > today
        const lumpsDay = food.lumps.filter((l) => l.date === pick)
        return (
          <Sheet title={`${dd} ${MONTHS_SHORT[mm - 1]}`} onClose={() => setPick(null)}>
            {lumpsDay.map((l) => <p key={l.id} style={{ fontSize: 14, margin: '0 0 8px', padding: '8px 12px', borderRadius: 14, background: 'var(--c-butter)' }}>📌 {l.name} {baht(l.amount)} ({l.paid ? 'จ่ายแล้ว' : 'กันไว้แล้ว'}) ไม่หักงบวันนี้</p>)}
            {future ? <p style={{ fontSize: 14, margin: 0 }}>วันนั้นจะได้งบ {baht(base)} บวกกับเงินที่ทบมาจากวันก่อนหน้า</p> : <>
              {([['งบวันนี้', baht(d.base)], [d.carryIn >= 0 ? 'ทบมาจากวันก่อน' : 'ใช้เกินมาจากวันก่อน', sign(d.carryIn)], ['ใช้ไป', '−' + baht(d.spent)], ...(d.saved ? [['เอาไปเก็บ', '−' + baht(d.saved)]] : []), ['เหลือทบไปวันถัดไป', sign(d.carryOut)]] as [string, string][]).map(([k, v], i, a) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', minHeight: 36, alignItems: 'center', fontSize: 14, fontWeight: i === a.length - 1 ? 600 : 400, borderTop: i === a.length - 1 ? '1px solid var(--hair)' : 0 }}><span>{k}</span><span className="fig">{v}</span></div>
              ))}
              {list.length > 0 && <div style={{ marginTop: 10 }}>{list.map((t) => <div key={t.id} className="small" style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>{t.note || t.cat}</span><span className="fig">{baht(t.amount)}</span></div>)}</div>}
            </>}
          </Sheet>
        )
      })()}

      {addLump && <AddLump names={[s.me.name, s.partner.name]} onClose={() => setAddLump(false)} onSave={(l) => { setLumps([...lumpsAll, l]); setAddLump(false) }} />}

      {saving && emGoal && (
        <Sheet title="เก็บเงินที่เหลือ" onClose={() => setSaving(false)}>
          <p style={{ fontSize: 14, margin: '0 0 12px' }}>ย้าย <span className="fig">{baht(carry)}</span> ไปที่ "{emGoal.name}" วันนี้ยังใช้ได้งบวันละ {baht(base)} ตามปกติ</p>
          <button className="btn" style={{ width: '100%' }} onClick={() => { actions.deposit(emGoal.id, carry, DAILY_SAVE); setSaving(false) }}>เก็บ {baht(carry)}</button>
        </Sheet>
      )}
    </div>
  )
}

function Cell({ d, today, lump, onClick }: { d: DayMoney; today: string; lump: boolean; onClick: () => void }) {
  const day = Number(d.date.slice(8))
  const isToday = d.date === today
  const past = d.date < today
  const net = d.base - d.spent // ผลของวันนั้นเทียบกับงบ ไม่นับเงินที่เอาไปเก็บ
  return (
    <button onClick={onClick} aria-label={`วันที่ ${day}`} style={{ minHeight: 54, padding: '4px 0', borderRadius: 14, border: isToday ? '2px solid var(--accent)' : 0, background: past ? (net >= 0 ? 'var(--c-mint)' : 'var(--c-rose)') : isToday ? 'var(--surface)' : 'transparent', color: 'var(--ink)', cursor: 'pointer', font: 'inherit', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
      <span style={{ fontSize: 14, fontWeight: isToday ? 700 : 500 }}>{day}{d.saved > 0 ? ' 🐷' : ''}{lump ? ' 📌' : ''}</span>
      <span className="fig" style={{ fontSize: 11, color: past ? (net >= 0 ? 'var(--accent)' : 'var(--tomato)') : 'var(--muted)' }}>{past ? sign(net) : isToday ? 'วันนี้' : d.base}</span>
    </button>
  )
}

function AddLump({ names, onClose, onSave }: { names: string[]; onClose: () => void; onSave: (l: Lump) => void }) {
  const [name, setName] = useState('')
  const [amt, setAmt] = useState('')
  const [date, setDate] = useState(todayISO())
  const [by, setBy] = useState(names[0])
  const n = Number(amt)
  const ok = name.trim() !== '' && n > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date)
  const id = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10))
  return (
    <Sheet title="กันเงินก้อนจากเงินกินอยู่" onClose={onClose}>
      <label htmlFor="lp-name" className="small muted" style={{ display: 'block', fontSize: 13 }}>ชื่อ</label>
      <input id="lp-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น ฟิตเนส 90 วัน" style={{ marginTop: 4 }} />
      <label htmlFor="lp-amt" className="small muted" style={{ display: 'block', fontSize: 13, marginTop: 12 }}>จำนวนเงิน</label>
      <input id="lp-amt" className="field" type="number" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0" style={{ marginTop: 4 }} />
      <label htmlFor="lp-date" className="small muted" style={{ display: 'block', fontSize: 13, marginTop: 12 }}>วันที่จะจ่าย</label>
      <input id="lp-date" className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ marginTop: 4 }} />
      <div className="small muted" style={{ fontSize: 13, marginTop: 12 }}>ใครจ่าย</div>
      <div role="group" aria-label="ใครจ่าย" style={{ display: 'flex', gap: 8, marginTop: 6 }}>
        {names.map((x) => <button key={x} className="chip" aria-pressed={by === x} onClick={() => setBy(x)}>{x}</button>)}
      </div>
      <button className="btn" disabled={!ok} onClick={() => onSave({ id: id(), name: name.trim(), amount: n, date, by })} style={{ marginTop: 18, width: '100%' }}>กันเงินก้อนนี้</button>
    </Sheet>
  )
}

import { useState, type ChangeEvent } from 'react'
import { baht, useStore } from '../store/store'
import { minPayment, monthlyInterest, simulatePayoff, solveAnnualRate, type DebtKind, type Owner } from '../logic/money'
import { billMonthFor } from '../logic/dates'
import { Header, Switch } from '../components/ui'
import type { Route } from '../components/nav'

const KINDS: [DebtKind, string, string][] = [['card', 'บัตรเครดิต', 'ยอดตามบิลทุกเดือน'], ['revolving', 'วงเงิน บัตรกดเงินสด', 'LINE BK ยอดตามบิล'], ['installment', 'ผ่อนเป็นงวด', 'ค่างวดเท่ากันทุกเดือน'], ['hirePurchase', 'เช่าซื้อ', 'ผ่อนรถ ดอกคงที่']]

export default function AddDebt({ go }: { go: (r: Route) => void }) {
  const { s, actions } = useStore()
  const [kind, setKind] = useState<DebtKind>('card')
  const [owner, setOwner] = useState<Owner>(s.actingAs)
  const [name, setName] = useState('')
  const [f, setF] = useState<Record<string, string>>({ balance: '', min: '', rate: '', installment: '', terms: '', due: '' })
  const [guess, setGuess] = useState(true)
  const [err, setErr] = useState('')
  const set = (k: string) => (e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const num = (k: string) => Math.max(0, Number(f[k]) || 0)
  const rev = kind === 'card' || kind === 'revolving'
  const rate = kind === 'installment' && guess ? solveAnnualRate(num('balance'), num('installment'), num('terms')) : num('rate')
  const draft = { id: 'x', name: name || 'หนี้ใหม่', kind, owner, original: num('balance'), balance: num('balance'), ratePct: rate, billMin: rev ? num('min') : undefined, billMonth: rev ? billMonthFor(Math.min(31, Math.max(1, num('due') || 1))) : undefined, installment: rev ? undefined : num('installment'), termsLeft: num('terms') || undefined, dueDay: Math.min(31, Math.max(1, num('due') || 1)), visibility: 'all' as const }
  const sim = simulatePayoff([draft], 0, 'avalanche')
  const months = sim.months
  const field = (k: string, label: string, help?: string, suffix = '฿') => (
    <label key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 58, borderBottom: '1px solid var(--hair)' }}>
      <span><span style={{ display: 'block', fontSize: 14 }}>{label}</span>{help && <span className="small muted" style={{ display: 'block' }}>{help}</span>}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, height: 44, padding: '0 12px', borderRadius: 14, background: 'var(--bg)' }}>
        {suffix === '฿' && <span className="fig" aria-hidden="true">฿</span>}
        <input type="number" inputMode="decimal" value={f[k]} onChange={set(k)} aria-label={label} style={{ width: 96, border: 0, background: 'transparent', textAlign: 'right', fontFamily: 'var(--display)', fontSize: 18, color: 'var(--ink)', outline: 'none' }} />
        {suffix !== '฿' && <span style={{ fontSize: 13 }}>{suffix}</span>}
      </span>
    </label>
  )
  const save = () => {
    if (!name.trim()) return setErr('ตั้งชื่อหนี้ก้อนนี้ก่อน เช่น บัตรเครดิตธนาคาร')
    if (num('balance') <= 0) return setErr('ใส่ยอดคงเหลือ')
    if (rev && f.min === '') return setErr('ใส่ยอดขั้นต่ำตามบิล')
    if (!rev && num('installment') <= 0) return setErr('ใส่ค่างวดต่อเดือน')
    if (!(num('due') >= 1 && num('due') <= 31)) return setErr('ใส่วันครบกำหนด 1 ถึง 31')
    actions.addDebt({ ...draft, name: name.trim() })
    go('home')
  }

  return (
    <div className="screen">
      <Header back={() => go('home')} title="เพิ่มหนี้ใหม่" />
      <label htmlFor="d-name" className="muted" style={{ display: 'block', fontSize: 13, marginTop: 12 }}>ชื่อหนี้</label>
      <input id="d-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น บัตรเครดิต ธ.เขียว" style={{ marginTop: 4, background: 'var(--surface)' }} />

      <div className="muted" style={{ fontSize: 13, marginTop: 16 }}>หนี้แบบไหน</div>
      <div role="group" aria-label="ชนิดหนี้" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8, marginTop: 6 }}>
        {KINDS.map(([k, n, h]) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}
            style={{ minHeight: 60, border: 0, borderRadius: 16, background: kind === k ? 'var(--ink)' : 'var(--surface)', color: kind === k ? 'var(--white)' : 'var(--ink)', cursor: 'pointer', padding: 8, lineHeight: 1.3 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{n}</div><div style={{ fontSize: 11, opacity: .8 }}>{h}</div>
          </button>
        ))}
      </div>

      <div className="muted" style={{ fontSize: 13, marginTop: 16 }}>หนี้ของใคร</div>
      <div role="group" aria-label="เจ้าของหนี้" style={{ display: 'flex', gap: 8, marginTop: 6 }}>
        {([['me', `ของ${s.me.name}`], ['partner', `ของ${s.partner.name}`], ['both', 'ของเราสองคน']] as [Owner, string][]).map(([o, n]) => <button key={o} className="chip" aria-pressed={owner === o} onClick={() => setOwner(o)}>{n}</button>)}
      </div>

      <div className="group" style={{ padding: '0 14px 0 16px', marginTop: 16 }}>
        {field("balance", rev ? 'ยอดค้างทั้งหมดตามบิล' : 'เงินต้นคงเหลือ', rev ? 'ดูในแอปหรือใบแจ้งยอดล่าสุด' : 'ดูในแอปเจ้าหนี้')}
        {rev && field("min", "ยอดขั้นต่ำตามบิล", 'บิลเดือนนี้เรียกขั้นต่ำเท่าไหร่')}
        {!rev && field("installment", "ค่างวดต่อเดือน", undefined)}
        {!rev && field("terms", "เหลืออีกกี่งวด", undefined, "งวด")}
        {kind === 'installment' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 58, borderBottom: '1px solid var(--hair)' }}>
            <span><span style={{ display: 'block', fontSize: 14 }}>ไม่รู้ดอกเบี้ย ให้แอปคิดให้</span><span className="small muted">คิดจากเงินต้น ค่างวด และงวดที่เหลือ</span></span>
            <Switch on={guess} onChange={setGuess} label="ให้แอปคิดดอกเบี้ยให้" />
          </div>
        )}
        {!(kind === 'installment' && guess) && field("rate", "ดอกเบี้ย % ต่อปี", 'ไม่บังคับ ไม่รู้เว้นว่างได้', "%")}
        {field("due", "ครบกำหนดวันที่", undefined, "ของเดือน")}
      </div>

      {!rev && <div style={{ marginTop: 16, padding: 16, borderRadius: 22, background: 'var(--c-mint)' }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>ไซมัสคิดให้แล้ว</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10, marginTop: 10 }}>
          <Stat k={kind === 'installment' && guess ? 'ดอกเบี้ยจริงประมาณ' : 'ดอกเบี้ยต่อปี'} v={`${rate.toFixed(2)}%`} />
          <Stat k="ดอกเบี้ยเดือนนี้ราว" v={baht(monthlyInterest(draft))} />
          <Stat k={rev ? 'ขั้นต่ำงวดนี้' : 'ค่างวด'} v={baht(minPayment(draft))} />
          <Stat k={rev ? 'จ่ายแค่ขั้นต่ำ หมดใน' : 'หมดหนี้ใน'} v={draft.balance <= 0 ? '-' : months >= 600 ? 'นานมาก' : months >= 24 ? `${(months / 12).toFixed(1)} ปี` : `${months} เดือน`} />
        </div>
        <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: 1.55 }}>
          {kind === 'hirePurchase' ? 'เช่าซื้อโปะทีละนิดไม่ช่วยลดดอกเบี้ย แอปจะไม่เอาเงินโปะมาลงก้อนนี้' : rate >= 18 ? 'ดอกเบี้ยค่อนข้างสูง ก้อนนี้ควรโปะก่อน ลองถามธนาคารว่าโปะก่อนกำหนดมีค่าธรรมเนียมไหม' : `ดอกเบี้ยรวมที่เหลือราว ${baht(sim.interest)}`}
        </p>
      </div>}
      {err && <div role="alert" style={{ color: 'var(--tomato)', fontSize: 13, marginTop: 12 }}>{err}</div>}
      {rev && <p className="small muted" style={{ marginTop: 12, lineHeight: 1.6 }}>ทุกเดือนพอบิลใหม่มา ไซมัสจะขึ้นว่ารอบิล แตะแล้วใส่ยอดจากบิลได้เลย ไม่ต้องคำนวณดอกเบี้ยเอง</p>}
      <button className="btn" onClick={save} style={{ marginTop: 12 }}>บันทึกหนี้ก้อนนี้</button>
    </div>
  )
}

function Stat({ k, v }: { k: string; v: string }) {
  return <div style={{ background: 'var(--surface)', borderRadius: 14, padding: '8px 12px' }}><div className="small muted">{k}</div><div className="fig" style={{ fontSize: 19 }}>{v}</div></div>
}

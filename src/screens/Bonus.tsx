import { useMemo, useState } from 'react'
import { baht, useStore } from '../store/store'
import { isOpen, prepayOrder, simulatePayoff, splitBonus } from '../logic/money'
import { Confetti, Header, SEAMUS, sparkPath } from '../components/ui'
import type { Route } from '../components/nav'
import type { Who } from '../logic/money'

const PRESETS: [string, [number, number, number]][] = [['โปะหนักๆ', [70, 20, 10]], ['สมดุล', [50, 30, 20]], ['เก็บก่อน', [30, 50, 20]]]
const KINDS = ['โอที', 'อินเซนทีฟ', 'โบนัส', 'อื่นๆ']

export default function Bonus({ go }: { go: (r: Route) => void }) {
  const { s, plan, actions } = useStore()
  const [amt, setAmt] = useState('')
  const [kind, setKind] = useState(0)
  const [who, setWho] = useState<Who>(s.actingAs)
  const start = PRESETS.findIndex(([, m]) => m.join() === s.bonusMix.join())
  const [preset, setPreset] = useState(start >= 0 ? start : 1)
  const [done, setDone] = useState<null | { amt: number; pay: number; save: number; treat: number; sooner: number }>(null)
  const n = Math.max(0, Number(amt) || 0)
  const mix = PRESETS[preset][1]
  const split = splitBonus(n, mix)
  const open = s.debts.filter(isOpen)
  const target = prepayOrder(s.debts, s.rules.method)[0]
  const jar = s.goals.find((g) => g.emergency && g.saved < g.target) ?? s.goals.find((g) => !g.secret && g.saved < g.target)
  const base = useMemo(() => simulatePayoff(open, plan.extra, s.rules.method), [open, plan.extra, s.rules.method])
  const now = useMemo(() => simulatePayoff(open, plan.extra, s.rules.method, split.pay), [open, plan.extra, s.rules.method, split.pay])
  const hiIds = open.filter((d) => d.ratePct >= 10 && d.kind !== 'hirePurchase').map((d) => d.id)
  const hiMonths = (p: typeof base) => Math.max(0, ...hiIds.map((id) => p.closeMonth[id] ?? 0))
  const sooner = hiMonths(base) - hiMonths(now)
  const saved = base.interest - now.interest
  const whoName = who === 'me' ? s.me.name : s.partner.name
  const parts = [
    { label: 'โปะหนี้', where: target?.name ?? 'ไม่มีหนี้ให้โปะ', amt: split.pay, color: 'var(--accent)' },
    { label: 'หยอดกระปุก', where: jar?.name ?? 'ยังไม่มีกระปุก', amt: split.save, color: 'var(--coin)' },
    { label: `รางวัลของ${whoName}`, where: 'ใช้ได้เลย', amt: split.treat, color: 'var(--pig)' }
  ]
  const confirm = () => {
    if (n <= 0) return
    actions.applyBonus(n, KINDS[kind], who, mix)
    actions.setBonusMix(mix)
    setDone({ amt: n, ...split, sooner })
  }

  if (done) return (
    <div className="screen" style={{ textAlign: 'center' }}>
      <div style={{ position: 'relative', paddingTop: 24 }}>
        <Confetti />
        <img className="cheer" src={SEAMUS.happy} alt="น้องไซมัสดีใจ" width={230} height={230} style={{ objectFit: 'contain', position: 'relative' }} />
      </div>
      <div className="fig" style={{ fontSize: 28, marginTop: 6 }}>แบ่งเงิน {baht(done.amt)} แล้ว</div>
      <div className="group" style={{ padding: '6px 18px', marginTop: 18, textAlign: 'left' }}>
        {parts.map((r, i) => (
          <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, fontSize: 14, borderTop: i ? '1px solid var(--hair)' : 0 }}>
            <span>{r.label} <span className="small muted">{r.where}</span></span><span className="fig" style={{ fontSize: 18 }}>{baht([done.pay, done.save, done.treat][i])}</span>
          </div>
        ))}
      </div>
      <p style={{ margin: '14px 0 0', fontSize: 14, color: 'var(--accent)', fontWeight: 600 }}>{done.sooner > 0 ? `หนี้ดอกแพงหมดเร็วขึ้น ${done.sooner} เดือน` : 'บันทึกรายรับ การโปะ และการหยอดให้แล้ว'}</p>
      <button className="btn" onClick={() => go('journey')} style={{ marginTop: 18 }}>ดูเส้นทางที่ใกล้ขึ้น</button>
      <button className="btn quiet" onClick={() => go('home')}>กลับหน้าหนี้</button>
    </div>
  )

  return (
    <div className="screen">
      <Header back={() => go('home')} title="เงินพิเศษเข้า" />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
        <span style={{ position: 'relative', flex: 'none', width: 92, height: 92 }}>
          <img src={SEAMUS.happy} alt="" width={92} height={92} style={{ objectFit: 'contain' }} />
          <svg aria-hidden="true" width="110" height="100" viewBox="0 0 110 100" style={{ position: 'absolute', left: -8, top: -8, overflow: 'visible' }}><g filter="url(#crayon)"><path className="tw" d={sparkPath(8, 20, 6)} style={{ fill: 'var(--spark)' }} /><path className="tw tw2" d={sparkPath(104, 70, 5)} style={{ fill: 'var(--confetti-1)' }} /></g></svg>
        </span>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>ได้เงินพิเศษมาเหรอ เก่งมาก<br />มาแบ่งให้คุ้มกันดีกว่า</p>
      </div>

      <label htmlFor="b-amt" className="muted" style={{ display: 'block', fontSize: 13, marginTop: 8 }}>ได้มาเท่าไหร่</label>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, borderBottom: '2px solid var(--ink)' }}>
        <span aria-hidden="true" className="fig" style={{ fontSize: 30 }}>฿</span>
        <input id="b-amt" autoFocus className="big-input" type="number" inputMode="decimal" placeholder="0" value={amt} onChange={(e) => setAmt(e.target.value)} />
      </div>
      <div role="group" aria-label="เงินพิเศษแบบไหน" style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
        {KINDS.map((k, i) => <button key={k} className="chip" aria-pressed={i === kind} onClick={() => setKind(i)}>{k}</button>)}
        <span style={{ flex: 1 }} />
        {(['me', 'partner'] as const).map((w) => <button key={w} className="chip" aria-pressed={who === w} aria-label={`ของ${w === 'me' ? s.me.name : s.partner.name}`} onClick={() => setWho(w)} style={who === w ? undefined : { background: w === 'me' ? 'var(--c-butter)' : 'var(--c-rose)' }}>{w === 'me' ? s.me.name : s.partner.name}</button>)}
      </div>

      <h2 className="h2" style={{ margin: '18px 0 8px' }}>แบ่งยังไงดี</h2>
      <div role="group" aria-label="สูตรแบ่งเงิน" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 6 }}>
        {PRESETS.map(([name, m], i) => (
          <button key={name} aria-pressed={i === preset} onClick={() => setPreset(i)} style={{ height: 52, border: 0, borderRadius: 16, background: i === preset ? 'var(--ink)' : 'var(--surface)', color: i === preset ? 'var(--white)' : 'var(--ink)', cursor: 'pointer', lineHeight: 1.25 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{name}</div><div style={{ fontSize: 11, opacity: .85 }}>{m.join(' / ')}</div>
          </button>
        ))}
      </div>
      <div role="img" aria-label="สัดส่วนการแบ่ง" style={{ display: 'flex', gap: 3, height: 14, marginTop: 12 }}>
        {parts.map((p) => <div key={p.label} style={{ flex: `${Math.max(p.amt, n ? 0 : 1)} 1 0`, borderRadius: 7, background: p.color, transition: 'flex-grow .5s' }} />)}
      </div>
      <div style={{ marginTop: 6 }}>
        {parts.map((r) => (
          <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 34, fontSize: 14 }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: r.color }} />
            <span style={{ flex: 1 }}>{r.label}<span className="small muted" style={{ marginLeft: 6 }}>{r.where}</span></span>
            <span className="fig" style={{ fontSize: 18 }}>{baht(r.amt)}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 18, background: 'var(--accent-soft)' }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--accent)' }}>{n <= 0 ? 'ใส่ยอดเงินพิเศษก่อนนะ' : sooner > 0 ? `หนี้ดอกแพงหมดเร็วขึ้น ${sooner} เดือน` : `หนี้ดอกแพงลดลงอีก ${baht(split.pay)}`}</div>
        {n > 0 && <div style={{ fontSize: 13, marginTop: 2 }}>ประหยัดดอกเบี้ยรวมราว {baht(saved)} และ{KINDS[kind]}ก้อนนี้ยังเหลือให้{whoName}ใช้ {baht(split.treat)}</div>}
      </div>
      <button className="btn" onClick={confirm} disabled={n <= 0} style={{ marginTop: 12, opacity: n > 0 ? 1 : .5 }}>แบ่งเงินตามนี้</button>
    </div>
  )
}

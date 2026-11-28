import { useState } from 'react'
import { baht, useStore, visibleGoals } from '../store/store'
import { monthsToGoal, type Goal } from '../logic/money'
import { monthsFromNow } from '../logic/dates'
import { Clover, EditField, Header, SEAMUS, Seg, Sheet, sparkPath, Switch } from '../components/ui'

export default function Save() {
  const { s, plan, actions } = useStore()
  const goals = visibleGoals(s)
  const [open, setOpen] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [cheer, setCheer] = useState(0)
  const month = new Date().toISOString().slice(0, 7)
  const deposited = (g: Goal) => s.txs.some((t) => t.source === 'goal' && t.refId === g.id && t.date.startsWith(month))
  const total = goals.reduce((a, g) => a + g.saved, 0)
  const monthly = goals.reduce((a, g) => a + g.monthly, 0)
  const g = goals.find((x) => x.id === open)
  const byMe = goals.filter((x) => !x.secret).reduce((a, x) => a + (x.who === 'me' ? x.monthly : x.who === 'both' ? x.monthly / 2 : 0), 0)
  const byPartner = goals.filter((x) => !x.secret).reduce((a, x) => a + (x.who === 'partner' ? x.monthly : x.who === 'both' ? x.monthly / 2 : 0), 0)
  const eta = (x: Goal) => { const n = monthsToGoal(x); return n === 0 ? 'ครบแล้ว' : n === null ? 'ยังไม่ได้ตั้งยอดเก็บ' : `ครบราว ${monthsFromNow(n)}` }

  return (
    <div className="screen">
      <Header title={<>เงินเก็บของเรา <Clover size={20} /></>} />
      <div style={{ position: 'relative', marginTop: 18, minHeight: 176, borderRadius: 28, backgroundColor: 'var(--c-butter)', backgroundImage: 'radial-gradient(rgba(242,193,78,.35) 1.6px, transparent 1.8px)', backgroundSize: '14px 14px', padding: 20 }}>
        <svg aria-hidden="true" width="150" height="220" viewBox="0 0 150 220" style={{ position: 'absolute', right: 0, top: -30, pointerEvents: 'none', overflow: 'visible' }}>
          <g filter="url(#crayon)">
            <path className="tw" d={sparkPath(10, 40, 8)} style={{ fill: 'var(--spark)' }} />
            <path className="tw tw2" d={sparkPath(140, 80, 5)} style={{ fill: 'var(--confetti-1)' }} />
            <circle cx="20" cy="196" r="8" style={{ fill: 'var(--coin)' }} /><circle cx="34" cy="202" r="6" style={{ fill: 'var(--coin)' }} />
          </g>
        </svg>
        <div style={{ position: 'relative', zIndex: 1, maxWidth: 'calc(100% - 130px)' }}>
          <div className="muted" style={{ fontSize: 13 }}>เก็บได้แล้วรวม</div>
          <div key={cheer} className={'fig' + (cheer ? ' pop' : '')} style={{ fontSize: 'clamp(30px, 10vw, 42px)', lineHeight: 1.15 }}>{baht(total)}</div>
          <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.55 }}>ตั้งใจเก็บเดือนละ {baht(monthly)}<br />หยอดแล้ว {goals.filter(deposited).length} จาก {goals.length} กระปุก</p>
        </div>
        <img key={'m' + cheer} className={'mascot' + (cheer ? ' jump' : '')} src={cheer ? SEAMUS.happy : SEAMUS.cozy} alt="" width={140} height={176} style={{ position: 'absolute', right: 6, bottom: 0, width: 140, height: 176, objectFit: 'contain', objectPosition: '50% 100%' }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '24px 4px 10px' }}>
        <h2 className="h2">กระปุกของเรา</h2>
        <span className="small muted">เหรียญ 1 เหรียญคือ 10%</span>
      </div>
      <div className="group">
        {goals.map((x, i) => {
          const frac = Math.min(1, x.saved / Math.max(1, x.target))
          return (
            <div key={x.id}>
              {i > 0 && <div className="row-line" style={{ marginLeft: 20 }} />}
              <button onClick={() => setOpen(x.id)} aria-label={`${x.name} เก็บได้ ${Math.round(frac * 100)}% แตะเพื่อดูและหยอด`} style={{ display: 'block', width: '100%', padding: '16px 20px', border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ fontSize: 15, fontWeight: 600 }}>{x.name}<span style={{ fontWeight: 400, fontSize: 12, marginLeft: 8, color: x.emergency ? 'var(--tomato)' : 'var(--muted)' }}>{x.emergency ? 'ทำก่อน' : x.secret ? 'กระปุกลับ แฟนไม่เห็น' : x.who === 'both' ? 'เป้าหมายคู่' : ''}</span></span>
                  <span className="fig" style={{ fontSize: 18 }}>{baht(x.saved)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
                  <span aria-hidden="true" style={{ display: 'flex', gap: 4 }}>
                    {Array.from({ length: 10 }, (_, k) => { const on = frac * 10 - k >= 0.5; return <span key={k} style={{ width: 16, height: 16, borderRadius: 8, background: on ? 'var(--coin)' : 'var(--coin-off)', boxShadow: on ? 'inset 0 0 0 2px rgba(74,52,40,.18)' : 'none', transform: `scale(${on ? 1 : .8})`, transition: 'transform .45s cubic-bezier(.3,1.7,.5,1)' }} /> })}
                  </span>
                  <span className="small muted">{deposited(x) ? 'เดือนนี้หยอดแล้ว' : eta(x)}</span>
                </div>
              </button>
            </div>
          )
        })}
      </div>
      <button className="btn ghost" onClick={() => setCreating(true)} style={{ marginTop: 12 }}>สร้างกระปุกใหม่</button>
      <p className="small muted" style={{ margin: '12px 4px 0', fontSize: 13 }}>{s.me.name}เก็บเดือนละ {baht(byMe)} {s.partner.name}เก็บเดือนละ {baht(byPartner)}{plan.emergencyTopUp > 0 ? ` แผนเดือนนี้เติมเงินฉุกเฉินเพิ่มอีก ${baht(plan.emergencyTopUp)}` : ''}</p>

      {g && (
        <Sheet title={g.name} onClose={() => setOpen(null)}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
            <span className="fig" style={{ fontSize: 30 }}>{baht(g.saved)}</span>
            <span className="muted" style={{ fontSize: 13 }}>จากเป้า {baht(g.target)} {eta(g)}</span>
          </div>
          {g.emergency && <p style={{ margin: '10px 0 0', padding: '10px 14px', borderRadius: 16, background: 'var(--c-butter)', fontSize: 12, lineHeight: 1.6 }}>กระปุกนี้ทำก่อน เป้าคือค่าใช้จ่ายบ้าน 3 เดือน มีเรื่องฉุกเฉินจะได้ไม่ต้องรูดบัตรเพิ่มหนี้</p>}
          <EditField label="เป้าหมาย" value={g.target} onSave={(n) => actions.updateGoal(g.id, { target: n })} />
          <EditField label="เก็บเดือนละ" value={g.monthly} onSave={(n) => actions.updateGoal(g.id, { monthly: n })} divider={false} />
          {!g.secret && (<>
            <div className="small muted" style={{ marginTop: 8, fontSize: 13 }}>ใครหยอด</div>
            <div style={{ marginTop: 6 }}><Seg label="ใครหยอดกระปุกนี้" value={g.who} onChange={(v) => actions.updateGoal(g.id, { who: v })} options={[['me', s.me.name], ['partner', s.partner.name], ['both', 'คนละครึ่ง']]} /></div>
          </>)}
          <button className="btn" onClick={() => { if (g.monthly > 0) { actions.deposit(g.id, g.monthly); setCheer((c) => c + 1); actions.say(`หยอด${g.name} ${baht(g.monthly)} แล้ว`) } }} style={{ marginTop: 18 }} disabled={g.monthly <= 0}>
            {deposited(g) ? `หยอดเพิ่มอีก ${baht(g.monthly)}` : `หยอดเดือนนี้ ${baht(g.monthly)}`}
          </button>
        </Sheet>
      )}
      {creating && <NewGoal onClose={() => setCreating(false)} />}
    </div>
  )
}

function NewGoal({ onClose }: { onClose: () => void }) {
  const { s, actions } = useStore()
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [monthly, setMonthly] = useState('')
  const [secret, setSecret] = useState(false)
  const [err, setErr] = useState('')
  const save = () => {
    if (!name.trim()) return setErr('ตั้งชื่อกระปุกก่อน')
    if (!(Number(target) > 0)) return setErr('ใส่เป้าหมายเป็นจำนวนเงิน')
    actions.addGoal({ name: name.trim(), target: Number(target), saved: 0, monthly: Number(monthly) || 0, who: secret ? s.actingAs : 'both', secret, owner: s.actingAs })
    actions.say(`สร้างกระปุก${name.trim()}แล้ว`)
    onClose()
  }
  return (
    <Sheet title="สร้างกระปุกใหม่" onClose={onClose}>
      <label className="small muted" htmlFor="g-name" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>ชื่อกระปุก</label>
      <input id="g-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น ทริปญี่ปุ่น" style={{ marginTop: 4 }} />
      <label className="small muted" htmlFor="g-target" style={{ display: 'block', marginTop: 12, fontSize: 13 }}>เป้าหมาย (บาท)</label>
      <input id="g-target" className="field" type="number" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} style={{ marginTop: 4 }} />
      <label className="small muted" htmlFor="g-monthly" style={{ display: 'block', marginTop: 12, fontSize: 13 }}>เก็บเดือนละ (บาท)</label>
      <input id="g-monthly" className="field" type="number" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} style={{ marginTop: 4 }} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 12 }}>
        <div><div style={{ fontSize: 14 }}>กระปุกลับ</div><div className="small muted">ใช้เงินส่วนตัว แฟนไม่เห็นกระปุกนี้เลย</div></div>
        <Switch on={secret} onChange={setSecret} label="กระปุกลับ" />
      </div>
      {err && <div role="alert" style={{ color: 'var(--tomato)', fontSize: 13, marginTop: 10 }}>{err}</div>}
      <button className="btn" onClick={save} style={{ marginTop: 18 }}>สร้างกระปุก</button>
    </Sheet>
  )
}

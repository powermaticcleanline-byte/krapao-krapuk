import { useMemo, useState } from 'react'
import { baht, useStore } from '../store/store'
import { isOpen, simulatePayoff } from '../logic/money'
import { coupleStreak, monthsFromNow, todayISO } from '../logic/dates'
import { Clover, Header, SEAMUS, sparkPath } from '../components/ui'
import type { Route } from '../components/nav'

type P = { x: number; y: number }
const W = 350
const seg = (a: P, b: P): P[] => [a, { x: a.x, y: a.y - 46 }, { x: b.x, y: b.y + 46 }, b]
const bez = (p: P[], t: number): P => { const u = 1 - t; return { x: u ** 3 * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t ** 3 * p[3].x, y: u ** 3 * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t ** 3 * p[3].y } }
const split = (p: P[], t: number): P[] => { const L = (a: P, b: P) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); const a = L(p[0], p[1]), b = L(p[1], p[2]), c = L(p[2], p[3]), d = L(a, b), e = L(b, c); return [p[0], a, d, L(d, e)] }
const C = (p: P[]) => `C${p[1].x} ${p[1].y} ${p[2].x} ${p[2].y} ${p[3].x.toFixed(1)} ${p[3].y.toFixed(1)}`
const BG = ['var(--c-butter)', 'var(--c-rose)', 'var(--c-mint)', 'var(--c-sky)', 'var(--c-lilac)']

export default function Journey({ go }: { go: (r: Route) => void }) {
  const { s, plan, actions } = useStore()
  const [bonus, setBonus] = useState(false)
  const [sel, setSel] = useState(0)
  const [nudged, setNudged] = useState(false)
  const open = s.debts.filter(isOpen)
  const base = useMemo(() => simulatePayoff(open, plan.extra, s.rules.method), [open, plan.extra, s.rules.method])
  const now = useMemo(() => simulatePayoff(open, plan.extra, s.rules.method, bonus ? 20000 : 0), [open, plan.extra, s.rules.method, bonus])
  const order = [...open].sort((a, b) => (now.closeMonth[a.id] ?? 999) - (now.closeMonth[b.id] ?? 999))
  const n = order.length
  const H = 90 * (n + 1) + 50
  const nodes: P[] = [{ x: 44, y: H - 40 }, ...order.map((_, k) => ({ x: k % 2 === 0 ? W - 60 : 70, y: H - 40 - 80 * (k + 1) })), { x: 236, y: 30 }]
  const first = order[0]
  const lump = bonus ? 20000 : 0
  const frac = first ? Math.min(0.96, Math.max(0.04, 1 - Math.max(0, first.balance - lump) / first.original)) : 1
  const s0 = seg(nodes[0], nodes[1] ?? nodes[nodes.length - 1])
  const pt = bez(s0, frac)
  const full = `M${nodes[0].x} ${nodes[0].y}` + nodes.slice(1).map((p, k) => C(seg(nodes[k], p))).join('')
  const walked = `M${nodes[0].x} ${nodes[0].y}` + C(split(s0, frac))
  const today = s.days[todayISO()] ?? {}
  const streak = coupleStreak(s.days, new Date(), s.freezes)
  const other = s.actingAs === 'me' ? 'partner' : 'me'
  const otherName = other === 'me' ? s.me.name : s.partner.name
  const chosen = order[Math.min(sel, Math.max(0, n - 1))]
  const note = (id: string) => {
    const d = open.find((x) => x.id === id)!
    if (d.kind === 'hirePurchase') return 'เช่าซื้อดอกเบี้ยคงที่ จ่ายตามงวดจนครบ โปะทีละนิดไม่ช่วยลดดอกเบี้ย'
    const i = order.findIndex((x) => x.id === id)
    return i === 0 ? `ก้อนที่โปะอยู่ตอนนี้ ปิดได้แล้วค่างวด ${baht(plan.lines.find((l) => l.id === id)?.min ?? 0)} จะไหลไปโปะก้อนถัดไป` : 'พอก้อนก่อนหน้าปิด เงินงวดเดิมทั้งหมดจะมาโปะก้อนนี้'
  }

  return (
    <div className="screen">
      <Header back={() => go('home')} title={<>เส้นทางของเรา <Clover size={20} /></>} />

      <div className="group" style={{ marginTop: 10, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 'none', width: 52, height: 52, borderRadius: 26, background: 'var(--accent-soft)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1, color: 'var(--accent)' }}>
          <span className="fig" style={{ fontSize: 22 }}>{streak}</span><span style={{ fontSize: 10 }}>วัน</span>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>สตรีคคู่ จดด้วยกันทุกวัน</div>
          <div className="small muted" style={{ marginTop: 2 }}>{today[s.actingAs] ? 'ฉันจดแล้ววันนี้' : 'ฉันยังไม่ได้จดวันนี้'} {otherName}{today[other] ? 'จดแล้ว' : nudged ? ' ไซมัสไปสะกิดให้แล้ว' : 'ยังไม่ได้จด'}</div>
        </div>
        {!today[s.actingAs] ? (
          <button className="chip" onClick={() => actions.markNoSpend()} style={{ background: 'var(--accent)', color: 'var(--white)' }}>วันนี้ไม่ได้ใช้เงิน</button>
        ) : !today[other] && (
          <button className="chip" onClick={() => { setNudged(true); actions.say(`ส่งสติ๊กเกอร์ไซมัสสะกิด${otherName}แล้ว`) }} disabled={nudged} style={{ background: nudged ? 'var(--bg)' : 'var(--accent)', color: nudged ? 'var(--muted)' : 'var(--white)' }}>{nudged ? 'สะกิดแล้ว' : `สะกิด${otherName}`}</button>
        )}
      </div>

      {n === 0 ? (
        <div style={{ textAlign: 'center', marginTop: 40 }}>
          <img src={SEAMUS.happy} alt="" width={200} height={200} style={{ objectFit: 'contain' }} />
          <p className="h2">ถึงปลายทางแล้ว ปลอดหนี้</p>
        </div>
      ) : (
        <div style={{ position: 'relative', width: W, height: H, margin: '6px auto 0' }}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
            <path d={full} fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray="2 16" style={{ stroke: 'var(--hair)' }} />
            <path d={walked} fill="none" strokeWidth="10" strokeLinecap="round" style={{ stroke: 'var(--clover)' }} />
            <g filter="url(#crayon)">
              <path className="tw" d={sparkPath(270, 20, 8)} style={{ fill: 'var(--spark)' }} />
              <path className="tw tw2" d={sparkPath(206, 48, 5)} style={{ fill: 'var(--confetti-1)' }} />
              <rect x="160" y={H - 80} width="7" height="12" rx="2" transform={`rotate(24 163 ${H - 74})`} style={{ fill: 'var(--confetti-2)' }} />
              <g transform={`translate(176 ${H / 2}) rotate(-12)`} style={{ fill: 'var(--clover)' }}><circle cx="-4" cy="-4" r="4" /><circle cx="4" cy="-4" r="4" /><circle cx="-4" cy="4" r="4" /><circle cx="4" cy="4" r="4" /></g>
            </g>
          </svg>
          <div className="small muted" style={{ position: 'absolute', left: nodes[0].x, top: nodes[0].y + 22, transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>จุดเริ่ม</div>
          {order.map((d, k) => {
            const p = nodes[k + 1], right = p.x > W / 2, faster = (base.closeMonth[d.id] ?? 0) - (now.closeMonth[d.id] ?? 0)
            return (
              <div key={d.id}>
                <button onClick={() => setSel(k)} aria-pressed={sel === k} aria-label={`${d.name} ปิดราว ${monthsFromNow(now.closeMonth[d.id] ?? 0)}`}
                  style={{ position: 'absolute', left: p.x - 26, top: p.y - 26, width: 52, height: 52, borderRadius: 26, border: 0, background: BG[s.debts.findIndex((x) => x.id === d.id) % BG.length], boxShadow: sel === k ? '0 0 0 4px var(--bg), 0 0 0 6px var(--accent)' : '0 6px 14px -6px rgba(74,52,40,.35)', fontFamily: 'var(--display)', fontSize: 20, cursor: 'pointer' }}>{k + 1}</button>
                <div style={{ position: 'absolute', top: p.y - 22, left: right ? p.x - 186 : p.x + 36, width: 150, textAlign: right ? 'right' : 'left', pointerEvents: 'none' }}>
                  <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>{d.name}</div>
                  <div className="small muted">ปิดราว {monthsFromNow(now.closeMonth[d.id] ?? 0)}</div>
                  {faster > 0 && <div className="small pop" style={{ fontWeight: 600, color: 'var(--accent)' }}>เร็วขึ้น {faster} เดือน</div>}
                </div>
              </div>
            )
          })}
          <div style={{ position: 'absolute', left: 92, top: 6, width: 128, textAlign: 'right' }}>
            <div className="fig" style={{ fontSize: 18, lineHeight: 1.2 }}>ปลอดหนี้</div>
            <div className="small muted">ราว {monthsFromNow(now.months)}</div>
            {base.months - now.months > 0 && <div className="small pop" style={{ fontWeight: 600, color: 'var(--accent)' }}>เร็วขึ้น {base.months - now.months} เดือน</div>}
          </div>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ position: 'absolute', left: 236 - 17, top: 30 - 17, color: 'var(--accent)' }}><path d="M6 21V4" /><path d="M6 4h11l-2 4 2 4H6" style={{ fill: 'var(--accent-soft)' }} /></svg>
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: 64, height: 76, transform: `translate(${pt.x - 32}px, ${pt.y - 70}px)`, transition: 'transform .9s cubic-bezier(.3,1.2,.5,1)' }}>
            <img src={SEAMUS.cozy} alt="" width={64} height={76} style={{ width: 64, height: 76, objectFit: 'contain', objectPosition: '50% 100%' }} />
          </div>
        </div>
      )}

      {chosen && (
        <div className="group" style={{ padding: '14px 16px', marginTop: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{sel + 1}. {chosen.name}</div>
            <div className="small muted">อีก {now.closeMonth[chosen.id] ?? '-'} เดือน</div>
          </div>
          <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{note(chosen.id)}</div>
          <button className="btn ghost" onClick={() => setBonus(!bonus)} aria-pressed={bonus} style={{ height: 44, fontSize: 14, marginTop: 10 }}>{bonus ? 'เอาเงินพิเศษ ฿20,000 ออก' : 'ลองใส่เงินพิเศษ ฿20,000 ไปโปะ'}</button>
          <p className="small muted" style={{ margin: '8px 0 0' }}>คำนวณจากแผนเดือนนี้ โปะเดือนละ {baht(plan.extra)} ดอกเบี้ยรวมที่เหลือราว {baht(now.interest)}</p>
        </div>
      )}
    </div>
  )
}

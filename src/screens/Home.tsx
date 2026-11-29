import { useMemo, useState, type CSSProperties } from 'react'
import { baht, useStore, whoName } from '../store/store'
import { isOpen, paidFraction, prepayOrder, type Debt } from '../logic/money'
import { daysUntilDue } from '../logic/dates'
import { Confetti, Icon, ICON, SEAMUS, Sheet, sparkPath, Clover } from '../components/ui'
import type { Route } from '../components/nav'

const CARD_BG = ['var(--c-butter)', 'var(--c-rose)', 'var(--c-mint)', 'var(--c-sky)', 'var(--c-lilac)']
const KIND_ICON: Record<Debt['kind'], string> = { card: ICON.card, revolving: ICON.bag, installment: ICON.bag, hirePurchase: ICON.car }
const PEEK = 46, CARD_H = 156

export default function Home({ go }: { go: (r: Route) => void }) {
  const { s, plan, actions } = useStore()
  const [sel, setSel] = useState(0)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [tip, setTip] = useState(0)
  const [jump, setJump] = useState(0)
  const [confirmDel, setConfirmDel] = useState<Debt | null>(null)
  const [done, setDone] = useState<{ name: string; amt: number; note: string } | null>(null)

  const me = s.actingAs
  const month = new Date().toISOString().slice(0, 7)
  // หนี้ส่วนตัวของอีกคน: ไม่ให้เห็นก็ไม่โชว์ แค่ยอดรวมก็ซ่อนชื่อและรายละเอียด
  const other = me === 'me' ? 'partner' : 'me'
  const cards = useMemo(() => s.debts.filter(isOpen).filter((d) => !(d.owner === other && d.visibility === 'hidden')), [s.debts, other])
  const hiddenDetail = (d: Debt) => d.owner === other && d.visibility === 'total'
  const ownerName = (d: Debt) => (d.owner === 'partner' ? s.partner.name : s.me.name)
  const label = (d: Debt) => (hiddenDetail(d) ? `หนี้ส่วนตัวของ${ownerName(d)}` : d.name)
  const paidThisMonth = (d: Debt) => s.txs.some((t) => t.source === 'debt' && t.refId === d.id && t.date.startsWith(month))
  const line = (d: Debt) => plan.lines.find((l) => l.id === d.id)
  const active = cards[Math.min(sel, Math.max(0, cards.length - 1))]
  const frac = paidFraction(s.debts)
  const total = s.debts.reduce((a, d) => a + d.balance, 0)

  const dueSoon = cards.filter((d) => !paidThisMonth(d) && daysUntilDue(d.dueDay) <= 3).sort((a, b) => daysUntilDue(a.dueDay) - daysUntilDue(b.dueDay))[0]
  const target = prepayOrder(s.debts, s.rules.method)[0]
  const tips: [keyof typeof SEAMUS, string][] = [
    dueSoon ? ['alert', `อีก ${daysUntilDue(dueSoon.dueDay)} วันครบกำหนด${label(dueSoon)} ควรจ่าย ${baht(line(dueSoon)?.shouldPay ?? 0)}`] : ['cozy', `เดือนนี้ควรจ่ายหนี้รวม ${baht(plan.mins + plan.extra)} ไซมัสจำไว้ให้แล้ว`],
    target ? ['cozy', `โปะ${label(target)}ก่อนนะ ${s.rules.method === 'avalanche' ? 'ดอกแพงสุด' : 'ก้อนเล็กสุด'}`] : ['happy', 'ไม่มีหนี้ให้โปะแล้ว เก่งที่สุด'],
    ['happy', frac > 0.25 ? `ปลดไปแล้ว ${Math.round(frac * 100)}% เกินหนึ่งในสี่แล้ว` : `ปลดไปแล้ว ${Math.round(frac * 100)}% ค่อยๆ ไปด้วยกัน`]
  ]
  const [mood, say] = jump && done ? (['happy', `จ่าย${done.name}แล้ว เก่งมาก`] as const) : tips[tip % tips.length]

  const commit = () => {
    const n = Number(draft)
    if (active && draft !== '' && Number.isFinite(n) && n >= 0) { actions.setDebtBalance(active.id, n); actions.say(`อัปเดตยอด${active.name}เป็น ${baht(n)} แล้ว`) }
    setEditing(false)
  }
  const pay = () => {
    if (!active) return
    const amt = Math.min(line(active)?.shouldPay ?? 0, active.balance)
    if (amt <= 0) return
    actions.payDebt(active.id, amt)
    const left = active.balance - amt
    setDone({ name: active.name, amt, note: left <= 0.5 ? 'ปิดหนี้ก้อนนี้ได้แล้ว ไซมัสภูมิใจมาก' : `เหลือ ${baht(left)} หนี้ทั้งหมดเหลือ ${baht(total - amt)}` })
    setJump((j) => j + 1)
  }

  return (
    <div className="screen">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
        <h1 className="h1">กระเป๋ากระปุก <Clover size={22} /></h1>
        <button onClick={() => go('couple')} aria-label="เราสองคน ตั้งค่าและเชิญแฟน" style={{ display: 'flex', alignItems: 'center', height: 44, border: 0, background: 'transparent', cursor: 'pointer', padding: 0 }}>
          <Avatar ch={s.me.initial} bg="var(--c-sky)" />
          <Avatar ch={s.partner.joined ? s.partner.initial : '?'} bg={s.partner.joined ? 'var(--pig)' : 'var(--hair)'} style={{ marginLeft: -8 }} />
        </button>
      </div>

      <div style={{ position: 'relative', marginTop: 46, minHeight: 168, borderRadius: 28, backgroundColor: 'var(--c-mint)', backgroundImage: 'radial-gradient(var(--dot) 1.6px, transparent 1.8px)', backgroundSize: '14px 14px', padding: '18px 20px' }}>
        <div role="status" key={say} style={{ position: 'absolute', left: 20, top: -36, maxWidth: 'calc(100% - 170px)', padding: '7px 12px', borderRadius: '16px 16px 16px 4px', background: 'var(--surface)', boxShadow: '0 4px 14px rgba(74,52,40,.1)', fontSize: 12, lineHeight: 1.5, animation: 'fade .35s' }}>{say}</div>
        <svg aria-hidden="true" width="140" height="200" viewBox="0 0 140 200" style={{ position: 'absolute', right: 0, top: -40, pointerEvents: 'none', overflow: 'visible' }}>
          <g filter="url(#crayon)">
            <path className="tw" d={sparkPath(14, 22, 8)} style={{ fill: 'var(--spark)' }} />
            <path className="tw tw2" d={sparkPath(130, 70, 5)} style={{ fill: 'var(--spark)' }} />
            <path className="tw" d={sparkPath(112, 18, 4)} style={{ fill: 'var(--confetti-1)' }} />
            <rect x="4" y="64" width="7" height="12" rx="2" transform="rotate(22 7 70)" style={{ fill: 'var(--confetti-1)' }} />
            <rect x="132" y="128" width="7" height="12" rx="2" transform="rotate(-18 135 134)" style={{ fill: 'var(--confetti-2)' }} />
          </g>
        </svg>
        <div style={{ position: 'relative', zIndex: 1, maxWidth: 'calc(100% - 130px)' }}>
          <div className="small muted" style={{ fontSize: 13 }}>หนี้ที่เหลือของเรา</div>
          <div className="fig" style={{ fontSize: 'clamp(30px, 10vw, 40px)', lineHeight: 1.15, whiteSpace: 'nowrap' }}>{s.reminders.hideHome ? '฿ • • • • •' : baht(total)}</div>
          <button onClick={() => go('journey')} aria-label={`ปลดหนี้แล้ว ${Math.round(frac * 100)} เปอร์เซ็นต์ ดูเส้นทางของเรา`} style={{ display: 'block', marginTop: 12, border: 0, background: 'transparent', padding: 0, cursor: 'pointer', textAlign: 'left' }}>
            <span aria-hidden="true" style={{ display: 'flex', gap: 3 }}>
              {Array.from({ length: 10 }, (_, k) => <Clover key={k} size={17} rotate={0} crayon={false} color={frac * 10 - k >= 0.5 ? 'var(--clover)' : 'var(--clover-off)'} />)}
            </span>
            <span style={{ display: 'block', fontSize: 12, marginTop: 6, textDecoration: 'underline', textUnderlineOffset: 3 }}>ปลดแล้ว {Math.round(frac * 100)}% ดูเส้นทางของเรา</span>
          </button>
        </div>
        <button onClick={() => { setTip((t) => t + 1); setDone(null); setJump((j) => j + 1) }} aria-label="จิ้มน้องไซมัส" style={{ position: 'absolute', right: -6, bottom: 0, width: 150, height: 196, border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}>
          <img key={jump} className="mascot jump" src={SEAMUS[mood]} alt="" width={150} height={196} style={{ width: 150, height: 196, objectFit: 'contain', objectPosition: '50% 100%' }} />
        </button>
      </div>

      {cards.length === 0 ? (
        <div style={{ textAlign: 'center', marginTop: 40 }}>
          <img src={SEAMUS.happy} alt="" width={160} height={160} style={{ objectFit: 'contain' }} />
          <p className="h2" style={{ marginTop: 8 }}>ยังไม่มีหนี้ในกระเป๋า</p>
          <p className="muted" style={{ fontSize: 14 }}>เพิ่มหนี้ก้อนแรก แล้วไซมัสจะวางแผนจ่ายให้</p>
          <button className="btn" onClick={() => go('add-debt')} style={{ marginTop: 12 }}>เพิ่มหนี้</button>
        </div>
      ) : (
        <div style={{ position: 'relative', height: (cards.length - 1) * PEEK + CARD_H + (cards.findIndex((c) => c.id === active?.id) === cards.length - 1 ? 0 : CARD_H - PEEK), marginTop: 20, transition: 'height .4s' }}>
          {cards.map((d, i) => {
            const on = d.id === active?.id
            const idx = cards.findIndex((c) => c.id === active?.id)
            const top = i * PEEK + (i > idx ? CARD_H - PEEK : 0)
            const l = line(d)
            const hidden = hiddenDetail(d)
            return (
              <div key={d.id} className="deal" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: CARD_H, borderRadius: 24, background: CARD_BG[s.debts.findIndex((x) => x.id === d.id) % CARD_BG.length], boxShadow: on ? 'var(--lift)' : '0 -4px 12px -6px rgba(74,52,40,.16)', transform: `translateY(${top}px)`, transition: 'transform .55s cubic-bezier(.34,1.35,.5,1)', animationDelay: `${80 + i * 90}ms` }}>
                <button onClick={() => { setSel(i); setEditing(false) }} aria-expanded={on} aria-label={`เปิดการ์ด${hidden ? 'หนี้ส่วนตัว' : d.name}`}
                  style={{ display: 'flex', width: '100%', height: PEEK, padding: '0 20px', alignItems: 'center', justifyContent: 'space-between', border: 0, background: 'transparent', cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 14, background: 'rgba(255,255,255,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={d.owner === 'both' && d.kind === 'installment' ? ICON.home : KIND_ICON[d.kind]} size={16} width={1.9} /></span>
                    <span style={{ fontSize: 15, fontWeight: 600 }}>{label(d)}</span>
                  </span>
                  <span className="fig" style={{ fontSize: 21 }}>{s.reminders.hideHome ? '• • •' : baht(d.balance)}</span>
                </button>
                {on && !hidden && (
                  <div style={{ padding: '0 20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }} className="muted">
                      <span>ของ{whoName(s, d.owner)} ดอกเบี้ย {d.ratePct}%</span>
                      <span>{paidThisMonth(d) ? 'เดือนนี้จ่ายแล้ว' : `ครบวันที่ ${d.dueDay} อีก ${daysUntilDue(d.dueDay)} วัน`}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                      <div className="bar-track" style={{ flex: 1 }}><div className="bar-fill" style={{ transform: `scaleX(${Math.max(0, 1 - d.balance / d.original)})` }} /></div>
                      <span style={{ fontSize: 12 }}>{l && l.extra > 0 ? `ขั้นต่ำ ${baht(l.min)} + โปะ ${baht(l.extra)}` : `ขั้นต่ำ ${baht(l?.min ?? 0)}`}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
                      {!editing ? (
                        <>
                          <button onClick={pay} style={{ flex: 1, height: 44, borderRadius: 22, border: 0, background: 'var(--accent)', color: 'var(--white)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>จ่ายงวดนี้แล้ว {baht(l?.shouldPay ?? 0)}</button>
                          <button className="icon-btn" onClick={() => { setDraft(String(d.balance)); setEditing(true) }} aria-label={`แก้ยอดคงเหลือ${d.name}`} title="แก้ยอดคงเหลือ" style={{ background: 'rgba(255,255,255,.7)' }}><Icon d={ICON.pencil} size={18} /></button>
                        </>
                      ) : (
                        <>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1, height: 44, padding: '0 14px', borderRadius: 22, background: 'var(--surface)' }}>
                            <span aria-hidden="true" className="fig" style={{ fontSize: 18 }}>฿</span>
                            <input autoFocus type="number" inputMode="decimal" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={`ยอดคงเหลือใหม่ของ${d.name}`}
                              onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false) }}
                              style={{ width: '100%', minWidth: 0, border: 0, background: 'transparent', textAlign: 'right', fontFamily: 'var(--display)', fontSize: 19, color: 'var(--ink)', outline: 'none' }} />
                          </span>
                          <button className="icon-btn" onClick={commit} aria-label="บันทึกยอดใหม่" style={{ background: 'var(--accent)', color: 'var(--white)' }}><Icon d={ICON.check} size={18} width={2.6} /></button>
                          <button className="icon-btn" onClick={() => setEditing(false)} aria-label="ยกเลิก" style={{ background: 'rgba(255,255,255,.7)' }}><Icon d={ICON.close} size={14} width={2.6} /></button>
                          {d.owner !== other && <button className="icon-btn" onClick={() => setConfirmDel(d)} aria-label={`ลบ${d.name}`} title="ลบหนี้ก้อนนี้" style={{ background: 'rgba(255,255,255,.7)', color: 'var(--tomato)' }}><Icon d={ICON.trash} size={18} /></button>}
                        </>
                      )}
                    </div>
                  </div>
                )}
                {on && hidden && <p className="muted" style={{ padding: '0 20px', fontSize: 13, margin: 0 }}>{ownerName(d)}ตั้งให้เห็นแค่ยอดรวมของหนี้ก้อนนี้</p>}
              </div>
            )
          })}
        </div>
      )}

      {confirmDel && (
        <Sheet title={`ลบ${confirmDel.name}?`} onClose={() => setConfirmDel(null)}>
          <p style={{ margin: '0 0 16px' }}>หนี้ก้อนนี้จะหายจากทั้งสองเครื่อง ประวัติแก้ยอดของก้อนนี้จะหายด้วย รายการจ่ายหนี้ที่จดไว้ในรายรับจ่ายยังอยู่ ลบแล้วกู้คืนไม่ได้</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setConfirmDel(null)} style={{ flex: 1, height: 44, borderRadius: 22, border: 0, background: 'var(--hair)', color: 'var(--ink)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>เก็บไว้</button>
            <button onClick={() => { actions.deleteDebt(confirmDel.id); setConfirmDel(null); setEditing(false); setSel(0) }} style={{ flex: 1, height: 44, borderRadius: 22, border: 0, background: 'var(--tomato)', color: 'var(--white)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>ลบหนี้</button>
          </div>
        </Sheet>
      )}

      {done && (
        <Sheet title="จ่ายสำเร็จ" onClose={() => setDone(null)}>
          <div style={{ position: 'relative', textAlign: 'center' }}>
            <Confetti />
            <img className="cheer" src={SEAMUS.happy} alt="น้องไซมัสดีใจ ถือมือถือที่ขึ้นว่าชำระหนี้สำเร็จ" width={200} height={200} style={{ objectFit: 'contain', position: 'relative' }} />
            <div className="fig" style={{ fontSize: 24 }}>จ่าย{done.name}แล้ว</div>
            <div className="fig" style={{ fontSize: 42, color: 'var(--accent)', lineHeight: 1.2 }}>{baht(done.amt)}</div>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>{done.note}</p>
            <p className="small muted" style={{ marginTop: 4 }}>บันทึกเป็นรายจ่ายหมวดจ่ายหนี้ให้แล้ว</p>
            <button className="btn" onClick={() => setDone(null)} style={{ marginTop: 16 }}>เยี่ยมเลย</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

export function Avatar({ ch, bg, style, size = 34 }: { ch: string; bg: string; style?: CSSProperties; size?: number }) {
  return <span aria-hidden="true" style={{ width: size, height: size, borderRadius: size / 2, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--display)', fontSize: size * 0.44, boxShadow: '0 0 0 3px var(--bg)', ...style }}>{ch}</span>
}

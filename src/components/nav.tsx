import { useEffect, useRef, useState } from 'react'
import { Icon, ICON, Sheet } from './ui'
import { EXPENSE_CATS, useStore } from '../store/store'
import type { TxKind } from '../store/store'

export type Route = 'home' | 'ledger' | 'save' | 'me' | 'journey' | 'bonus' | 'add-debt' | 'add-bill' | 'couple' | 'plan' | 'daily'
export const TAB_ROUTES: Route[] = ['home', 'ledger', 'save', 'me']

const TABS: [Route, string, string][] = [['home', 'เดือนนี้', ICON.wallet], ['ledger', 'รายรับจ่าย', ICON.ledger], ['save', 'เงินเก็บ', ICON.jar], ['me', 'บ้านเรา', ICON.home]]

export function TabBar({ route, go, quick }: { route: Route; go: (r: Route) => void; quick: (k: TxKind) => void }) {
  const [open, setOpen] = useState(false)
  const items: [string, string, string, () => void][] = [
    ['รายจ่าย', 'var(--c-rose)', ICON.ledger, () => quick('expense')],
    ['รายรับ', 'var(--c-mint)', ICON.income, () => quick('income')],
    ['เงินพิเศษ', 'var(--c-butter)', ICON.star, () => go('bonus')],
    ['บิลประจำ', 'var(--c-sky)', ICON.play, () => go('add-bill')],
    ['หยอดกระปุก', 'var(--c-lilac)', ICON.jar, () => go('save')],
    ['หนี้ใหม่', 'var(--accent-soft)', ICON.plus, () => go('add-debt')]
  ]
  const ang = [164, 135, 106, 74, 45, 16]
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open])
  return (
    <>
      <div onClick={() => setOpen(false)} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 20, background: 'rgba(255,252,246,.9)', opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none', transition: 'opacity .25s' }} />
      <div style={{ position: 'fixed', left: '50%', bottom: 'calc(env(safe-area-inset-bottom) + 18px)', transform: 'translateX(-50%)', width: 'min(100% - 32px, 408px)', zIndex: 21 }}>
        <div role="menu" aria-label="เพิ่มรายการ" aria-hidden={!open} style={{ position: 'absolute', left: '50%', bottom: 72, width: 0, height: 0, pointerEvents: open ? 'auto' : 'none' }}>
          {items.map(([label, bg, icon, act], i) => {
            const a = ang[i] * Math.PI / 180, x = Math.round(Math.cos(a) * 132), y = Math.round(-Math.sin(a) * 132)
            return (
              <button key={label} role="menuitem" tabIndex={open ? 0 : -1} onClick={() => { setOpen(false); act() }}
                style={{ position: 'absolute', left: -38, top: -40, width: 76, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, border: 0, background: 'transparent', cursor: 'pointer', padding: 0,
                  transform: open ? `translate(${x}px, ${y}px)` : 'translate(0, 40px) scale(.3)', opacity: open ? 1 : 0,
                  transition: `transform .42s cubic-bezier(.3,1.6,.5,1) ${open ? i * 40 : 0}ms, opacity .2s ${open ? i * 40 : 0}ms` }}>
                <span style={{ width: 56, height: 56, borderRadius: 28, background: bg, boxShadow: '0 10px 20px -12px rgba(74,52,40,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={icon} size={24} width={2} /></span>
                <span style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>{label}</span>
              </button>
            )
          })}
        </div>
        <nav aria-label="เมนูหลัก" style={{ height: 64, borderRadius: 32, background: 'var(--surface)', boxShadow: '0 12px 30px -14px rgba(74,52,40,.3)', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', alignItems: 'center', padding: '0 4px' }}>
          {TABS.slice(0, 2).map((t) => <Tab key={t[0]} t={t} route={route} go={go} />)}
          <div style={{ position: 'relative', height: 52 }}>
            <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'ปิดเมนูเพิ่มรายการ' : 'เพิ่มรายการ'}
              style={{ position: 'absolute', left: '50%', top: -22, width: 62, height: 62, marginLeft: -31, borderRadius: 31, border: 0, background: open ? 'var(--ink)' : 'var(--accent)', color: 'var(--white)', boxShadow: '0 10px 22px -10px rgba(62,110,35,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
              <Icon d={ICON.plus} size={28} width={2.8} style={{ transform: `rotate(${open ? 45 : 0}deg)`, transition: 'transform .35s cubic-bezier(.3,1.6,.5,1)' }} />
            </button>
          </div>
          {TABS.slice(2).map((t) => <Tab key={t[0]} t={t} route={route} go={go} />)}
        </nav>
      </div>
    </>
  )
}

function Tab({ t, route, go }: { t: [Route, string, string]; route: Route; go: (r: Route) => void }) {
  const on = t[0] === route
  return (
    <button onClick={() => go(t[0])} aria-current={on ? 'page' : undefined}
      style={{ height: 52, border: 0, background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, fontSize: 11, fontWeight: on ? 600 : 500, color: on ? 'var(--accent)' : 'var(--muted)', cursor: 'pointer' }}>
      <Icon d={t[2]} size={20} width={2.1} />{t[1]}
    </button>
  )
}

/** แผ่นจดด่วน เปิดจากปุ่ม + ได้ทุกหน้า */
export function QuickAdd({ kind: initial, onClose }: { kind: TxKind; onClose: () => void }) {
  const { s, actions } = useStore()
  const [kind, setKind] = useState<TxKind>(initial)
  const cats = (kind === 'expense' ? EXPENSE_CATS.filter((c) => c.kind === 'expense') : EXPENSE_CATS.filter((c) => c.kind === 'income'))
  const [cat, setCat] = useState(cats[0].name)
  const [amt, setAmt] = useState('')
  const [note, setNote] = useState('')
  const [who, setWho] = useState(s.actingAs)
  const [priv, setPriv] = useState(false)
  const [prev, setPrev] = useState(false)
  const [err, setErr] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { window.setTimeout(() => ref.current?.focus(), 80) }, [kind])
  const switchKind = (k: TxKind) => { setKind(k); setCat((k === 'expense' ? EXPENSE_CATS.filter((c) => c.kind === 'expense') : EXPENSE_CATS.filter((c) => c.kind === 'income'))[0].name) }
  const save = () => {
    const n = Number(amt)
    if (!(n > 0)) { setErr(true); ref.current?.focus(); return }
    actions.addTx({ kind, cat, amount: n, note: note.trim() || cat, who, private: kind === 'expense' && priv, pot: kind === 'expense' && prev ? 'prev' : undefined })
    onClose()
  }
  const colorOf = (n: string) => EXPENSE_CATS.find((c) => c.name === n)?.color ?? 'var(--c-sand)'
  return (
    <Sheet title={kind === 'expense' ? 'จดรายจ่าย' : 'จดรายรับ'} onClose={onClose}>
      <div className="seg" role="group" aria-label="ชนิดรายการ" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))', background: 'var(--bg)', marginTop: 4 }}>
        <button aria-pressed={kind === 'expense'} onClick={() => switchKind('expense')}>รายจ่าย</button>
        <button aria-pressed={kind === 'income'} onClick={() => switchKind('income')}>รายรับ</button>
      </div>
      <label htmlFor="qa-amt" className="small muted" style={{ display: 'block', marginTop: 14, fontSize: 13 }}>จำนวนเงิน</label>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, borderBottom: `2px solid ${err ? 'var(--tomato)' : 'var(--ink)'}` }}>
        <span aria-hidden="true" className="fig" style={{ fontSize: 28 }}>฿</span>
        <input id="qa-amt" ref={ref} className="big-input" type="number" inputMode="decimal" placeholder="0" value={amt} onChange={(e) => { setAmt(e.target.value); setErr(false) }} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </div>
      {err && <div role="alert" style={{ color: 'var(--tomato)', fontSize: 13, marginTop: 6 }}>ใส่จำนวนเงินก่อนบันทึก</div>}
      <div className="small muted" style={{ marginTop: 14, fontSize: 13 }}>หมวด</div>
      <div role="group" aria-label="หมวด" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
        {cats.map((c) => <button key={c.id} className="chip" aria-pressed={cat === c.name} onClick={() => setCat(c.name)} style={cat === c.name ? undefined : { background: colorOf(c.name) }}>{c.name}</button>)}
      </div>
      <div className="small muted" style={{ marginTop: 14, fontSize: 13 }}>{kind === 'expense' ? 'ใครจ่าย' : 'ใครได้รับ'}</div>
      <div role="group" aria-label="ใคร" style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
        <button className="chip" aria-pressed={who === 'me'} onClick={() => setWho('me')} style={who === 'me' ? undefined : { background: 'var(--c-butter)' }}>{s.me.name}</button>
        <button className="chip" aria-pressed={who === 'partner'} onClick={() => setWho('partner')} style={who === 'partner' ? undefined : { background: 'var(--c-rose)' }}>{s.partner.name}</button>
        {kind === 'expense' && (
          <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, minHeight: 44, cursor: 'pointer' }}>
            <input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} style={{ width: 20, height: 20, accentColor: 'var(--accent)' }} />ส่วนตัว
          </label>
        )}
      </div>
      {kind === 'expense' && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, minHeight: 44, marginTop: 6, cursor: 'pointer' }}>
          <input type="checkbox" checked={prev} onChange={(e) => setPrev(e.target.checked)} style={{ width: 20, height: 20, accentColor: 'var(--accent)' }} />
          จ่ายจากเงินเหลือเดือนก่อน ไม่หักงบกินอยู่เดือนนี้
        </label>
      )}
      <label htmlFor="qa-note" className="small muted" style={{ display: 'block', marginTop: 14, fontSize: 13 }}>โน้ต ไม่ใส่ก็ได้</label>
      <input id="qa-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === 'expense' ? 'เช่น ข้าวมันไก่หน้าออฟฟิศ' : 'เช่น ค่าจ้างงานพิเศษ'} style={{ marginTop: 4 }} />
      <button className="btn" onClick={save} style={{ marginTop: 18 }}>บันทึก{kind === 'expense' ? 'รายจ่าย' : 'รายรับ'}</button>
    </Sheet>
  )
}

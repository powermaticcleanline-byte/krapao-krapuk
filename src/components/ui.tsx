import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useStore } from '../store/store'

export const ICON = {
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 11v5M13.5 11v5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  play: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 9v6l5-3z',
  wifi: 'M3 9.5a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9 16.5a4.5 4.5 0 0 1 6 0M12 20h.01',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 3 6',
  plus: 'M12 5v14M5 12h14',
  chev: 'M9 5l7 7-7 7',
  card: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M7 15h4',
  bag: 'M6 9h12l-1 11H7zM9 9V7a3 3 0 0 1 6 0v2M10 14h4',
  car: 'M5 16l1.5-5a2 2 0 0 1 2-1.5h7a2 2 0 0 1 2 1.5L19 16v3h-2v-2H7v2H5zM8 14h.01M16 14h.01',
  home: 'M4 11l8-7 8 7v9H4zM10 20v-5h4v5',
  ledger: 'M5 4h11l3 3v13H5zM9 11h6M9 15h4',
  jar: 'M8 3h8v3H8zM7 6h10a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a2 2 0 0 1 2-2zM5 13h14',
  wallet: 'M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
  income: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  star: 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  cal: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4',
  chat: 'M4 5h16v11H9l-5 4z',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
  plan: 'M4 18l5-6 4 3 7-9M15 6h5v5',
  refresh: 'M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5'
}

export function Icon({ d, size = 20, width = 2, style }: { d: string; size?: number; width?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
      <path d={d} />
    </svg>
  )
}

const B = import.meta.env.BASE_URL
export const SEAMUS = { happy: `${B}seamus/seamus-happy.webp`, alert: `${B}seamus/seamus-alert.webp`, cozy: `${B}seamus/seamus-cozy.webp`, welcome: `${B}seamus/seamus-welcome.webp`, ledger: `${B}seamus/seamus-ledger.webp` }

/** ตัวกรองลายสีเทียน ใช้กับของตกแต่งเล็กๆ เท่านั้น ใส่ไว้ครั้งเดียวที่รากแอป */
export function CrayonDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', left: -9999, overflow: 'hidden' }}>
      <filter id="crayon" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={2.5} xChannelSelector="R" yChannelSelector="G" result="d" />
        <feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves={1} seed={9} result="g" />
        <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.3" result="ga" />
        <feComposite in="d" in2="ga" operator="in" />
      </filter>
    </svg>
  )
}

export function sparkPath(x: number, y: number, s: number) {
  const a = s * 0.35, b = s * 0.65
  return `M${x} ${y - s}l${a} ${b} ${b} ${a}-${b} ${a}-${a} ${b}-${a}-${b}-${b}-${a} ${b}-${a}z`
}

export function Clover({ size = 20, color = 'var(--clover)', rotate = 18, crayon = true }: { size?: number; color?: string; rotate?: number; crayon?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: -3, transform: `rotate(${rotate}deg)` }}>
      <g filter={crayon ? 'url(#crayon)' : undefined} style={{ fill: color }}>
        <circle cx="8" cy="8" r="4.8" /><circle cx="16" cy="8" r="4.8" /><circle cx="8" cy="16" r="4.8" /><circle cx="16" cy="16" r="4.8" />
      </g>
    </svg>
  )
}

export function Confetti({ width = 340, height = 220 }: { width?: number; height?: number }) {
  const bits: [number, number, string, number][] = [[40, 30, 'confetti-1', 0], [width - 50, 20, 'confetti-2', .2], [80, 0, 'confetti-3', .4], [width - 90, 70, 'confetti-1', .1], [24, 110, 'confetti-2', .5], [width - 30, 110, 'confetti-3', .3]]
  return (
    <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: 'absolute', left: '50%', top: 0, marginLeft: -width / 2, pointerEvents: 'none' }}>
      <g filter="url(#crayon)">
        {bits.map(([x, y, c, dl], i) => <rect key={i} className="conf" x={x} y={y} width="9" height="15" rx="2" style={{ fill: `var(--${c})`, animationDelay: `${dl}s` }} />)}
        <path className="conf" d={sparkPath(60, 140, 8)} style={{ fill: 'var(--spark)', animationDelay: '.25s' }} />
        <path className="conf" d={sparkPath(width - 60, 150, 8)} style={{ fill: 'var(--spark)', animationDelay: '.45s' }} />
      </g>
    </svg>
  )
}

/** ค่าที่แก้ได้: แสดงเป็นตัวเลข ต้องกดดินสอก่อน แล้วบันทึกหรือยกเลิก */
export function EditField({ label, help, value, prefix = '฿', suffix = '', onSave, onDelete, divider = true, min = 0, max, lead, color, extra }: {
  label: string; help?: string; value: number; prefix?: string; suffix?: string; onSave: (n: number) => void; onDelete?: () => void; divider?: boolean; min?: number; max?: number
  lead?: ReactNode; color?: string; extra?: ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [pop, setPop] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const pencil = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (editing) { input.current?.focus(); input.current?.select() } }, [editing])
  const done = (save: boolean) => {
    if (save) {
      const n = Number(draft)
      if (draft !== '' && Number.isFinite(n) && n >= min && (max === undefined || n <= max)) {
        onSave(n); setPop(true); window.setTimeout(() => setPop(false), 900)
      }
    }
    setEditing(false)
    window.setTimeout(() => pencil.current?.focus(), 0)
  }
  const shown = `${prefix}${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}${suffix ? ' ' + suffix : ''}`
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 58, borderBottom: divider ? '1px solid var(--hair)' : 0 }}>
      {lead}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 14 }}>{label}</div>
        {help && !editing && <div className="small muted" style={{ lineHeight: 1.4 }}>{help}</div>}
        {editing && extra}
      </div>
      {!editing ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className={'fig' + (pop ? ' pop' : '')} style={{ fontSize: 19, color, whiteSpace: 'nowrap', padding: '2px 8px', borderRadius: 8, background: pop ? 'var(--accent-soft)' : 'transparent' }}>{shown}</span>
          <button ref={pencil} className="icon-btn" onClick={() => { setDraft(String(value)); setEditing(true) }} aria-label={`แก้ไข${label}`} title="แก้ไข" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Icon d={ICON.pencil} size={18} />
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 2, height: 44, padding: '0 14px', borderRadius: 22, background: 'var(--bg)', boxShadow: 'inset 0 0 0 1.5px var(--accent)' }}>
            {prefix && <span aria-hidden="true" className="fig" style={{ fontSize: 15 }}>{prefix}</span>}
            <input ref={input} type="number" inputMode="decimal" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={label}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); done(true) } else if (e.key === 'Escape') { e.preventDefault(); done(false) } }}
              style={{ width: onDelete ? 64 : 84, border: 0, background: 'transparent', textAlign: 'right', fontFamily: 'var(--display)', fontSize: 17, color: 'var(--ink)', outline: 'none' }} />
            {suffix && <span aria-hidden="true" style={{ fontSize: 13 }}>{suffix}</span>}
          </span>
          <button className="icon-btn" onClick={() => done(true)} aria-label={`บันทึก${label}`} style={{ background: 'var(--accent)', color: 'var(--white)' }}><Icon d={ICON.check} size={18} width={2.6} /></button>
          <button className="icon-btn" onClick={() => done(false)} aria-label="ยกเลิกการแก้ไข" style={{ color: 'var(--muted)' }}><Icon d={ICON.close} size={16} width={2.6} /></button>
          {onDelete && <button className="icon-btn" onClick={() => { setEditing(false); onDelete() }} aria-label={`ลบ${label}`} title="ลบรายการ" style={{ color: 'var(--tomato)' }}><Icon d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" size={18} /></button>}
        </div>
      )}
    </div>
  )
}

/** ช่องข้อความที่แก้ได้ด้วยดินสอ เช่น ชื่อหนี้ ชื่อบิล */
export function EditText({ label, value, onSave, divider = true }: { label: string; value: string; onSave: (v: string) => void; divider?: boolean }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  const pencil = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (editing) { input.current?.focus(); input.current?.select() } }, [editing])
  const done = (save: boolean) => {
    const v = draft.trim()
    if (save && v && v !== value) onSave(v)
    setEditing(false)
    window.setTimeout(() => pencil.current?.focus(), 0)
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 58, borderBottom: divider ? '1px solid var(--hair)' : 0 }}>
      {!editing ? (
        <>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="small muted">{label}</div>
            <div style={{ fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</div>
          </div>
          <button ref={pencil} className="icon-btn" onClick={() => { setDraft(value); setEditing(true) }} aria-label={`แก้ไข${label}`} title="แก้ไข" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Icon d={ICON.pencil} size={18} />
          </button>
        </>
      ) : (
        <>
          <input ref={input} className="field" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={label}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); done(true) } else if (e.key === 'Escape') { e.preventDefault(); done(false) } }}
            style={{ flex: 1, minWidth: 0, background: 'var(--bg)', boxShadow: 'inset 0 0 0 1.5px var(--accent)' }} />
          <button className="icon-btn" onClick={() => done(true)} aria-label={`บันทึก${label}`} style={{ background: 'var(--accent)', color: 'var(--white)' }}><Icon d={ICON.check} size={18} width={2.6} /></button>
          <button className="icon-btn" onClick={() => done(false)} aria-label="ยกเลิกการแก้ไข" style={{ color: 'var(--muted)' }}><Icon d={ICON.close} size={16} width={2.6} /></button>
        </>
      )}
    </div>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const closeBtn = useRef<HTMLButtonElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  // โฟกัสปุ่มปิดครั้งเดียวตอนเปิด ไม่ใช่ทุกครั้งที่หน้าจออัปเดต (เดิมทำให้เลื่อนกลับขึ้นบนสุด)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    closeBtn.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.({ preventScroll: true }) }
  }, [])
  return (
    <>
      <div className="sheet-scrim" onClick={onClose} aria-hidden="true" />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="grab" aria-hidden="true" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="h2" style={{ fontSize: 24 }}>{title}</h2>
          <button ref={closeBtn} className="icon-btn" onClick={onClose} aria-label="ปิด" style={{ color: 'var(--muted)' }}><Icon d={ICON.close} size={18} width={2.4} /></button>
        </div>
        {children}
      </div>
    </>
  )
}

export function Seg<T extends string | number>({ options, value, onChange, label, cols }: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string; cols?: number }) {
  return (
    <div className="seg" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, name]) => <button key={String(v)} aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}
    </div>
  )
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      style={{ width: 52, height: 32, flex: 'none', border: 0, borderRadius: 16, background: on ? 'var(--accent)' : 'var(--track)', padding: 0, cursor: 'pointer', position: 'relative' }}>
      <span style={{ position: 'absolute', left: 3, top: 3, width: 26, height: 26, borderRadius: 13, background: 'var(--white)', boxShadow: '0 2px 4px rgba(74,52,40,.25)', transform: on ? 'translateX(20px)' : 'none', transition: 'transform .25s cubic-bezier(.3,1.5,.5,1)' }} />
    </button>
  )
}

export function ToastView() {
  const { toast, dismissToast } = useStore()
  if (!toast) return null
  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.text}</span>
      {toast.undo ? <button onClick={toast.undo}>ย้อนกลับ</button> : <button onClick={dismissToast} aria-label="ปิดข้อความ">ปิด</button>}
    </div>
  )
}

export function Header({ title, back, right }: { title: ReactNode; back?: () => void; right?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 6, marginLeft: back ? -10 : 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
        {back && <button className="icon-btn" onClick={back} aria-label="กลับ"><Icon d={ICON.back} /></button>}
        <h1 className="h1">{title}</h1>
      </div>
      {right}
    </div>
  )
}

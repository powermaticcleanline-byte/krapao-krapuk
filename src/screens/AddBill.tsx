import { useState } from 'react'
import { baht, useStore } from '../store/store'
import { equalShare, type Bill, type BillMode, type Owner } from '../logic/money'
import { MONTHS_LONG } from '../logic/dates'
import { Header, Icon, ICON, Seg } from '../components/ui'
import type { Route } from '../components/nav'

const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10))

export default function AddBill({ go }: { go: (r: Route) => void }) {
  const { s, actions } = useStore()
  const [kind, setKind] = useState<Bill['kind']>('sub')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [cycle, setCycle] = useState<Bill['cycle']>('month')
  const [dueMonth, setDueMonth] = useState(new Date().getMonth() + 1)
  const [day, setDay] = useState('')
  const [owner, setOwner] = useState<Owner>(s.actingAs)
  const [mode, setMode] = useState<BillMode>('solo')
  const [friends, setFriends] = useState<string[]>([])
  const [friend, setFriend] = useState('')
  const [payTo, setPayTo] = useState('')
  const [myShare, setMyShare] = useState('')
  const [err, setErr] = useState('')

  const amt = Math.max(0, Number(amount) || 0)
  const share = equalShare(amt, friends.length)
  const addFriend = () => { const n = friend.trim(); if (n) { setFriends([...friends, n]); setFriend('') } }

  const save = () => {
    const d = Math.round(Number(day))
    if (!name.trim()) return setErr('ตั้งชื่อบิลก่อน เช่น Netflix หรือ เน็ตบ้าน')
    if (amt <= 0) return setErr('ใส่ราคาเต็มต่อรอบ')
    if (!(d >= 1 && d <= 31)) return setErr('ใส่วันที่ต้องจ่าย 1 ถึง 31')
    if (mode === 'collect' && friends.length === 0) return setErr('เพิ่มชื่อเพื่อนที่หารด้วยอย่างน้อย 1 คน')
    if (mode === 'payFriend' && !payTo.trim()) return setErr('ใส่ชื่อเพื่อนที่เราโอนให้')
    if (mode === 'payFriend' && !(Number(myShare) > 0)) return setErr('ใส่ส่วนของเราที่ต้องโอน')
    actions.addBill({
      name: name.trim(), kind, amount: amt, cycle, dueDay: d, dueMonth: cycle === 'year' ? dueMonth : undefined, owner, mode,
      friends: mode === 'collect' ? friends.map((n) => ({ id: uid(), name: n, share })) : [],
      payTo: mode === 'payFriend' ? payTo.trim() : undefined, myShare: mode === 'payFriend' ? Number(myShare) : undefined, collected: {}
    })
    go('home')
  }

  const text = (id: string, label: string, value: string, set: (v: string) => void, placeholder: string, inputMode?: 'decimal') => (
    <div style={{ marginTop: 14 }}>
      <label htmlFor={id} className="muted" style={{ display: 'block', fontSize: 13 }}>{label}</label>
      <input id={id} className="field" type={inputMode ? 'number' : 'text'} inputMode={inputMode} value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} style={{ marginTop: 4, background: 'var(--surface)' }} />
    </div>
  )

  return (
    <div className="screen">
      <Header back={() => go('home')} title="เพิ่มบิลประจำ" />
      <div style={{ marginTop: 12 }}>
        <Seg label="บิลแบบไหน" value={kind} onChange={(k) => { setKind(k); if (k === 'fixed') setMode('solo') }} options={[['sub', 'ค่าสมาชิก สตรีมมิ่ง'], ['fixed', 'บิลคงที่ เน็ต โทรศัพท์']]} />
      </div>
      {text('b-name', 'ชื่อ', name, setName, kind === 'sub' ? 'เช่น Netflix, YouTube Premium' : 'เช่น เน็ตบ้าน, ค่าโทรศัพท์')}
      {text('b-amt', 'ราคาเต็มต่อรอบ (บาท)', amount, setAmount, 'เช่น 419', 'decimal')}

      <div className="muted" style={{ fontSize: 13, marginTop: 14 }}>จ่ายทุก</div>
      <div style={{ marginTop: 6 }}><Seg label="รอบการจ่าย" value={cycle} onChange={setCycle} options={[['month', 'เดือน'], ['year', 'ปี']]} /></div>
      {cycle === 'year' && (
        <div style={{ marginTop: 10 }}>
          <label htmlFor="b-month" className="muted" style={{ display: 'block', fontSize: 13 }}>จ่ายเดือน</label>
          <select id="b-month" className="field" value={dueMonth} onChange={(e) => setDueMonth(Number(e.target.value))} style={{ marginTop: 4, background: 'var(--surface)' }}>
            {MONTHS_LONG.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
      )}
      {text('b-day', 'จ่ายวันที่', day, setDay, 'เช่น 8', 'decimal')}

      <div className="muted" style={{ fontSize: 13, marginTop: 14 }}>บิลของใคร</div>
      <div role="group" aria-label="เจ้าของบิล" style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        {([['me', `ของ${s.me.name}`], ['partner', `ของ${s.partner.name}`], ['both', 'ของเราสองคน']] as [Owner, string][]).map(([o, n]) => <button key={o} className="chip" aria-pressed={owner === o} onClick={() => setOwner(o)}>{n}</button>)}
      </div>

      <div className="muted" style={{ fontSize: 13, marginTop: 14 }}>หารกับเพื่อนไหม</div>
      <div style={{ marginTop: 6 }}>
        <Seg label="การหาร" value={mode} onChange={setMode} options={[['solo', 'ไม่หาร'], ['collect', 'เก็บเพื่อน'], ['payFriend', 'โอนให้เพื่อน']]} />
      </div>

      {mode === 'collect' && (
        <div className="group" style={{ marginTop: 12, padding: '12px 16px' }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>เพื่อนที่หารด้วย</div>
          {friends.map((f, i) => (
            <div key={f + i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, borderBottom: '1px solid var(--hair)' }}>
              <span>{f}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="fig">{baht(share)}</span>
                <button className="icon-btn" onClick={() => setFriends(friends.filter((_, k) => k !== i))} aria-label={`เอา${f}ออก`} style={{ color: 'var(--muted)' }}><Icon d={ICON.close} size={14} width={2.6} /></button>
              </span>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input className="field" value={friend} onChange={(e) => setFriend(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addFriend() }} placeholder="ชื่อเพื่อน" aria-label="ชื่อเพื่อนที่หารด้วย" style={{ flex: 1, minWidth: 0, background: 'var(--bg)' }} />
            <button className="btn" onClick={addFriend} disabled={!friend.trim()} style={{ width: 'auto', padding: '0 18px', background: 'var(--ink)', opacity: friend.trim() ? 1 : 0.5 }}>เพิ่ม</button>
          </div>
          {friends.length > 0 && amt > 0 && <p className="small muted" style={{ margin: '10px 0 0' }}>หารเท่ากัน {friends.length + 1} คน เพื่อนคนละ {baht(share)} ส่วนของเรา {baht(amt - share * friends.length)} แก้ทีละคนได้ทีหลัง</p>}
        </div>
      )}
      {mode === 'payFriend' && (
        <>
          {text('b-to', 'โอนให้ใคร', payTo, setPayTo, 'ชื่อเพื่อนที่เป็นเจ้าของบัญชี')}
          {text('b-share', 'ส่วนของเราต่อรอบ (บาท)', myShare, setMyShare, 'เช่น 60', 'decimal')}
        </>
      )}

      {err && <div role="alert" style={{ color: 'var(--tomato)', fontSize: 13, marginTop: 12 }}>{err}</div>}
      <button className="btn" onClick={save} style={{ marginTop: 16 }}>บันทึกบิลนี้</button>
    </div>
  )
}

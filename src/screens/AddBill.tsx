import { useState } from 'react'
import { baht, useStore } from '../store/store'
import { equalShare, type Bill, type BillMode, type Owner } from '../logic/money'
import { MONTHS_LONG } from '../logic/dates'
import { EditField, Header, Seg } from '../components/ui'
import { billsError, billsReady } from '../store/cloud'
import { cloudEnabled } from '../store/supabase'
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
  // share = null คือหารเท่ากันอัตโนมัติ, ตัวเลขคือราคาที่ตั้งเองของคนนั้น
  const [friends, setFriends] = useState<{ name: string; share: number | null }[]>([])
  const [friend, setFriend] = useState('')
  const [payTo, setPayTo] = useState('')
  const [myShare, setMyShare] = useState('')
  const [err, setErr] = useState('')

  const amt = Math.max(0, Number(amount) || 0)
  const custom = friends.filter((f) => f.share != null)
  const fixedSum = custom.reduce((a, f) => a + (f.share ?? 0), 0)
  const share = equalShare(Math.max(0, amt - fixedSum), friends.length - custom.length)
  const shareOf = (f: { share: number | null }) => f.share ?? share
  const ours = amt - friends.reduce((a, f) => a + shareOf(f), 0)
  const addFriend = () => { const n = friend.trim(); if (n) { setFriends([...friends, { name: n, share: null }]); setFriend('') } }

  const blocked = cloudEnabled && !billsReady
  const save = () => {
    if (blocked) return
    const d = Math.round(Number(day))
    if (!name.trim()) return setErr('ตั้งชื่อบิลก่อน เช่น Netflix หรือ เน็ตบ้าน')
    if (amt <= 0) return setErr('ใส่ราคาเต็มต่อรอบ')
    if (!(d >= 1 && d <= 31)) return setErr('ใส่วันที่ต้องจ่าย 1 ถึง 31')
    if (mode === 'collect' && friends.length === 0) return setErr('เพิ่มชื่อเพื่อนที่หารด้วยอย่างน้อย 1 คน')
    if (mode === 'collect' && ours < 0) return setErr('ส่วนของเพื่อนรวมกันเกินราคาเต็ม ลองแก้ราคาของเพื่อนใหม่')
    if (mode === 'payFriend' && !payTo.trim()) return setErr('ใส่ชื่อเพื่อนที่เราโอนให้')
    if (mode === 'payFriend' && !(Number(myShare) > 0)) return setErr('ใส่ส่วนของเราที่ต้องโอน')
    actions.addBill({
      name: name.trim(), kind, amount: amt, cycle, dueDay: d, dueMonth: cycle === 'year' ? dueMonth : undefined, owner, mode,
      friends: mode === 'collect' ? friends.map((f) => ({ id: uid(), name: f.name, share: shareOf(f) })) : [],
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
      {blocked && <SetupNotice />}
      <div style={{ marginTop: 12 }}>
        <Seg label="บิลแบบไหน" value={kind} onChange={(k) => { setKind(k); if (k !== 'sub') setMode('solo') }} options={[['sub', 'ค่าสมาชิก'], ['fixed', 'บิลคงที่'], ['envelope', 'กันไว้ใช้']]} />
      </div>
      {text('b-name', 'ชื่อ', name, setName, kind === 'sub' ? 'เช่น Netflix, YouTube Premium' : kind === 'envelope' ? 'เช่น น้ำมัน (ใช้ชื่อเดียวกับหมวดรายจ่าย)' : 'เช่น เน็ตบ้าน, ค่าโทรศัพท์')}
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
          <p className="small muted" style={{ margin: '2px 0 0' }}>กดดินสอเพื่อตั้งราคาของแต่ละคนเอง คนที่ไม่ได้ตั้งจะหารส่วนที่เหลือเท่ากัน</p>
          {friends.map((f, i) => (
            <EditField key={f.name + i} label={f.name} help={f.share == null ? 'หารเท่ากัน' : 'ตั้งราคาเอง'} value={shareOf(f)}
              onSave={(n) => setFriends(friends.map((x, k) => (k === i ? { ...x, share: n } : x)))}
              onDelete={() => setFriends(friends.filter((_, k) => k !== i))} />
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input className="field" value={friend} onChange={(e) => setFriend(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addFriend() }} placeholder="ชื่อเพื่อน" aria-label="ชื่อเพื่อนที่หารด้วย" style={{ flex: 1, minWidth: 0, background: 'var(--bg)' }} />
            <button className="btn" onClick={addFriend} disabled={!friend.trim()} style={{ width: 'auto', padding: '0 18px', background: 'var(--ink)', opacity: friend.trim() ? 1 : 0.5 }}>เพิ่ม</button>
          </div>
          {friends.length > 0 && amt > 0 && <p style={{ margin: '10px 0 0', fontSize: 14, color: ours < 0 ? 'var(--tomato)' : 'var(--ink)' }}>ส่วนของเรา <span className="fig">{baht(ours)}</span>{custom.length > 0 && <button onClick={() => setFriends(friends.map((f) => ({ ...f, share: null })))} style={{ marginLeft: 10, border: 0, background: 'transparent', color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 3, fontSize: 13, cursor: 'pointer', minHeight: 32 }}>กลับไปหารเท่ากัน</button>}</p>}
        </div>
      )}
      {mode === 'payFriend' && (
        <>
          {text('b-to', 'โอนให้ใคร', payTo, setPayTo, 'ชื่อเพื่อนที่เป็นเจ้าของบัญชี')}
          {text('b-share', 'ส่วนของเราต่อรอบ (บาท)', myShare, setMyShare, 'เช่น 60', 'decimal')}
        </>
      )}

      {err && <div role="alert" style={{ color: 'var(--tomato)', fontSize: 13, marginTop: 12 }}>{err}</div>}
      <button className="btn" onClick={save} disabled={blocked} style={{ marginTop: 16, opacity: blocked ? 0.5 : 1 }}>บันทึกบิลนี้</button>
    </div>
  )
}

export function SetupNotice() {
  return (
    <div role="alert" style={{ marginTop: 12, padding: '12px 14px', borderRadius: 18, background: 'var(--c-rose)', fontSize: 14, lineHeight: 1.6 }}>
      <b>ยังบันทึกบิลประจำขึ้นออนไลน์ไม่ได้</b><br />
      ฐานข้อมูลยังไม่มีตารางบิลประจำ บิลที่เพิ่มตอนนี้จะหายเมื่อปิดแอป ให้เปิดไฟล์ supabase/fix-02-bills.sql ใน GitHub คัดลอกทั้งไฟล์ ไปวางที่ Supabase แล้วเลือก SQL Editor กด Run จากนั้นปิดแอปแล้วเปิดใหม่
      {billsError && <span className="small muted" style={{ display: 'block', marginTop: 6 }}>รายละเอียด: {billsError}</span>}
    </div>
  )
}

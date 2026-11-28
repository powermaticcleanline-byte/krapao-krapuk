import { useState } from 'react'
import { baht, useStore } from '../store/store'
import { EditField, Header, Seg, SEAMUS } from '../components/ui'
import { Avatar } from './Home'
import type { Route } from '../components/nav'

export default function Couple({ go }: { go: (r: Route) => void }) {
  const { s, plan, actions, cloud } = useStore()
  const [copied, setCopied] = useState(false)
  const link = `${location.origin}${location.pathname}#join=${s.inviteCode}`
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1800) }
    catch { actions.say(`รหัสเชิญคือ ${s.inviteCode}`) }
  }
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'มาใช้กระเป๋ากระปุกด้วยกัน', text: `รหัสเชิญ ${s.inviteCode}`, url: link }) } catch { /* ผู้ใช้ปิดหน้าแชร์ */ } }
    else copy()
  }
  const me = s.actingAs
  const myName = me === 'me' ? s.me.name : s.partner.name

  return (
    <div className="screen">
      <Header back={() => go('me')} title="เราสองคน" />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 16 }}>
        <Person ch={s.me.initial} name={s.me.name} note="เจ้าของกระเป๋า" bg="var(--c-sky)" />
        <svg width="40" height="30" viewBox="0 0 40 30" aria-hidden="true"><path d="M20 26s-9-5.8-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.2-9 12-9 12z" filter="url(#crayon)" style={{ fill: s.partner.joined ? 'var(--confetti-1)' : 'var(--hair)' }} /></svg>
        <Person ch={s.partner.joined ? s.partner.initial : '?'} name={s.partner.name} note={s.partner.joined ? 'เข้าร่วมแล้ว' : 'รอเข้าร่วม'} bg={s.partner.joined ? 'var(--pig)' : 'var(--hair)'} />
      </div>

      {!s.partner.joined && (
        <div style={{ marginTop: 18, padding: 18, borderRadius: 24, background: 'var(--c-butter)', position: 'relative' }}>
          <img src={SEAMUS.happy} alt="" width={84} height={84} style={{ position: 'absolute', right: 10, top: -40, objectFit: 'contain' }} />
          <h2 className="h2" style={{ maxWidth: 'calc(100% - 90px)' }}>ชวนแฟนมาใช้ด้วยกัน</h2>
          <p style={{ fontSize: 13, lineHeight: 1.6, margin: '8px 0 0' }}>แฟนสมัครบัญชีของตัวเอง แล้วกดลิงก์หรือใส่รหัสนี้ เข้ากระเป๋าเดียวกัน ข้อมูลส่วนกลางจะเห็นตรงกันทันที รหัสใช้ได้ 7 วัน</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 52, marginTop: 12, padding: '0 6px 0 16px', borderRadius: 16, background: 'var(--surface)' }}>
            <span className="fig" style={{ fontSize: 20 }}>{s.inviteCode || 'กำลังสร้างรหัส…'}</span>
            <button className="chip" onClick={copy} style={{ background: copied ? 'var(--accent)' : 'var(--accent-soft)', color: copied ? 'var(--white)' : 'var(--accent)' }}>{copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</button>
          </div>
          <button className="btn" onClick={share} style={{ marginTop: 12 }}>ส่งลิงก์เชิญ</button>
          {!cloud && <button className="btn quiet" onClick={actions.joinPartner}>ลองให้แฟนเข้าร่วม (โหมดทดลองบนเครื่องนี้)</button>}
        </div>
      )}

      <h2 className="small muted" style={{ margin: '22px 4px 8px', fontSize: 13, fontWeight: 500 }}>ตั้งค่าของ{myName}</h2>
      <div className="group" style={{ padding: '0 14px 0 16px' }}>
        <EditField label={`เงินเดือน${myName}`} help="ถ้าตั้งไม่ให้เห็น แฟนจะเห็นแค่ยอดที่โอนเข้ากระเป๋ากลาง" value={s.incomes[me]} onSave={(n) => actions.setIncome(me, n)} />
        <div style={{ minHeight: 64, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '10px 0' }}>
          <div className="small muted">โอนเข้ากระเป๋ากลางเดือนละ</div>
          <div className="fig" style={{ fontSize: 26 }}>{baht(plan.transfer[me])}</div>
          <div className="small muted">{s.rules.split === 'ratio' ? 'ตามสัดส่วนรายได้' : s.rules.split === 'half' ? 'หารครึ่ง' : 'ยอดที่ตั้งเอง'} เปลี่ยนได้ในแผนแบ่งเงิน</div>
        </div>
      </div>

      <h2 className="small muted" style={{ margin: '22px 4px 8px', fontSize: 13, fontWeight: 500 }}>แฟนเห็นอะไรของ{myName}บ้าง</h2>
      <div className="group" style={{ padding: 16 }}>
        <div style={{ fontSize: 14 }}>หนี้ส่วนตัว</div>
        <div style={{ marginTop: 6 }}><Seg label="หนี้ส่วนตัว" value={s.privacy.debts} onChange={(v) => actions.setPrivacy({ debts: v })} options={[['all', 'เห็นทั้งหมด'], ['total', 'แค่ยอดรวม'], ['hidden', 'ไม่ให้เห็น']]} /></div>
        <div style={{ fontSize: 14, marginTop: 14 }}>เงินเดือน</div>
        <div style={{ marginTop: 6 }}><Seg label="เงินเดือน" value={s.privacy.salary} onChange={(v) => actions.setPrivacy({ salary: v })} options={[['show', 'ให้เห็น'], ['range', 'แค่ช่วงเงิน'], ['hidden', 'ไม่ให้เห็น']]} /></div>
        <p className="small muted" style={{ margin: '12px 0 0', lineHeight: 1.6 }}>หนี้ร่วมกับค่าใช้จ่ายกระเป๋ากลาง ทั้งคู่เห็นเสมอ ส่วนที่ตั้งไม่ให้เห็นจะเข้ารหัสบนเครื่องของ{myName}ก่อนส่งขึ้นเซิร์ฟเวอร์</p>
      </div>

      {!cloud && (<>
      <h2 className="small muted" style={{ margin: '22px 4px 8px', fontSize: 13, fontWeight: 500 }}>โหมดทดลองบนเครื่องนี้</h2>
      <div className="group" style={{ padding: 16 }}>
        <div style={{ fontSize: 14 }}>กำลังใช้แอปในฐานะ</div>
        <div style={{ marginTop: 6 }}><Seg label="ใช้ในฐานะ" value={s.actingAs} onChange={(v) => actions.switchActing(v)} options={[['me', s.me.name], ['partner', s.partner.name]]} /></div>
        <p className="small muted" style={{ margin: '10px 0 0', lineHeight: 1.6 }}>ระหว่างยังไม่ได้ต่อฐานข้อมูลออนไลน์ สลับตรงนี้เพื่อดูว่าแต่ละคนเห็นอะไร และลองสตรีคคู่ได้</p>
      </div>
      </>)}
    </div>
  )
}

function Person({ ch, name, note, bg }: { ch: string; name: string; note: string; bg: string }) {
  return (
    <div style={{ width: 128, textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'center' }}><Avatar ch={ch} bg={bg} size={64} /></div>
      <div className="fig" style={{ fontSize: 18, marginTop: 6 }}>{name}</div>
      <div className="small muted">{note}</div>
    </div>
  )
}

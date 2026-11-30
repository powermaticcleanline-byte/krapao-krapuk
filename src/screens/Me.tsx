import { useState, type ReactNode } from 'react'
import { baht, useStore } from '../store/store'
import { lastBusinessDay, shortDate, iso } from '../logic/dates'
import { Clover, EditField, Header, Icon, ICON, Seg, Switch, sparkPath } from '../components/ui'
import { Avatar } from './Home'
import type { Route } from '../components/nav'

type Panel = '' | 'income' | 'budget' | 'plan'

export default function Me({ go }: { go: (r: Route) => void }) {
  const { s, plan, actions, cloud } = useStore()
  const [panel, setPanel] = useState<Panel>('')
  const now = new Date()
  const payday = lastBusinessDay(now.getFullYear(), now.getMonth())
  const exportData = () => {
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `krapao-${iso(new Date())}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="screen">
      <Header title={<>บ้านเรา <Clover size={20} /></>} />
      <button className="group" onClick={() => go('couple')} style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', padding: 16, marginTop: 12, border: 0, textAlign: 'left', cursor: 'pointer' }}>
        <span style={{ display: 'flex' }}><Avatar ch={s.me.initial} bg="var(--c-sky)" size={48} /><Avatar ch={s.partner.joined ? s.partner.initial : '?'} bg={s.partner.joined ? 'var(--pig)' : 'var(--hair)'} size={48} style={{ marginLeft: -12, boxShadow: '0 0 0 3px var(--surface)' }} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="fig" style={{ display: 'block', fontSize: 20 }}>{s.me.name}กับ{s.partner.name}
            <svg aria-hidden="true" width="34" height="22" viewBox="0 0 34 22" style={{ display: 'inline-block', verticalAlign: 2, marginLeft: 6, overflow: 'visible' }}><g filter="url(#crayon)"><path d="M10 20s-8-5-8-10a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 5-8 10-8 10z" style={{ fill: 'var(--confetti-1)' }} /><path className="tw" d={sparkPath(28, 6, 5)} style={{ fill: 'var(--spark)' }} /></g></svg>
          </span>
          <span className="small muted" style={{ display: 'block', fontSize: 13 }}>{s.partner.joined ? 'ใช้กระเป๋าร่วมกันแล้ว' : 'ยังไม่ได้เชิญแฟน แตะเพื่อเชิญ'}</span>
        </span>
        <Icon d={ICON.chev} size={18} style={{ color: 'var(--muted)' }} />
      </button>

      <Group title="เงินของเรา">
        <Row icon={ICON.income} tint="var(--c-mint)" title="รายรับ" value={`${baht(plan.income)} ต่อเดือน`} onClick={() => setPanel('income')} />
        <Row icon={ICON.wallet} tint="var(--c-butter)" title="งบรายเดือน" value={baht(plan.budget)} onClick={() => setPanel('budget')} />
        <Row icon={ICON.plan} tint="var(--accent-soft)" title="แผนแบ่งเงิน" value={`เก็บก่อน แล้วโปะ ${s.rules.prepayPct}%`} onClick={() => setPanel('plan')} />
        <Row icon={ICON.card} tint="var(--c-sky)" title="หนี้ทั้งหมด" value={`${s.debts.filter((d) => d.balance > 0).length} ก้อน`} onClick={() => go('home')} />
        <Row icon={ICON.star} tint="var(--c-mint)" title="แผนปลดหนี้ทีละเดือน" value="ดูว่าหมดเมื่อไหร่" onClick={() => go('plan')} />
        <Row icon={ICON.jar} tint="var(--c-lilac)" title="กระปุกเงินเก็บ" value={`${s.goals.length} กระปุก`} onClick={() => go('save')} />
        <Row icon={ICON.star} tint="var(--c-rose)" title="สูตรแบ่งเงินพิเศษ" value={s.bonusMix.join(' / ')} onClick={() => go('bonus')} />
      </Group>

      <Group title="เตือนความจำ">
        <SwitchRow icon={ICON.bell} tint="var(--c-butter)" title="ก่อนครบกำหนดจ่ายหนี้" note="เตือนล่วงหน้า 3 วัน" on={s.reminders.due} set={(v) => actions.setReminder('due', v)} />
        <SwitchRow icon={ICON.cal} tint="var(--c-mint)" title="วันเงินเดือนเข้า" note={`เดือนนี้ ${shortDate(iso(payday))} บอกว่าใครโอนเท่าไหร่`} on={s.reminders.payday} set={(v) => actions.setReminder('payday', v)} />
        <SwitchRow icon={ICON.chat} tint="var(--c-rose)" title="สรุปสิ้นเดือนดูด้วยกัน" note="ส่งให้ทั้งสองคนวันสุดท้ายของเดือน" on={s.reminders.recap} set={(v) => actions.setReminder('recap', v)} />
      </Group>

      <Group title="ความเป็นส่วนตัว">
        <Row icon={ICON.eye} tint="var(--c-sky)" title="แฟนเห็นอะไรของฉัน" value={s.privacy.debts === 'all' ? 'เห็นทั้งหมด' : s.privacy.debts === 'total' ? 'หนี้ส่วนตัวแค่ยอดรวม' : 'ไม่ให้เห็นหนี้ส่วนตัว'} onClick={() => go('couple')} />
        <SwitchRow icon={ICON.lock} tint="var(--c-lilac)" title="ล็อกแอปด้วยสแกนหน้าหรือนิ้ว" note="ถามทุกครั้งที่เปิดแอป" on={s.reminders.lock} set={(v) => actions.setReminder('lock', v)} />
        <SwitchRow icon={ICON.eye} tint="var(--c-sand)" title="ซ่อนยอดเงินบนหน้าแรก" note="เปิดแอปที่สาธารณะได้สบายใจ" on={s.reminders.hideHome} set={(v) => actions.setReminder('hideHome', v)} />
      </Group>

      <Group title="ข้อมูล">
        <Row icon={ICON.file} tint="var(--c-mint)" title="ส่งออกข้อมูลทั้งหมด" value="ไฟล์ JSON" onClick={exportData} />
        {cloud ? (
          <Row icon={ICON.close} tint="var(--c-rose)" title="ออกจากระบบ" value="" color="var(--tomato)" onClick={() => { if (confirm('ออกจากระบบบนเครื่องนี้? ข้อมูลยังอยู่ในกระเป๋าออนไลน์')) void actions.signOut() }} />
        ) : (<>
        <Row icon={ICON.refresh} tint="var(--c-butter)" title="โหลดข้อมูลตัวอย่าง" value="" onClick={() => { if (confirm('แทนที่ข้อมูลทั้งหมดด้วยข้อมูลตัวอย่าง?')) actions.resetSample() }} />
        <Row icon={ICON.close} tint="var(--c-rose)" title="ล้างข้อมูล เริ่มใหม่" value="" color="var(--tomato)" onClick={() => { if (confirm('ลบข้อมูลทั้งหมดในเครื่องนี้ ย้อนกลับไม่ได้ ต้องการต่อไหม?')) actions.resetEmpty() }} />
        </>)}
      </Group>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 20 }}>กระเป๋ากระปุก เวอร์ชัน 0.2 {cloud ? 'ซิงก์กับกระเป๋าออนไลน์' : 'ข้อมูลเก็บในเครื่องนี้'}</p>

      {panel && (
        <div role="region" aria-label={panel} style={{ position: 'fixed', inset: 0, zIndex: 30, background: 'var(--bg)', overflowY: 'auto', animation: 'slidein .35s cubic-bezier(.2,.9,.25,1)' }}>
          <style>{'@keyframes slidein{from{transform:translateX(100%)}}'}</style>
          <div className="screen" style={{ maxWidth: 440, margin: '0 auto' }}>
            <Header back={() => setPanel('')} title={panel === 'income' ? 'รายรับ' : panel === 'budget' ? 'งบรายเดือน' : 'แผนแบ่งเงิน'} />
            {panel === 'income' && (<>
              <p className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>ใส่เงินเดือนฐาน โอที อินเซนทีฟ และโบนัส ให้จดเป็นเงินพิเศษแยก แผนรายเดือนจะได้ไม่แกว่ง</p>
              <div className="group" style={{ padding: '0 14px 0 16px', marginTop: 12 }}>
                <EditField label={`เงินเดือน${s.me.name}`} value={s.incomes.me} onSave={(n) => actions.setIncome('me', n)} />
                <EditField label={`เงินเดือน${s.partner.name}`} help="แฟนแก้ได้จากเครื่องของตัวเอง" value={s.incomes.partner} onSave={(n) => actions.setIncome('partner', n)} divider={false} />
              </div>
              <p className="small muted" style={{ marginTop: 12 }}>เงินเดือนเข้าวันทำงานสุดท้ายของเดือน เดือนนี้ตรงกับ {shortDate(iso(payday))}</p>
            </>)}
            {panel === 'budget' && (
              <div className="group" style={{ padding: '0 14px 0 16px', marginTop: 12 }}>
                {s.categories.filter((c) => c.kind === 'expense').map((c) => <EditField key={c.id} label={c.name} value={c.budget} onSave={(n) => actions.setBudget(c.id, n)} />)}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, fontSize: 15 }}><span>รวมต่อเดือน</span><span className="fig" style={{ fontSize: 18 }}>{baht(plan.budget)}</span></div>
              </div>
            )}
            {panel === 'plan' && (<>
              <div className="group" style={{ padding: 16, marginTop: 12 }}>
                <div className="muted" style={{ fontSize: 13 }}>ถ้าใช้กติกานี้ เดือนนี้เงินจะไปแบบนี้</div>
                <div role="img" aria-label="สัดส่วนเงินเดือนนี้" style={{ display: 'flex', gap: 3, height: 12, marginTop: 10 }}>
                  {[[plan.budget, 'var(--c-lilac)'], [plan.mins, 'var(--c-sky)'], [plan.save + plan.emergencyTopUp, 'var(--c-mint)'], [plan.extra, 'var(--accent)'], [plan.buffer, 'var(--c-butter)']].map(([v, c], i) => <div key={i} style={{ flex: `${v} 1 0`, borderRadius: 6, background: c as string }} />)}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '4px 12px', marginTop: 10, fontSize: 13 }}>
                  <span>ใช้จ่ายบ้าน {baht(plan.budget)}</span><span>ขั้นต่ำหนี้ {baht(plan.mins)}</span>
                  <span>เก็บออม {baht(plan.save + plan.emergencyTopUp)}</span><span style={{ color: 'var(--accent)', fontWeight: 600 }}>โปะเพิ่ม {baht(plan.extra)}</span>
                  <span>เหลือใช้เอง {baht(plan.buffer)}</span>
                </div>
                {plan.short > 0 && <div role="alert" style={{ marginTop: 10, fontSize: 13, color: 'var(--tomato)' }}>เงินไม่พอจ่ายขั้นต่ำ ขาด {baht(plan.short)} ลองลดงบหรือยอดเก็บ</div>}
              </div>
              <h3 className="small muted" style={{ margin: '20px 4px 8px', fontSize: 13 }}>ที่เหลือหลังเก็บ เอาไปโปะหนี้กี่ %</h3>
              <Seg label="สัดส่วนที่โปะ" value={s.rules.prepayPct} onChange={(v) => actions.setRules({ prepayPct: v })} options={[[0, '0%'], [30, '30%'], [50, '50%'], [70, '70%'], [100, '100%']]} />
              <h3 className="small muted" style={{ margin: '20px 4px 8px', fontSize: 13 }}>โปะก้อนไหนก่อน</h3>
              <Seg label="วิธีโปะ" value={s.rules.method} onChange={(v) => actions.setRules({ method: v })} options={[['avalanche', 'ดอกแพงก่อน'], ['snowball', 'ก้อนเล็กก่อน']]} />
              <div className="group" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', marginTop: 16 }}>
                <div style={{ flex: 1 }}><div style={{ fontSize: 14 }}>เงินฉุกเฉินแบ่งเงินโปะครึ่งหนึ่ง</div><div className="small muted">จนกว่าเงินฉุกเฉินจะถึง 1 เดือนของงบบ้าน</div></div>
                <Switch on={s.rules.emergencyBoost} onChange={(v) => actions.setRules({ emergencyBoost: v })} label="เงินฉุกเฉินแบ่งเงินโปะ" />
              </div>
              <h3 className="small muted" style={{ margin: '20px 4px 8px', fontSize: 13 }}>หารกระเป๋ากลางยังไง</h3>
              <Seg label="วิธีหาร" value={s.rules.split} onChange={(v) => actions.setRules({ split: v })} options={[['ratio', 'ตามรายได้'], ['half', 'หารครึ่ง'], ['custom', 'กำหนดเอง']]} />
              {s.rules.split === 'custom' && (
                <div className="group" style={{ padding: '0 14px 0 16px', marginTop: 10 }}>
                  <EditField label={`${s.me.name}โอน`} value={s.rules.customTransfer.me} onSave={(n) => actions.setRules({ customTransfer: { ...s.rules.customTransfer, me: n } })} />
                  <EditField label={`${s.partner.name}โอน`} value={s.rules.customTransfer.partner} onSave={(n) => actions.setRules({ customTransfer: { ...s.rules.customTransfer, partner: n } })} divider={false} />
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10, marginTop: 12 }}>
                {(['me', 'partner'] as const).map((w) => (
                  <div key={w} className="group" style={{ padding: '12px 14px' }}>
                    <div className="small muted">{w === 'me' ? s.me.name : s.partner.name}โอนเดือนละ</div>
                    <div className="fig" style={{ fontSize: 22 }}>{baht(plan.transfer[w])}</div>
                    <div className="small" style={{ color: plan.keep[w] < 0 ? 'var(--tomato)' : 'var(--muted)' }}>{plan.keep[w] < 0 ? `เงินเดือนไม่พอ ขาด ${baht(-plan.keep[w])}` : `เหลือใช้เอง ${baht(plan.keep[w])}`}</div>
                  </div>
                ))}
              </div>
            </>)}
          </div>
        </div>
      )}
      <p className="small muted" style={{ textAlign: 'center', margin: '24px 0 8px' }}>เวอร์ชัน {__BUILD__}</p>
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <section>
      <h2 className="small muted" style={{ margin: '22px 4px 8px', fontSize: 13, fontWeight: 500 }}>{title}</h2>
      <div className="group">{children.map((c, i) => <div key={i}>{i > 0 && <div className="row-line" style={{ marginLeft: 62 }} />}{c}</div>)}</div>
    </section>
  )
}

function Row({ icon, tint, title, value, onClick, color }: { icon: string; tint: string; title: string; value: string; onClick: () => void; color?: string }) {
  return (
    <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, width: '100%', padding: '0 14px', border: 0, background: 'transparent', fontSize: 15, textAlign: 'left', cursor: 'pointer' }}>
      <span style={{ width: 36, height: 36, borderRadius: 12, background: tint, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Icon d={icon} size={18} /></span>
      <span style={{ flex: 1, minWidth: 0, color: color ?? 'var(--ink)' }}>{title}</span>
      <span className="muted" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{value}</span>
      <Icon d={ICON.chev} size={16} style={{ color: 'var(--muted)', flex: 'none' }} />
    </button>
  )
}

function SwitchRow({ icon, tint, title, note, on, set }: { icon: string; tint: string; title: string; note: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, padding: '6px 14px' }}>
      <span style={{ width: 36, height: 36, borderRadius: 12, background: tint, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Icon d={icon} size={18} /></span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 15 }}>{title}<span className="small muted" style={{ display: 'block' }}>{note}</span></span>
      <Switch on={on} onChange={set} label={title} />
    </div>
  )
}

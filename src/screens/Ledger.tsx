import { useMemo, useState } from 'react'
import { baht, useStore, visibleTxs, whoName, EXPENSE_CATS } from '../store/store'
import { EditField, Header, Icon, ICON, SEAMUS, sparkPath, Clover } from '../components/ui'
import { MONTHS_SHORT, monthLabel } from '../logic/dates'
import { cycleOf, cycleRange } from '../logic/money'

type Filter = 'all' | 'income' | 'expense'

export default function Ledger() {
  const { s, actions } = useStore()
  const txs = visibleTxs(s)
  // นับตามรอบเงินเดือน 25 ถึง 24 เงินเดือนปลายเดือนกับของที่จ่ายจากเงินนั้นอยู่รอบเดียวกัน
  const cyc = (iso: string) => cycleOf(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))))
  const thisMonth = cycleOf(new Date())
  const months = useMemo(() => [...new Set([thisMonth, ...txs.map((t) => cyc(t.date))])].sort(), [txs, thisMonth]) // eslint-disable-line react-hooks/exhaustive-deps
  const [mi, setMi] = useState(months.indexOf(thisMonth))
  const [filter, setFilter] = useState<Filter>('all')
  const ym = months[Math.min(mi, months.length - 1)]
  const [y, m] = ym.split('-').map(Number)
  const list = txs.filter((t) => cyc(t.date) === ym)
  const [from, to] = cycleRange(ym)
  const short = (iso: string) => `${Number(iso.slice(8))} ${MONTHS_SHORT[Number(iso.slice(5, 7)) - 1]}`
  const inc = list.filter((t) => t.kind === 'income').reduce((a, t) => a + t.amount, 0)
  const exp = list.filter((t) => t.kind === 'expense').reduce((a, t) => a + t.amount, 0)
  const net = inc - exp
  const colorOf = (n: string) => EXPENSE_CATS.find((c) => c.name === n)?.color ?? 'var(--c-sand)'
  const cats = [...new Set(list.filter((t) => t.kind === 'expense').map((t) => t.cat))]
    .map((name) => ({ name, amt: list.filter((t) => t.kind === 'expense' && t.cat === name).reduce((a, t) => a + t.amount, 0), budget: s.categories.find((c) => c.name === name)?.budget ?? 0 }))
    .sort((a, b) => b.amt - a.amt)
  const shown = list.filter((t) => filter === 'all' || t.kind === filter)
  const days = [...new Set(shown.map((t) => t.date))].sort((a, b) => b.localeCompare(a))

  return (
    <div className="screen">
      <Header title={<>รายรับรายจ่าย <Clover size={20} /></>} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <button className="icon-btn" onClick={() => setMi(Math.max(0, mi - 1))} disabled={mi === 0} aria-label="เดือนก่อน" style={{ opacity: mi === 0 ? .3 : 1 }}><Icon d={ICON.back} /></button>
        <div style={{ textAlign: 'center' }}>
          <div className="h2">รอบ{monthLabel(y, m - 1)}</div>
          <div className="small muted">{short(from)} ถึง {short(to)}</div>
        </div>
        <button className="icon-btn" onClick={() => setMi(Math.min(months.length - 1, mi + 1))} disabled={mi >= months.length - 1} aria-label="เดือนถัดไป" style={{ opacity: mi >= months.length - 1 ? .3 : 1 }}><Icon d={ICON.chev} /></button>
      </div>

      <div style={{ textAlign: 'center', marginTop: 14 }}>
        <div className="muted" style={{ fontSize: 13 }}>เหลือหลังหักรายจ่าย</div>
        <div className="fig" style={{ position: 'relative', display: 'inline-block', fontSize: 46, lineHeight: 1.1, color: net < 0 ? 'var(--tomato)' : 'var(--ink)' }}>
          {(net < 0 ? '−' : '') + baht(Math.abs(net))}
          <svg aria-hidden="true" width="50" height="50" viewBox="0 0 50 50" style={{ position: 'absolute', right: -40, top: -16, overflow: 'visible' }}><g filter="url(#crayon)"><path className="tw" d={sparkPath(18, 20, 9)} style={{ fill: 'var(--spark)' }} /><path className="tw tw2" d={sparkPath(38, 38, 5)} style={{ fill: 'var(--confetti-1)' }} /></g></svg>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', marginTop: 14, textAlign: 'center' }}>
        <div><div className="small muted">รายรับ</div><div className="fig" style={{ fontSize: 20, color: 'var(--accent)' }}>+{baht(inc)}</div></div>
        <div style={{ boxShadow: 'inset 1px 0 0 var(--hair)' }}><div className="small muted">รายจ่าย</div><div className="fig" style={{ fontSize: 20 }}>{baht(exp)}</div></div>
      </div>

      {cats.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <h2 className="h2">จ่ายไปกับอะไร</h2>
          <div role="img" aria-label="สัดส่วนรายจ่ายตามหมวด" style={{ display: 'flex', gap: 3, height: 14, marginTop: 10 }}>
            {cats.map((c) => <div key={c.name} style={{ flex: `${c.amt} 1 0`, borderRadius: 7, background: colorOf(c.name) }} />)}
          </div>
          <div style={{ marginTop: 6 }}>
            {cats.map((c) => {
              const over = c.budget > 0 && c.amt > c.budget
              return (
                <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, fontSize: 14 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 5, background: colorOf(c.name), flex: 'none' }} />
                  <span style={{ flex: 1 }}>{c.name}{c.budget > 0 && <span className="small" style={{ marginLeft: 6, color: over ? 'var(--tomato)' : 'var(--muted)' }}>{over ? `เกินงบ ${baht(c.amt - c.budget)}` : `เหลืองบ ${baht(c.budget - c.amt)}`}</span>}</span>
                  <span className="fig" style={{ fontSize: 17 }}>{baht(c.amt)}</span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <div style={{ marginTop: 22, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <h2 className="h2">รายการ</h2>
        <div className="seg" role="group" aria-label="กรองรายการ" style={{ gridTemplateColumns: 'repeat(3, auto)' }}>
          {([['all', 'ทั้งหมด'], ['income', 'รายรับ'], ['expense', 'รายจ่าย']] as [Filter, string][]).map(([k, n]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)} style={{ padding: '0 12px' }}>{n}</button>)}
        </div>
      </div>
      <p className="small muted" style={{ margin: '6px 0 0' }}>แตะดินสอเพื่อแก้ยอดหรือลบรายการ</p>

      {days.map((day) => {
        const rows = shown.filter((t) => t.date === day)
        const sum = rows.reduce((a, t) => a + (t.kind === 'income' ? t.amount : -t.amount), 0)
        const [, mm, dd] = day.split('-').map(Number)
        return (
          <div key={day} style={{ marginTop: 16 }}>
            <div className="small muted" style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 4 }}><span>{dd} {MONTHS_SHORT[mm - 1]}</span><span style={{ color: sum >= 0 ? 'var(--accent)' : undefined }}>{(sum >= 0 ? '+' : '−') + baht(Math.abs(sum))}</span></div>
            <div className="group" style={{ padding: '0 14px 0 16px' }}>
              {rows.map((t, i) => (
                <EditField key={t.id} label={t.note} help={`${t.cat} ${whoName(s, t.who)}${t.kind === 'income' ? 'ได้รับ' : 'จ่าย'}${t.private ? ' ส่วนตัว' : ''}${t.source !== 'manual' ? ' อัตโนมัติ' : ''}`}
                  value={t.amount} prefix={t.kind === 'income' ? '+฿' : '−฿'} divider={i < rows.length - 1}
                  color={t.kind === 'income' ? 'var(--accent)' : undefined} lead={<KindDot income={t.kind === 'income'} />}
                  onSave={(n) => actions.editTxAmount(t.id, n)} onDelete={() => actions.deleteTx(t.id)} min={1} />
              ))}
            </div>
          </div>
        )
      })}
      {days.length === 0 && (
        <div style={{ textAlign: 'center', marginTop: 24 }}>
          <img src={SEAMUS.cozy} alt="" width={110} height={130} style={{ objectFit: 'contain' }} />
          <p className="muted" style={{ fontSize: 14 }}>ยังไม่มีรายการในเดือนนี้ กด + ด้านล่างเพื่อจด</p>
        </div>
      )}
    </div>
  )
}

/** วงกลมบอกว่าเงินเข้าหรือเงินออก: เขียวลูกศรลง = เงินเข้า, ชมพูลูกศรขึ้น = เงินออก */
function KindDot({ income }: { income: boolean }) {
  return (
    <span aria-label={income ? 'รายรับ' : 'รายจ่าย'} role="img" style={{ width: 30, height: 30, flex: 'none', borderRadius: 15, background: income ? 'var(--accent-soft)' : 'var(--c-rose)', color: income ? 'var(--accent)' : 'var(--tomato)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Icon d={income ? 'M12 5v13M6 12l6 6 6-6' : 'M12 19V6M6 12l6-6 6 6'} size={15} width={2.6} />
    </span>
  )
}

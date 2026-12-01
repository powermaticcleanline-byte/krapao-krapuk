import { useMemo, useState } from 'react'
import type { Route } from '../components/nav'
import { baht, useStore, visibleTxs, whoName, EXPENSE_CATS } from '../store/store'
import { EditField, Header, Icon, ICON, SEAMUS, Clover } from '../components/ui'
import { MONTHS_SHORT, monthLabel } from '../logic/dates'
import { cycleOf, cycleRange } from '../logic/money'
import { isLivingSpend, useLiving, useProjection } from '../store/useProjection'

type Filter = 'all' | 'income' | 'expense'

export default function Ledger({ go }: { go: (r: Route) => void }) {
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
  const { proj, living: livingCap } = useProjection()
  const isNow = ym === thisMonth
  const first = proj.months[0]
  const envelopes = s.bills.filter((b) => b.kind === 'envelope').map((b) => b.name)
  const food = useLiving()
  const livingMoney = isNow ? food.money : 0
  const livingTx = list.filter((t) => isLivingSpend(t, envelopes))
  const used = livingTx.reduce((a, t) => a + t.amount, 0)
  const left = livingMoney - used
  const { perDay } = food
  const spendCats = s.categories.filter((c) => c.kind === 'expense' && !envelopes.includes(c.name))
  const allocated = spendCats.reduce((a, c) => a + c.budget, 0)
  const usedIn = (name: string) => livingTx.filter((t) => t.cat === name).reduce((a, t) => a + t.amount, 0)
  const [why, setWhy] = useState(false)
  const [split, setSplit] = useState(false)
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

      {isNow ? (
        <div style={{ marginTop: 14, padding: '18px 18px 14px', borderRadius: 28, backgroundColor: 'var(--c-butter)', backgroundImage: 'radial-gradient(var(--dot) 1.6px, transparent 1.8px)', backgroundSize: '14px 14px', position: 'relative' }}>
          <div style={{ position: 'relative', zIndex: 1, maxWidth: 'calc(100% - 96px)' }}>
            <div style={{ fontSize: 14 }}>เงินกินอยู่รอบนี้เหลือ</div>
            <div className="fig" style={{ fontSize: 'clamp(34px, 11vw, 44px)', lineHeight: 1.1, color: left < 0 ? 'var(--tomato)' : 'var(--ink)' }}>{(left < 0 ? '−' : '') + baht(Math.abs(left))}</div>
            <div style={{ fontSize: 15, marginTop: 4 }}>{left > 0 ? <button onClick={() => go('daily')} style={{ border: 0, background: 'transparent', padding: 0, font: 'inherit', color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>ใช้ได้วันละ <b>{baht(perDay)}</b> ดูปฏิทินรายวัน</button> : left < 0 ? 'ใช้เกินไปแล้ว' : 'ใช้หมดแล้ว'}</div>
          </div>
          <img className="mascot" src={SEAMUS.ledger} alt="" width={96} height={120} style={{ position: 'absolute', right: 6, top: 14, width: 96, height: 120, objectFit: 'contain', objectPosition: '50% 0%' }} />
          <div aria-hidden="true" style={{ position: 'relative', height: 10, borderRadius: 5, background: 'rgba(255,255,255,.7)', marginTop: 12, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${livingMoney > 0 ? Math.min(100, (used / livingMoney) * 100) : 0}%`, borderRadius: 5, background: left < 0 ? 'var(--tomato)' : 'var(--clover)' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 6 }}><span>ใช้ไป {baht(used)}</span><span>จาก {baht(livingMoney)}</span></div>
          <button onClick={() => setWhy(!why)} aria-expanded={why} style={{ marginTop: 6, border: 0, background: 'transparent', padding: '6px 0', fontSize: 13, color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>
            {why ? 'ซ่อนที่มา' : `${baht(livingMoney)} มาจากไหน`}
          </button>
          {why && first && (
            <div style={{ marginTop: 4, padding: '10px 14px', borderRadius: 18, background: 'var(--surface)', fontSize: 14 }}>
              {([['รายรับรอบนี้', first.income], ['หนี้และบิลที่จ่ายแล้ว', -first.spent], ['หนี้ที่ยังต้องจ่าย', -first.mins], ['บิล ให้ที่บ้าน และเงินกันไว้', -first.fixed], ['เก็บเงินฉุกเฉิน', -first.saved], ['โปะหนี้เพิ่ม', -first.extra]] as [string, number][])
                .filter(([, v]) => v !== 0).map(([k, v]) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}><span>{k}</span><span className="fig">{(v < 0 ? '−' : '') + baht(Math.abs(v))}</span></div>)}
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--hair)', marginTop: 6, paddingTop: 6, fontWeight: 600 }}><span>เงินกินอยู่</span><span className="fig">{baht(livingMoney)}</span></div>
              <div className="small muted" style={{ marginTop: 6, lineHeight: 1.5 }}>ตั้งเพดานกินอยู่ต่อเดือน ({baht(livingCap)}) ได้ที่หน้าแผนปลดหนี้ ถ้ามีเงินเกินเพดาน ส่วนเกินจะไปเก็บฉุกเฉินหรือโปะหนี้</div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div style={{ textAlign: 'center', marginTop: 14 }}>
            <div className="muted" style={{ fontSize: 13 }}>เหลือหลังหักรายจ่าย</div>
            <div className="fig" style={{ fontSize: 40, lineHeight: 1.1, color: net < 0 ? 'var(--tomato)' : 'var(--ink)' }}>{(net < 0 ? '−' : '') + baht(Math.abs(net))}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', marginTop: 14, textAlign: 'center' }}>
            <div><div className="small muted">รายรับ</div><div className="fig" style={{ fontSize: 20, color: 'var(--accent)' }}>+{baht(inc)}</div></div>
            <div style={{ boxShadow: 'inset 1px 0 0 var(--hair)' }}><div className="small muted">รายจ่าย</div><div className="fig" style={{ fontSize: 20 }}>{baht(exp)}</div></div>
          </div>
        </>
      )}

      {isNow && (
        <section style={{ marginTop: 22 }}>
          <button onClick={() => setSplit(!split)} aria-expanded={split} style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 8, minHeight: 56, padding: '0 16px', border: 0, borderRadius: 20, background: 'var(--surface)', cursor: 'pointer', font: 'inherit', color: 'var(--ink)', textAlign: 'left' }}>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 15 }}>แบ่งงบตามหมวด</span>
              <span className="small" style={{ color: allocated > livingMoney ? 'var(--tomato)' : 'var(--muted)' }}>{allocated > livingMoney ? `แบ่งเกินไป ${baht(allocated - livingMoney)}` : allocated < livingMoney ? `ยังไม่ได้แบ่ง ${baht(livingMoney - allocated)}` : 'แบ่งครบพอดี'}</span>
            </span>
            <Icon d={ICON.chev} size={14} style={{ transform: `rotate(${split ? 90 : 0}deg)`, transition: 'transform .2s' }} />
          </button>
          {split && <div className="group" style={{ padding: '0 16px', marginTop: 8 }}>
            {spendCats.map((c, i) => {
              const u = usedIn(c.name)
              return <EditField key={c.id} label={c.name} help={c.budget > 0 ? (u > c.budget ? `ใช้ไป ${baht(u)} เกินงบ ${baht(u - c.budget)}` : `ใช้ไป ${baht(u)} เหลือ ${baht(c.budget - u)}`) : `ใช้ไป ${baht(u)} ยังไม่ตั้งงบ`}
                value={c.budget} divider={i < spendCats.length - 1} onSave={(n) => actions.setBudget(c.id, n)} />
            })}
          </div>}
        </section>
      )}

      {!isNow && cats.length > 0 && (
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

      {days.map((day) => {
        const rows = shown.filter((t) => t.date === day)
        const sum = rows.reduce((a, t) => a + (t.kind === 'income' ? t.amount : -t.amount), 0)
        const [, mm, dd] = day.split('-').map(Number)
        return (
          <div key={day} style={{ marginTop: 16 }}>
            <div className="small muted" style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 4 }}><span>{dd} {MONTHS_SHORT[mm - 1]}</span><span style={{ color: sum >= 0 ? 'var(--accent)' : undefined }}>{(sum >= 0 ? '+' : '−') + baht(Math.abs(sum))}</span></div>
            <div className="group" style={{ padding: '0 14px 0 16px' }}>
              {rows.map((t, i) => (
                <EditField key={t.id} label={t.note} help={`${t.cat} ${whoName(s, t.who)}${t.kind === 'income' ? 'ได้รับ' : 'จ่าย'}${t.private ? ' ส่วนตัว' : ''}${t.source !== 'manual' ? ' อัตโนมัติ' : ''}${t.pot === 'prev' ? ' เงินเหลือเดือนก่อน' : t.pot === 'lump' ? ' เงินก้อนที่กันไว้' : ''}`}
                  extra={t.kind === 'expense' && t.source === 'manual' && t.pot !== 'lump' ? <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, minHeight: 36, cursor: 'pointer' }}><input type="checkbox" checked={t.pot === 'prev'} onChange={(e) => actions.setTxPot(t.id, e.target.checked ? 'prev' : undefined)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />จ่ายจากเงินเหลือเดือนก่อน</label> : undefined}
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

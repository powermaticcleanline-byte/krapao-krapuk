import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../store/supabase'
import { createHousehold, joinHousehold, myHousehold, type CloudCtx } from '../store/cloud'
import { EXPENSE_CATS } from '../store/store'
import { Seg, SEAMUS } from '../components/ui'

const joinCodeFromHash = () => { const m = location.hash.match(/join=([A-Za-z0-9-]+)/); return m ? m[1].toUpperCase() : '' }
const thaiError = (e: unknown) => {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)
  if (/rate limit|security purposes/i.test(m)) return 'ขอรหัสถี่เกินไป รอสักครู่แล้วลองใหม่'
  if (/expired|invalid/i.test(m) && /token|otp/i.test(m)) return 'รหัสไม่ถูกต้องหรือหมดอายุ ลองขอรหัสใหม่'
  return m
}

function Frame({ children, mascot = SEAMUS.happy }: { children: ReactNode; mascot?: string }) {
  return (
    <div className="app">
      <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: '100dvh' }}>
        <img src={mascot} alt="" width={120} height={120} style={{ alignSelf: 'center', marginTop: 32, objectFit: 'contain' }} />
        <h1 className="fig" style={{ textAlign: 'center', fontSize: 28, margin: '4px 0 0' }}>กระเป๋ากระปุก</h1>
        {children}
      </div>
    </div>
  )
}

/** ล็อกอินด้วยรหัสทางอีเมล แล้วสร้างหรือเข้าร่วมกระเป๋า ก่อนเข้าแอป */
export default function Gate({ children }: { children: (ctx: CloudCtx) => ReactNode }) {
  const sb = supabase!
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [household, setHousehold] = useState<string | null | undefined>(undefined)
  const [err, setErr] = useState('')

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, ss) => setSession(ss))
    return () => data.subscription.unsubscribe()
  }, [sb])

  useEffect(() => {
    if (!session) { setHousehold(session === null ? null : undefined); return }
    myHousehold(session.user.id).then(setHousehold).catch((e) => { setErr(thaiError(e)); setHousehold(null) })
  }, [session])

  const uidv = session?.user.id
  const ctx = useMemo(() => (household && uidv ? { householdId: household, myId: uidv, partnerId: null } : null), [household, uidv])

  if (session === undefined || (session && household === undefined)) return <Frame><p className="muted" style={{ textAlign: 'center' }}>กำลังโหลด…</p></Frame>
  if (!session) return <SignIn />
  if (!household) return <Setup err={err} onDone={setHousehold} />
  return <>{children(ctx!)}</>
}

function SignIn() {
  const sb = supabase!
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('krapao:email') ?? '' } catch { return '' } })
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const send = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr('ใส่อีเมลให้ถูกต้องก่อน'); return }
    setBusy(true); setErr('')
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } })
    setBusy(false)
    if (error) { setErr(thaiError(error)); return }
    try { localStorage.setItem('krapao:email', email.trim()) } catch { /* ignore */ }
    setSent(true)
  }
  const verify = async () => {
    setBusy(true); setErr('')
    const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setErr(thaiError(error))
  }

  return (
    <Frame>
      {!sent ? (
        <>
          <p className="muted" style={{ textAlign: 'center', margin: '0 0 8px' }}>ใส่อีเมล แล้วเราจะส่งรหัสเข้าใช้ให้ ไม่ต้องจำรหัสผ่าน</p>
          <label htmlFor="g-email" className="muted" style={{ fontSize: 13 }}>อีเมล</label>
          <input id="g-email" className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="you@example.com" style={{ background: 'var(--surface)' }} />
          <button className="btn" disabled={busy} onClick={send}>{busy ? 'กำลังส่ง…' : 'ส่งรหัสเข้าใช้'}</button>
        </>
      ) : (
        <>
          <p className="muted" style={{ textAlign: 'center', margin: '0 0 8px' }}>ส่งรหัสไปที่ {email} แล้ว เปิดอีเมลแล้วพิมพ์รหัสที่นี่</p>
          <label htmlFor="g-code" className="muted" style={{ fontSize: 13 }}>รหัสจากอีเมล</label>
          <input id="g-code" className="field fig" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && verify()} style={{ background: 'var(--surface)', fontSize: 24, letterSpacing: 6, textAlign: 'center' }} />
          <button className="btn" disabled={busy || code.length < 6} onClick={verify}>{busy ? 'กำลังตรวจ…' : 'เข้าใช้'}</button>
          <button className="btn quiet" onClick={() => { setSent(false); setCode('') }}>เปลี่ยนอีเมล หรือขอรหัสใหม่</button>
        </>
      )}
      {err && <p role="alert" style={{ color: 'var(--tomato)', textAlign: 'center', margin: 0 }}>{err}</p>}
    </Frame>
  )
}

function Setup({ err: initialErr, onDone }: { err: string; onDone: (h: string) => void }) {
  const invited = joinCodeFromHash()
  const [mode, setMode] = useState<'new' | 'join'>(invited ? 'join' : 'new')
  const [name, setName] = useState('')
  const [code, setCode] = useState(invited)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(initialErr)

  const go = async () => {
    const n = name.trim()
    if (!n) { setErr('ใส่ชื่อเล่นก่อน'); return }
    if (mode === 'join' && !code.trim()) { setErr('ใส่รหัสเชิญจากแฟนก่อน'); return }
    setBusy(true); setErr('')
    try {
      const initial = [...n][0]
      const h = mode === 'new' ? await createHousehold(n, initial, EXPENSE_CATS) : await joinHousehold(code, n, initial)
      history.replaceState(null, '', location.pathname)
      onDone(h)
    } catch (e) { setErr(thaiError(e)) } finally { setBusy(false) }
  }

  return (
    <Frame mascot={SEAMUS.cozy}>
      <Seg label="เริ่มต้น" value={mode} onChange={setMode} options={[['new', 'สร้างกระเป๋าใหม่'], ['join', 'มีรหัสเชิญจากแฟน']]} />
      <label htmlFor="g-name" className="muted" style={{ fontSize: 13, marginTop: 8 }}>ชื่อเล่นของคุณ</label>
      <input id="g-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น ต้น" style={{ background: 'var(--surface)' }} />
      {mode === 'join' && (
        <>
          <label htmlFor="g-invite" className="muted" style={{ fontSize: 13 }}>รหัสเชิญ</label>
          <input id="g-invite" className="field fig" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="KRP-XXXXXX" style={{ background: 'var(--surface)', letterSpacing: 2 }} />
        </>
      )}
      <button className="btn" disabled={busy} onClick={go}>{busy ? 'กำลังตั้งค่า…' : mode === 'new' ? 'สร้างกระเป๋าของเรา' : 'เข้าร่วมกระเป๋า'}</button>
      {err && <p role="alert" style={{ color: 'var(--tomato)', textAlign: 'center', margin: 0 }}>{err}</p>}
      <button className="btn quiet" onClick={() => supabase!.auth.signOut()}>ใช้อีเมลอื่น</button>
    </Frame>
  )
}

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../store/supabase'
import { createHousehold, joinHousehold, myHousehold, type CloudCtx } from '../store/cloud'
import { EXPENSE_CATS } from '../store/store'
import { Seg, SEAMUS } from '../components/ui'

const joinCodeFromHash = () => { const m = location.hash.match(/join=([A-Za-z0-9-]+)/); return m ? m[1].toUpperCase() : '' }
/** ลิงก์ในอีเมลมี token อยู่ข้างใน (บางแอปอีเมลห่อลิงก์ไว้อีกชั้น เลยถอดรหัสซ้ำ) */
function tokenFromLink(text: string): { token_hash: string; type: 'magiclink' | 'signup' | 'email' } | null {
  let s = text.trim()
  for (let i = 0; i < 3; i++) { try { const d = decodeURIComponent(s); if (d === s) break; s = d } catch { break } }
  const t = s.match(/[?&]token=([A-Za-z0-9_-]+)/)
  if (!t) return null
  const ty = s.match(/[?&]type=(magiclink|signup|email)/)?.[1] as 'magiclink' | 'signup' | 'email' | undefined
  return { token_hash: t[1], type: ty ?? 'magiclink' }
}
const thaiError = (e: unknown) => {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)
  const sec = m.match(/after (\d+) seconds/)?.[1]
  if (sec) return `รออีก ${sec} วินาทีแล้วลองใหม่`
  if (/rate limit/i.test(m)) return 'ส่งอีเมลครบโควตาชั่วโมงนี้แล้ว (Supabase ฟรีส่งได้ไม่กี่ฉบับ) ใช้รหัสผ่านแทนได้เลย'
  if (/invalid login credentials/i.test(m)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง ถ้ายังไม่เคยสมัคร ให้เลือก "สมัครใหม่"'
  if (/already registered/i.test(m)) return 'อีเมลนี้สมัครแล้ว เลือก "มีบัญชีแล้ว" แล้วเข้าใช้ได้เลย'
  if (/password should be/i.test(m)) return 'รหัสผ่านต้องยาวอย่างน้อย 6 ตัว'
  if (/email not confirmed/i.test(m)) return 'บัญชีนี้ยังไม่ได้ยืนยันอีเมล ให้เจ้าของโปรเจกต์ปิด "Confirm email" ใน Supabase'
  if (/expired|invalid/i.test(m)) return 'ลิงก์หรือรหัสใช้ไม่ได้หรือหมดอายุ ลองขอใหม่'
  return m
}

function Frame({ children, mascot = SEAMUS.welcome }: { children: ReactNode; mascot?: string }) {
  return (
    <div className="app">
      <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: '100dvh' }}>
        <img className="mascot jump" src={mascot} alt="" width={176} height={176} style={{ alignSelf: 'center', marginTop: 20, objectFit: 'contain' }} />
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
  const [useLink, setUseLink] = useState(false)
  const [mode, setMode] = useState<'in' | 'up'>(() => { try { return localStorage.getItem('krapao:email') ? 'in' : 'up' } catch { return 'up' } })
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('krapao:email') ?? '' } catch { return '' } })
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  if (useLink) return <LinkSignIn back={() => setUseLink(false)} />

  const go = async () => {
    const e = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(e)) { setErr('ใส่อีเมลให้ถูกต้องก่อน'); return }
    if (pw.length < 6) { setErr('รหัสผ่านต้องยาวอย่างน้อย 6 ตัว'); return }
    setBusy(true); setErr('')
    try { localStorage.setItem('krapao:email', e) } catch { /* ignore */ }
    if (mode === 'in') {
      const { error } = await sb.auth.signInWithPassword({ email: e, password: pw })
      if (error) setErr(thaiError(error))
    } else {
      const { data, error } = await sb.auth.signUp({ email: e, password: pw })
      if (error) setErr(thaiError(error))
      else if (!data.session) setErr('สมัครแล้ว แต่ Supabase ยังให้ยืนยันอีเมลก่อน ให้เจ้าของโปรเจกต์ปิด "Confirm email" แล้วกดเข้าใช้อีกครั้ง')
    }
    setBusy(false)
  }

  return (
    <Frame>
      <Seg label="บัญชี" value={mode} onChange={(v) => { setMode(v); setErr('') }} options={[['in', 'มีบัญชีแล้ว'], ['up', 'สมัครใหม่']]} />
      <label htmlFor="p-email" className="muted" style={{ fontSize: 13, marginTop: 8 }}>อีเมล</label>
      <input id="p-email" className="field" type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" style={{ background: 'var(--surface)' }} />
      <label htmlFor="p-pw" className="muted" style={{ fontSize: 13 }}>{mode === 'up' ? 'ตั้งรหัสผ่าน (อย่างน้อย 6 ตัว)' : 'รหัสผ่าน'}</label>
      <input id="p-pw" className="field" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} style={{ background: 'var(--surface)' }} />
      <button className="btn" disabled={busy} onClick={go}>{busy ? 'รอสักครู่…' : mode === 'up' ? 'สมัครและเข้าใช้' : 'เข้าใช้'}</button>
      {err && <p role="alert" style={{ color: 'var(--tomato)', textAlign: 'center', margin: 0 }}>{err}</p>}
      <button className="btn quiet" onClick={() => setUseLink(true)}>ลืมรหัสผ่าน? เข้าด้วยลิงก์ทางอีเมล</button>
    </Frame>
  )
}

function LinkSignIn({ back }: { back: () => void }) {
  const sb = supabase!
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('krapao:email') ?? '' } catch { return '' } })
  // จำว่าส่งลิงก์ไปแล้ว เผื่อ iPhone ปิดแอปตอนสลับไปเปิดอีเมล
  const [sent, setSentState] = useState(() => { try { return Date.now() - Number(localStorage.getItem('krapao:sentAt') ?? 0) < 3600_000 } catch { return false } })
  const setSent = (v: boolean) => { setSentState(v); try { if (v) localStorage.setItem('krapao:sentAt', String(Date.now())); else localStorage.removeItem('krapao:sentAt') } catch { /* ignore */ } }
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
    const link = tokenFromLink(code)
    const digits = code.replace(/\D/g, '')
    if (!link && digits.length < 6) { setBusy(false); setErr('วางลิงก์จากอีเมล หรือพิมพ์รหัสตัวเลข'); return }
    const { error } = link
      ? await sb.auth.verifyOtp({ token_hash: link.token_hash, type: link.type })
      : await sb.auth.verifyOtp({ email: email.trim(), token: digits, type: 'email' })
    setBusy(false)
    if (error) setErr(thaiError(error))
    else try { localStorage.removeItem('krapao:sentAt') } catch { /* ignore */ }
  }

  return (
    <Frame>
      {!sent ? (
        <>
          <p className="muted" style={{ textAlign: 'center', margin: '0 0 8px' }}>ใส่อีเมล แล้วเราจะส่งลิงก์เข้าใช้ให้ ไม่ต้องจำรหัสผ่าน</p>
          <label htmlFor="g-email" className="muted" style={{ fontSize: 13 }}>อีเมล</label>
          <input id="g-email" className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="you@example.com" style={{ background: 'var(--surface)' }} />
          <button className="btn" disabled={busy} onClick={send}>{busy ? 'กำลังส่ง…' : 'ส่งลิงก์เข้าใช้'}</button>
          <button className="btn quiet" onClick={back}>กลับไปใช้รหัสผ่าน</button>
        </>
      ) : (
        <>
          <p className="muted" style={{ textAlign: 'center', margin: '0 0 4px', lineHeight: 1.6 }}>ส่งอีเมลไปที่ {email} แล้ว</p>
          <div className="group" style={{ padding: 14, fontSize: 14, lineHeight: 1.7 }}>
            <b>เปิดแอปจากไอคอนบนหน้าจอโฮม?</b> ในอีเมล กดค้างที่ลิงก์ เลือก "คัดลอกลิงก์" แล้วกลับมาวางในช่องด้านล่าง<br />
            <span className="muted">เปิดในเบราว์เซอร์อยู่ กดลิงก์ในอีเมลได้เลย</span>
          </div>
          <label htmlFor="g-code" className="muted" style={{ fontSize: 13 }}>ลิงก์หรือรหัสจากอีเมล</label>
          <input id="g-code" className="field" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && verify()} placeholder="วางลิงก์ที่คัดลอกมา" style={{ background: 'var(--surface)' }} />
          <button className="btn" disabled={busy || !code.trim()} onClick={verify}>{busy ? 'กำลังตรวจ…' : 'เข้าใช้'}</button>
          <button className="btn quiet" onClick={() => { setSent(false); setCode('') }}>เปลี่ยนอีเมล หรือขอลิงก์ใหม่</button>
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
    <Frame mascot={SEAMUS.ledger}>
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

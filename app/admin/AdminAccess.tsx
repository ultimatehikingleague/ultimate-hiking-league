'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'

type Gate = 'checking' | 'denied' | 'ready' | 'expired' | 'challenge' | 'enroll' | 'pending' | 'error'
type Access = { state: Gate; factor?: string; seconds?: number }

export default function AdminAccess({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<Access>({ state: 'checking' })
  const [setup, setSetup] = useState<{id: string; qr: string}>()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(0)
  const activeUser = useRef<string | undefined>(undefined)
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const refresh = useCallback(async () => {
    const id = ++request.current
    try {
      const {data: {session}} = await supabase.auth.getSession()
      const result = session ? await supabase.rpc('uhl_admin_access') : null
      if (id !== request.current) return
      const next: Access = !result ? {state:'denied'} : result.error || !result.data ? {state:'error'} : result.data
      clearTimeout(timeout.current)
      if (next.state === 'ready') {
        if (!next.seconds || next.seconds > 604800) return setAccess({state:'expired'})
        timeout.current = setTimeout(() => setAccess({state:'expired'}), next.seconds * 1000)
      }
      setAccess(next)
    } catch {
      if (id === request.current) setAccess({state:'error'})
    }
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || activeUser.current !== session?.user.id) {
        activeUser.current = session?.user.id
        request.current++
        setAccess({state:'checking'})
        setSetup(undefined)
        setCode('')
      }
      clearTimeout(timer)
      timer = setTimeout(refresh, 0)
    })
    function visible() { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', visible)
    return () => {
      request.current++
      subscription.unsubscribe()
      clearTimeout(timer)
      clearTimeout(timeout.current)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [refresh])

  async function enroll() {
    setBusy(true)
    setError('')
    try {
      const {data,error} = await supabase.auth.mfa.enroll({
        factorType:'totp', issuer:'Ultimate Hiking League', friendlyName:'UHL Admin ' + Date.now(),
      })
      if (error || !data) throw Error()
      setSetup({id:data.id, qr:data.totp.qr_code})
    } catch { setError('Einrichtung nicht möglich. Bitte prüfe deine Sitzung.') }
    finally { setBusy(false) }
  }

  async function verify() {
    const factorId = setup?.id ?? access.factor
    if (!factorId || !/^\d{6}$/.test(code)) return
    setBusy(true)
    setError('')
    try {
      const {error} = await supabase.auth.mfa.challengeAndVerify({factorId,code})
      if (error) throw Error()
      setSetup(undefined)
      await refresh()
    } catch { setError('Bestätigung fehlgeschlagen. Bitte den aktuellen Code prüfen.') }
    finally { setCode(''); setBusy(false) }
  }

  async function logout() {
    request.current++
    clearTimeout(timeout.current)
    setAccess({state:'checking'})
    setSetup(undefined)
    setCode('')
    try {
      const {error} = await supabase.auth.signOut({scope:'global'})
      if (error) throw error
      window.location.replace('/login')
    } catch {
      setAccess({state:'error'})
      setError('Abmeldung nicht bestätigt. Bitte erneut versuchen.')
    }
  }
  const exit = <button type="button" className="text-sm text-amber-200 underline" onClick={logout}>Überall abmelden</button>
  if (access.state === 'ready') return <>
    <div className="mx-auto flex max-w-6xl justify-end px-5 pt-4">{exit}</div>
    {children}
  </>
  const challenge = access.state === 'challenge' || (access.state === 'enroll' && setup)
  return <main className="min-h-screen bg-[#141312] px-5 py-14 text-stone-100">
    <section className="mx-auto max-w-md space-y-5 rounded-3xl border border-white/10 bg-white/5 p-7">
      <h1 className="text-2xl font-bold">UHL · Adminbereich</h1>
      {access.state === 'checking' && <p role="status">Zugang wird geprüft…</p>}
      {access.state === 'denied' && <p>Bitte mit einem berechtigten <a className="underline" href="/login">Administratorkonto anmelden</a>.</p>}
      {access.state === 'expired' && <p>Die Sitzung ist abgelaufen. Bitte abmelden und erneut anmelden.</p>}
      {access.state === 'pending' && <p>Die sichere Gerätezuordnung muss noch persönlich bestätigt werden. Bei Geräteverlust bitte die Administration kontaktieren.</p>}
      {['pending','error'].includes(access.state) && <button className="uhl-action" onClick={refresh}>Zugang erneut prüfen</button>}
      {access.state === 'enroll' && !setup && <>
        <p>Verknüpfe deine Authenticator-App mit deinem UHL-Administratorkonto.</p>
        <button className="uhl-action" disabled={busy} onClick={enroll}>Authenticator einrichten</button>
      </>}
      {challenge && <form className="space-y-4" onSubmit={e=>{e.preventDefault(); void verify()}}>
        {setup && <><p>Scanne diesen QR-Code in deiner App. Teile ihn mit niemandem.</p>
          <img alt="Persönlicher Einrichtungs-Code" className="mx-auto bg-white p-3" width={240} height={240} src={setup.qr}/></>}
        <label className="block">Sechsstelliger Code aus der Authenticator-App
          <input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={e=>setCode(e.target.value.replace(/\D/g,''))}
            className="mt-2 block w-full rounded-xl bg-black/50 p-3 tracking-widest" />
        </label>
        <button className="uhl-action" disabled={busy || code.length !== 6}>Bestätigen</button>
      </form>}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-5 text-amber-200">
        <a href="/">Startseite</a>
        {access.state !== 'denied' && access.state !== 'checking' && exit}
      </div>
    </section>
  </main>
}

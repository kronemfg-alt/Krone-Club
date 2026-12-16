import { useEffect, useRef, useState } from 'react'
import { supabase, errMsg, firstName, memberNo, type Profile } from '../lib/supabase'
import { BackIcon, Sheet } from '../ui'
import { Privacy } from './Privacy'

export type Answers = { name: string; age: string; purpose: string; business: string; rev: string; sacrifice: string }
const KEY = 'krone_answers'
const empty: Answers = { name: '', age: '', purpose: '', business: '', rev: '', sacrifice: '' }
export const REVENUE = ['Começando do zero', 'Até R$100 mil', 'R$100 mil a R$500 mil', 'R$500 mil a R$1 milhão', 'Acima de R$1 milhão']

export function loadAnswers(): Answers { try { return { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return empty } }
export function answersComplete(a: Answers) { return a.name.trim().length > 2 && !!a.age && !!a.purpose.trim() && !!a.business.trim() && !!a.rev && !!a.sacrifice.trim() }

type Stage = 'welcome' | 's1' | 's2' | 's3' | 's4' | 's5' | 'email' | 'code' | 'analyzing' | 'approved'
const QUESTIONS: Stage[] = ['s1', 's2', 's3', 's4', 's5']

// signedIn: já tem sessão (ex.: voltou pelo login mas não terminou a entrada)
export function Onboarding({ signedIn, onDone }: { signedIn: boolean; onDone: (p: Profile) => void }) {
  const [a, setA] = useState<Answers>(loadAnswers)
  const [stage, setStage] = useState<Stage>(() => (signedIn && answersComplete(loadAnswers()) ? 'analyzing' : signedIn ? 's1' : 'welcome'))
  const [loginOnly, setLoginOnly] = useState(false)
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [pct, setPct] = useState(0)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const saved = useRef<Promise<Profile | null> | null>(null)

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(a)) }, [a])
  const set = (k: keyof Answers) => (e: { target: { value: string } }) => setA((x) => ({ ...x, [k]: e.target.value }))

  // Análise: anima ~7s enquanto salva de verdade no servidor
  useEffect(() => {
    if (stage !== 'analyzing') return
    setPct(0)
    const ref = localStorage.getItem('krone_ref') || ''
    saved.current = (async () => {
      const { data, error } = await supabase.rpc('complete_onboarding', {
        p_full_name: a.name, p_age: parseInt(a.age, 10) || null, p_purpose: a.purpose, p_business: a.business,
        p_revenue_goal: a.rev, p_sacrifice: a.sacrifice, p_referral: ref,
      })
      if (error) { setErr(errMsg(error)); return null }
      return data as Profile
    })()
    let p = 0
    const t = window.setInterval(async () => {
      p = Math.min(100, p + 1)
      setPct(p)
      if (p >= 100) {
        clearInterval(t)
        const prof = await saved.current
        if (prof) { localStorage.removeItem(KEY); setProfile(prof); setTimeout(() => setStage('approved'), 500) }
      }
    }, 70)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  const idx = QUESTIONS.indexOf(stage)
  const valid: Record<Stage, boolean> = {
    welcome: true, s1: a.name.trim().length > 2 && /^\d{1,2}$/.test(a.age.trim()), s2: !!a.purpose.trim(), s3: !!a.business.trim(), s4: !!a.rev,
    s5: !!a.sacrifice.trim(), email: /\S+@\S+\.\S+/.test(email) && (loginOnly || consent), code: /^\d{6}$/.test(code), analyzing: false, approved: true,
  }

  async function sendCode() {
    setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: location.origin } })
    setBusy(false)
    if (error) { setErr(errMsg(error)); return }
    setStage('code')
  }

  async function verify() {
    setBusy(true); setErr('')
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' })
    if (error || !data.user) { setBusy(false); setErr(errMsg(error)); return }
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', data.user.id).single()
    setBusy(false)
    if (prof?.onboarded) { onDone(prof as Profile); return }
    if (answersComplete(a)) setStage('analyzing')
    else { setLoginOnly(false); setStage('s1') }
  }

  function next() {
    if (!valid[stage] || busy) return
    if (stage === 'welcome') return setStage('s1')
    if (stage === 's5') return signedIn ? setStage('analyzing') : setStage('email')
    if (idx >= 0) return setStage(QUESTIONS[idx + 1])
    if (stage === 'email') return void sendCode()
    if (stage === 'code') return void verify()
    if (stage === 'approved' && profile) return onDone(profile)
  }
  function back() {
    setErr('')
    if (stage === 's1') return setStage('welcome')
    if (idx > 0) return setStage(QUESTIONS[idx - 1])
    if (stage === 'email') return setStage(loginOnly ? 'welcome' : 's5')
    if (stage === 'code') return setStage('email')
  }
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); next() } }

  const label = stage === 'welcome' ? 'Solicitar acesso' : stage === 's5' ? (signedIn ? 'Enviar solicitação' : 'Continuar') : stage === 'email' ? (loginOnly ? 'Receber código' : 'Enviar solicitação') : stage === 'code' ? (busy ? 'Verificando' : 'Confirmar') : stage === 'approved' ? 'Entrar no club' : 'Continuar'
  const showBack = idx >= 0 || stage === 'email' || stage === 'code'
  const stepPct = idx >= 0 ? (idx + 1) * 20 : stage === 'email' || stage === 'code' ? 100 : 0
  const msg = pct < 25 ? 'Recebemos sua solicitação.' : pct < 55 ? 'Analisando se o seu perfil combina com o Krone Club.' : pct < 85 ? 'Verificando vagas na Season 01.' : 'Finalizando sua análise.'

  return (
    <div className="app" style={{ padding: 'max(24px, env(safe-area-inset-top)) 28px max(28px, env(safe-area-inset-bottom))' }}>
      <div className="row between" style={{ minHeight: 44 }}>
        {showBack ? <button className="icon-btn" style={{ marginLeft: -12 }} onClick={back} aria-label="Voltar"><BackIcon /></button> : <span className="logo">KRONE</span>}
        <span className="label">{idx >= 0 ? `0${idx + 1} / 05` : ''}</span>
      </div>
      <div className="track" style={{ marginTop: 12, background: stepPct ? '#222' : 'transparent' }}><div style={{ width: stepPct + '%' }} /></div>

      <div className="scroll center gap28" style={{ padding: '32px 0' }} key={stage}>
        {stage === 'welcome' && (
          <div className="stack gap24 fade">
            <span className="eyebrow">Krone Club · Season 01</span>
            <h1 className="h1" style={{ fontSize: 40, lineHeight: 1.15 }}>Não é para todo mundo.</h1>
            <p className="p" style={{ fontSize: 14 }}>Uma comunidade de jovens que constroem. Responda cinco perguntas. Cada perfil é analisado antes da entrada.</p>
          </div>
        )}
        {stage === 's1' && (
          <div className="stack gap28 fade">
            <h2 className="q">Quem é você?</h2>
            <label className="field"><span className="label">Nome completo</span>
              <input className="input" style={{ fontSize: 20 }} value={a.name} onChange={set('name')} onKeyDown={enter} placeholder="Seu nome" autoComplete="name" autoFocus maxLength={80} /></label>
            <label className="field"><span className="label">Idade</span>
              <input className="input" style={{ fontSize: 20, width: 120 }} value={a.age} onChange={(e) => setA((x) => ({ ...x, age: e.target.value.replace(/\D/g, '').slice(0, 2) }))} onKeyDown={enter} inputMode="numeric" placeholder="00" /></label>
          </div>
        )}
        {stage === 's2' && <Question title="Qual é o seu propósito?" hint="O que te tira da cama todo dia. Sem frase pronta." value={a.purpose} onChange={set('purpose')} />}
        {stage === 's3' && <Question title="Conte sobre o seu negócio." hint="Seu ramo, o que você faz e em que fase está. Começando do zero também conta." value={a.business} onChange={set('business')} />}
        {stage === 's4' && (
          <div className="stack gap16 fade">
            <h2 className="q">Qual é a sua meta de faturamento para {new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0)}?</h2>
            <div className="stack" role="radiogroup" style={{ paddingTop: 8 }}>
              {REVENUE.map((r) => (
                <button key={r} role="radio" aria-checked={a.rev === r} onClick={() => setA((x) => ({ ...x, rev: r }))} className="row between"
                  style={{ minHeight: 56, background: 'none', border: 'none', borderBottom: '1px solid var(--line)', padding: 0, fontSize: 16, fontWeight: 300, color: a.rev === r ? 'var(--silver)' : 'var(--muted)', textAlign: 'left' }}>
                  {r}<span className={'dot' + (a.rev === r ? ' on' : '')} style={{ width: 14, height: 14 }} />
                </button>
              ))}
            </div>
          </div>
        )}
        {stage === 's5' && <Question title="Do que você abre mão nos próximos 90 dias?" hint="Todo objetivo grande cobra um preço. Qual é o seu?" value={a.sacrifice} onChange={set('sacrifice')} rows={3} />}
        {stage === 'email' && (
          <div className="stack gap24 fade">
            <h2 className="q">{loginOnly ? 'Bem-vindo de volta.' : 'Para onde enviamos a resposta?'}</h2>
            <p className="p">{loginOnly ? 'Digite seu e-mail. Enviaremos um código de acesso.' : 'Enviaremos um código para confirmar que é você.'}</p>
            <label className="field"><span className="label">E-mail</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={enter} placeholder="voce@email.com" autoComplete="email" autoFocus /></label>
            {!loginOnly && (
              <label className="row gap12" style={{ alignItems: 'flex-start', fontSize: 12, fontWeight: 300, lineHeight: 1.6, color: 'var(--muted)' }}>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3, accentColor: '#c8c8c8', width: 16, height: 16 }} />
                <span>Concordo com a <button type="button" onClick={() => setShowPrivacy(true)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--silver)', textDecoration: 'underline', fontSize: 12 }}>política de privacidade</button> e com o uso das minhas respostas para análise do perfil.</span>
              </label>
            )}
          </div>
        )}
        {stage === 'code' && (
          <div className="stack gap24 fade">
            <h2 className="q">Digite o código.</h2>
            <p className="p">Enviamos 6 dígitos para {email}. Confira também o spam.</p>
            <label className="field"><span className="sr">Código</span>
              <input className="input code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={enter} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" autoFocus /></label>
            <button className="link muted" style={{ alignSelf: 'flex-start' }} onClick={() => { setCode(''); void sendCode() }} disabled={busy}>Reenviar código</button>
          </div>
        )}
        {stage === 'analyzing' && (
          <div className="stack gap28 fade">
            <span className="eyebrow">Análise de perfil</span>
            <p style={{ margin: 0, minHeight: 76, fontSize: 24, fontWeight: 200, lineHeight: 1.4 }} aria-live="polite">{msg}</p>
            <div className="track"><div style={{ width: pct + '%', transition: 'width .07s linear' }} /></div>
            <div className="row between label"><span>{firstName(a.name).toUpperCase()}</span><span>{pct}%</span></div>
            {err && <><p className="error">{err}</p><button className="btn ghost" onClick={() => { setErr(''); setStage('s1'); setTimeout(() => setStage('analyzing')) }}>Tentar de novo</button></>}
          </div>
        )}
        {stage === 'approved' && profile && (
          <div className="stack gap28 fade">
            <span className="eyebrow">Acesso concedido</span>
            <h1 className="h1">Você está dentro, {firstName(profile.full_name)}.</h1>
            <MemberCard name={profile.full_name} number={profile.member_number} />
            <p className="p">Seu perfil combina com o que estamos construindo. A partir de agora, o seu progresso é público.</p>
          </div>
        )}
        {err && stage !== 'analyzing' && <p className="error" role="alert">{err}</p>}
      </div>

      {stage !== 'analyzing' && (
        <div className="stack gap8">
          <button className="btn" onClick={next} disabled={!valid[stage] || busy}>{label}</button>
          {stage === 'welcome' && <button className="link muted" onClick={() => { setLoginOnly(true); setStage('email') }}>Já sou membro</button>}
        </div>
      )}
      {showPrivacy && <Sheet title="Privacidade" onClose={() => setShowPrivacy(false)}><Privacy /></Sheet>}
    </div>
  )
}

function Question({ title, hint, value, onChange, rows = 4 }: { title: string; hint: string; value: string; onChange: (e: { target: { value: string } }) => void; rows?: number }) {
  return (
    <div className="stack gap16 fade">
      <h2 className="q">{title}</h2>
      <p className="p">{hint}</p>
      <label className="field"><span className="sr">{title}</span>
        <textarea className="textarea" style={{ fontSize: 17 }} rows={rows} value={value} onChange={onChange} placeholder="Escreva aqui" maxLength={2000} autoFocus /></label>
    </div>
  )
}

export function MemberCard({ name, number, season = 'Season 01' }: { name: string; number: number; season?: string }) {
  return (
    <div className="card">
      <div className="row between" style={{ alignItems: 'baseline' }}><span style={{ fontSize: 13, fontWeight: 300, letterSpacing: 8 }}>KRONE</span><span className="tiny" style={{ letterSpacing: 3 }}>CLUB</span></div>
      <div className="stack gap8">
        <span style={{ fontSize: 15, letterSpacing: 3 }}>{(name || 'Membro Krone').toUpperCase()}</span>
        <div className="row between tiny"><span>MEMBRO {memberNo(number)}</span><span>{season.toUpperCase()}</span></div>
      </div>
    </div>
  )
}

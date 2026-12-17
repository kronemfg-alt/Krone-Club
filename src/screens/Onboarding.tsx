import { useEffect, useRef, useState } from 'react'
import { supabase, errMsg, firstName, memberNo, myTimezone, type Profile } from '../lib/supabase'
import { t, lang, setLang, hasChosenLang, LANGS, COUNTRIES, countryName, DEFAULT_COUNTRY, revenueOptions, type Lang } from '../lib/i18n'
import { BackIcon, Sheet, KroneMark } from '../ui'
import { Privacy } from './Privacy'

export type Answers = { name: string; age: string; country: string; instagram: string; purpose: string; business: string; rev: string; sacrifice: string }
const KEY = 'krone_answers'
// motivo da recusa → pergunta para revisar e dica
const FIX: Record<string, [Stage, string]> = {
  nome: ['s1', 'Confira seu nome completo.'],
  idade: ['s1', 'Confira sua idade.'],
  instagram: ['s1', 'Confira seu Instagram.'],
  proposito: ['s2', 'Conte com mais clareza qual é o seu propósito.'],
  negocio: ['s3', 'Conte um pouco sobre o seu negócio. Se ainda não tem, pode dizer que está começando do zero.'],
  abre_mao: ['s5', 'Diga do que você vai abrir mão nos próximos 90 dias.'],
  respostas_iguais: ['s2', 'Cada pergunta precisa de uma resposta própria.'],
}
const empty: Answers = { name: '', age: '', country: '', instagram: '', purpose: '', business: '', rev: '', sacrifice: '' }

export function loadAnswers(): Answers { try { return { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return empty } }
// "@Fulano", "fulano" ou "instagram.com/fulano/?hl=pt" viram "fulano"
export const cleanIg = (h: string) => h.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@+/, '').replace(/[/?#].*$/, '').toLowerCase()
export const igOk = (h: string) => /^[a-z0-9._]{1,30}$/.test(cleanIg(h))
export function answersComplete(a: Answers) { return a.name.trim().length > 2 && !!a.age && !!a.country && igOk(a.instagram) && !!a.purpose.trim() && !!a.business.trim() && !!a.rev && !!a.sacrifice.trim() }

type Stage = 'lang' | 'welcome' | 's1' | 's2' | 's3' | 's4' | 's5' | 'email' | 'code' | 'analyzing' | 'approved' | 'rejected'
const QUESTIONS: Stage[] = ['s1', 's2', 's3', 's4', 's5']

// signedIn: já tem sessão (ex.: voltou pelo login mas não terminou a entrada)
export function Onboarding({ signedIn, onDone }: { signedIn: boolean; onDone: (p: Profile) => void }) {
  const [, setL] = useState<Lang>(lang())
  const [a, setA] = useState<Answers>(() => { const x = loadAnswers(); return x.country ? x : { ...x, country: DEFAULT_COUNTRY[lang()] } })
  const [stage, setStage] = useState<Stage>(() => (signedIn && answersComplete(loadAnswers()) ? 'analyzing' : signedIn ? 's1' : hasChosenLang() ? 'welcome' : 'lang'))
  const [loginOnly, setLoginOnly] = useState(false)
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [why, setWhy] = useState<string | null>(null)
  const [pct, setPct] = useState(0)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const saved = useRef<Promise<Profile | null> | null>(null)
  // Abertura: tela preta, o logo desce devagar e só então aparece a entrada (1x por visita)
  const [intro, setIntro] = useState(() => !signedIn && !sessionStorage.getItem('krone_intro'))
  useEffect(() => {
    if (!intro) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const tm = window.setTimeout(endIntro, reduce ? 1200 : 5200)
    return () => clearTimeout(tm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intro])
  function endIntro() { sessionStorage.setItem('krone_intro', '1'); setIntro(false) }

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(a)) }, [a])
  const set = (k: keyof Answers) => (e: { target: { value: string } }) => setA((x) => ({ ...x, [k]: e.target.value }))

  function chooseLang(l: Lang) {
    setLang(l); setL(l)
    setA((x) => ({ ...x, country: x.country && hasChosenLang() && x.name ? x.country : DEFAULT_COUNTRY[l] }))
    setStage('welcome')
  }

  // Análise: anima ~7s enquanto salva de verdade no servidor
  useEffect(() => {
    if (stage !== 'analyzing') return
    setPct(0)
    const ref = localStorage.getItem('krone_ref') || ''
    saved.current = (async () => {
      const { data, error } = await supabase.rpc('complete_onboarding', {
        p_full_name: a.name, p_age: parseInt(a.age, 10) || null, p_purpose: a.purpose, p_business: a.business,
        p_revenue_goal: a.rev, p_sacrifice: a.sacrifice, p_referral: ref,
        p_country: a.country, p_language: lang(), p_timezone: myTimezone(), p_instagram: cleanIg(a.instagram),
      })
      if (error) { setErr(errMsg(error)); return null }
      return data as Profile
    })()
    let p = 0
    const timer = window.setInterval(async () => {
      p = Math.min(100, p + 1)
      setPct(p)
      if (p >= 100) {
        clearInterval(timer)
        const prof = await saved.current
        if (prof?.onboarded) { localStorage.removeItem(KEY); setProfile(prof); setTimeout(() => setStage('approved'), 500) }
        else if (prof) {
          const { data: ap } = await supabase.from('applications').select('reason').eq('user_id', prof.id).maybeSingle()
          setWhy((ap?.reason as string | null) ?? null); setTimeout(() => setStage('rejected'), 500)
        }
      }
    }, 70)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  const idx = QUESTIONS.indexOf(stage)
  const valid: Record<Stage, boolean> = {
    lang: false, welcome: true, s1: a.name.trim().length > 2 && /^\d{1,2}$/.test(a.age.trim()) && !!a.country && igOk(a.instagram), s2: !!a.purpose.trim(), s3: !!a.business.trim(), s4: !!a.rev,
    s5: !!a.sacrifice.trim(), email: /\S+@\S+\.\S+/.test(email) && (loginOnly || consent), code: /^\d{6}$/.test(code), analyzing: false, approved: true, rejected: true,
  }

  async function sendCode() {
    setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: location.origin, data: { lang: lang() } } })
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
    if (stage === 'rejected') return setStage(FIX[(why ?? '').split(':')[0]]?.[0] ?? 's1')
  }
  function back() {
    setErr('')
    if (stage === 'welcome') return setStage('lang')
    if (stage === 's1') return setStage('welcome')
    if (idx > 0) return setStage(QUESTIONS[idx - 1])
    if (stage === 'email') return setStage(loginOnly ? 'welcome' : 's5')
    if (stage === 'code') return setStage('email')
  }
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); next() } }

  const label = stage === 'welcome' ? t('Solicitar acesso') : stage === 's5' ? (signedIn ? t('Enviar solicitação') : t('Continuar')) : stage === 'email' ? (loginOnly ? t('Receber código') : t('Enviar solicitação')) : stage === 'code' ? (busy ? t('Verificando') : t('Confirmar')) : stage === 'approved' ? t('Entrar no club') : stage === 'rejected' ? t('Revisar minhas respostas') : t('Continuar')
  const showBack = idx >= 0 || stage === 'email' || stage === 'code'
  const stepPct = idx >= 0 ? (idx + 1) * 20 : stage === 'email' || stage === 'code' ? 100 : 0
  const msg = pct < 25 ? t('Recebemos sua solicitação.') : pct < 55 ? t('Analisando se o seu perfil combina com o Krone Club.') : pct < 85 ? t('Verificando vagas na Season 01.') : t('Finalizando sua análise.')
  const year = new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0)
  const revs = revenueOptions(a.country)

  if (intro) return (
    <div className="intro" onClick={endIntro} role="presentation">
      <div className="intro-glow" />
      <div className="intro-mark">
        <div className="intro-logo"><KroneMark size={132} draw /></div>
        <span className="intro-word">KRONE</span>
      </div>
    </div>
  )

  return (
    <div className="app intro-in" style={{ padding: 'max(24px, env(safe-area-inset-top)) 28px max(28px, env(safe-area-inset-bottom))' }}>
      <div className="row between" style={{ minHeight: 44 }}>
        {showBack ? <button className="icon-btn" style={{ marginLeft: -12 }} onClick={back} aria-label={t('Voltar')}><BackIcon /></button> : <span style={{ color: 'var(--silver)' }}><KroneMark size={34} /></span>}
        {stage === 'welcome' ? <button className="link muted" onClick={() => setStage('lang')}>{LANGS.find((x) => x.code === lang())?.name}</button> : <span className="label">{idx >= 0 ? `0${idx + 1} / 05` : ''}</span>}
      </div>
      <div className="track" style={{ marginTop: 12, background: stepPct ? 'var(--track)' : 'transparent' }}><div style={{ width: stepPct + '%' }} /></div>

      <div className="scroll center gap28" style={{ padding: '32px 0' }} key={stage}>
        {stage === 'lang' && (
          <div className="stack gap24 fade">
            <span className="eyebrow">Language · Idioma</span>
            <div className="stack" role="radiogroup">
              {LANGS.map((l) => (
                <button key={l.code} role="radio" aria-checked={lang() === l.code && hasChosenLang()} onClick={() => chooseLang(l.code)} className="row between"
                  style={{ minHeight: 64, background: 'none', border: 'none', borderBottom: '1px solid var(--line)', padding: 0, fontSize: 22, fontWeight: 200, color: 'var(--silver)', textAlign: 'left' }}>
                  {l.name}<span className="label">{l.code.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {stage === 'welcome' && (
          <div className="stack gap24 fade">
            <span className="eyebrow">Season 01</span>
            <h1 className="h1" style={{ fontSize: 40, lineHeight: 1.15 }}>Krone Club</h1>
            <p className="p" style={{ fontSize: 14 }}>{t('Uma comunidade de jovens que constroem. Responda cinco perguntas. Cada perfil é analisado antes da entrada.')}</p>
          </div>
        )}
        {stage === 's1' && (
          <div className="stack gap28 fade">
            <h2 className="q">{t('Quem é você?')}</h2>
            <label className="field"><span className="label">{t('Nome completo')}</span>
              <input className="input" style={{ fontSize: 20 }} value={a.name} onChange={set('name')} onKeyDown={enter} placeholder={t('Seu nome')} autoComplete="name" autoFocus maxLength={80} /></label>
            <div className="row gap24" style={{ alignItems: 'flex-end' }}>
              <label className="field" style={{ width: 90 }}><span className="label">{t('Idade')}</span>
                <input className="input" style={{ fontSize: 20 }} value={a.age} onChange={(e) => setA((x) => ({ ...x, age: e.target.value.replace(/\D/g, '').slice(0, 2) }))} onKeyDown={enter} inputMode="numeric" placeholder="00" /></label>
              <label className="field grow"><span className="label">{t('País')}</span>
                <select className="select" style={{ fontSize: 18 }} value={a.country} onChange={set('country')}>
                  <option value="" disabled>{t('Selecione')}</option>
                  {COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
                </select></label>
            </div>
            <label className="field"><span className="label">Instagram</span>
              <div className="row ig-field" style={{ alignItems: 'baseline', gap: 2 }}>
                <span style={{ fontSize: 20, fontWeight: 300, color: 'var(--muted)' }}>@</span>
                <input className="input grow" style={{ fontSize: 20 }} value={a.instagram} onBlur={() => setA((x) => ({ ...x, instagram: igOk(x.instagram) ? cleanIg(x.instagram) : x.instagram }))} onChange={(e) => setA((x) => ({ ...x, instagram: e.target.value.replace(/\s/g, '') }))} onKeyDown={enter} placeholder={t('seuperfil')} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={80} />
              </div></label>
            {a.instagram.trim() && !igOk(a.instagram) && <p className="error" style={{ marginTop: -16 }}>{t('Use só letras, números, ponto e _.')}</p>}
          </div>
        )}
        {stage === 's2' && <Question title={t('Qual é o seu propósito?')} hint={t('O que te tira da cama todo dia. Sem frase pronta.')} value={a.purpose} onChange={set('purpose')} />}
        {stage === 's3' && <Question title={t('Conte sobre o seu negócio.')} hint={t('Seu ramo, o que você faz e em que fase está. Começando do zero também conta.')} value={a.business} onChange={set('business')} />}
        {stage === 's4' && (
          <div className="stack gap16 fade">
            <h2 className="q">{t('Qual é a sua meta de faturamento para {y}?', { y: year })}</h2>
            <div className="stack" role="radiogroup" style={{ paddingTop: 8 }}>
              {revs.map((r) => (
                <button key={r} role="radio" aria-checked={a.rev === r} onClick={() => setA((x) => ({ ...x, rev: r }))} className="row between"
                  style={{ minHeight: 56, background: 'none', border: 'none', borderBottom: '1px solid var(--line)', padding: 0, fontSize: 16, fontWeight: 300, color: a.rev === r ? 'var(--silver)' : 'var(--muted)', textAlign: 'left' }}>
                  {r}<span className={'dot' + (a.rev === r ? ' on' : '')} style={{ width: 14, height: 14 }} />
                </button>
              ))}
            </div>
          </div>
        )}
        {stage === 's5' && <Question title={t('Do que você abre mão nos próximos 90 dias?')} hint={t('Todo objetivo grande cobra um preço. Qual é o seu?')} value={a.sacrifice} onChange={set('sacrifice')} rows={3} />}
        {stage === 'email' && (
          <div className="stack gap24 fade">
            <h2 className="q">{loginOnly ? t('Bem-vindo de volta.') : t('Para onde enviamos a resposta?')}</h2>
            <p className="p">{loginOnly ? t('Digite seu e-mail. Enviaremos um código de acesso.') : t('Enviaremos um código para confirmar que é você.')}</p>
            <label className="field"><span className="label">{t('E-mail')}</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={enter} placeholder={t('voce@email.com')} autoComplete="email" autoFocus /></label>
            {!loginOnly && (
              <label className="row gap12" style={{ alignItems: 'flex-start', fontSize: 12, fontWeight: 300, lineHeight: 1.6, color: 'var(--muted)' }}>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3, accentColor: 'var(--silver)', width: 16, height: 16, flex: 'none' }} />
                <span>{t('Concordo com a')} <button type="button" onClick={() => setShowPrivacy(true)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--silver)', textDecoration: 'underline', fontSize: 12 }}>{t('política de privacidade')}</button> {t('e com o uso das minhas respostas para análise do perfil.')}</span>
              </label>
            )}
          </div>
        )}
        {stage === 'code' && (
          <div className="stack gap24 fade">
            <h2 className="q">{t('Digite o código.')}</h2>
            <p className="p">{t('Enviamos 6 dígitos para {e}. Confira também o spam.', { e: email })}</p>
            <label className="field"><span className="sr">{t('Código')}</span>
              <input className="input code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={enter} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" autoFocus /></label>
            <button className="link muted" style={{ alignSelf: 'flex-start' }} onClick={() => { setCode(''); void sendCode() }} disabled={busy}>{t('Reenviar código')}</button>
          </div>
        )}
        {stage === 'analyzing' && (
          <div className="stack gap28 fade">
            <span className="eyebrow">{t('Análise de perfil')}</span>
            <p style={{ margin: 0, minHeight: 76, fontSize: 24, fontWeight: 200, lineHeight: 1.4 }} aria-live="polite">{msg}</p>
            <div className="track"><div style={{ width: pct + '%', transition: 'width .07s linear' }} /></div>
            <div className="row between label"><span>{firstName(a.name).toUpperCase()}</span><span>{pct}%</span></div>
            {err && <><p className="error">{err}</p><button className="btn ghost" onClick={() => { setErr(''); setStage('s1'); setTimeout(() => setStage('analyzing')) }}>{t('Tentar de novo')}</button></>}
          </div>
        )}
        {stage === 'approved' && profile && (
          <div className="stack gap28 fade">
            <span className="eyebrow">{t('Acesso concedido')}</span>
            <h1 className="h1">{t('Você está dentro, {n}.', { n: firstName(profile.full_name) })}</h1>
            <MemberCard name={profile.full_name} number={profile.member_number} />
            <p className="p">{t('Seu perfil combina com o que estamos construindo. A partir de agora, o seu progresso é público.')}</p>
          </div>
        )}
        {stage === 'rejected' && (
          <div className="stack gap28 fade">
            <span className="eyebrow">{t('Análise de perfil')}</span>
            <h1 className="h1">{t('Não foi dessa vez.')}</h1>
            <p className="p" style={{ fontSize: 15, color: 'var(--silver)' }}>{t('Infelizmente não pudemos aprovar seu perfil desta vez.')}</p>
            {why && FIX[why.split(':')[0]] && <p className="p" style={{ color: 'var(--silver)', borderLeft: '1px solid var(--silver)', paddingLeft: 14 }}>{t(FIX[why.split(':')[0]][1])}</p>}
            <p className="p">{t('Responda cada pergunta com calma e de verdade. Não precisa faturar nem ter um negócio, mas precisamos entender quem você é e qual é o seu propósito.')}</p>
          </div>
        )}
        {err && stage !== 'analyzing' && <p className="error" role="alert">{err}</p>}
      </div>

      {stage !== 'analyzing' && stage !== 'lang' && (
        <div className="stack gap8">
          <button className="btn" onClick={next} disabled={!valid[stage] || busy}>{label}</button>
          {stage === 'welcome' && <button className="link muted" onClick={() => { setLoginOnly(true); setStage('email') }}>{t('Já sou membro')}</button>}
        </div>
      )}
      {showPrivacy && <Sheet title={t('Privacidade')} onClose={() => setShowPrivacy(false)}><Privacy /></Sheet>}
    </div>
  )
}

function Question({ title, hint, value, onChange, rows = 4 }: { title: string; hint: string; value: string; onChange: (e: { target: { value: string } }) => void; rows?: number }) {
  return (
    <div className="stack gap16 fade">
      <h2 className="q">{title}</h2>
      <p className="p">{hint}</p>
      <label className="field"><span className="sr">{title}</span>
        <textarea className="textarea" style={{ fontSize: 17 }} rows={rows} value={value} onChange={onChange} placeholder={t('Escreva aqui')} maxLength={2000} autoFocus /></label>
    </div>
  )
}

export function MemberCard({ name, number, season = 'Season 01' }: { name: string; number: number; season?: string }) {
  return (
    <div className="card">
      <div className="row between" style={{ alignItems: 'baseline' }}><span style={{ fontSize: 13, fontWeight: 300, letterSpacing: 8 }}>KRONE</span><span className="tiny" style={{ letterSpacing: 3 }}>CLUB</span></div>
      <div className="stack gap8">
        <span style={{ fontSize: 15, letterSpacing: 3 }}>{(name || t('Membro')).toUpperCase()}</span>
        <div className="row between tiny"><span>{t('Membro {n}', { n: memberNo(number) })}</span><span>{season.toUpperCase()}</span></div>
      </div>
    </div>
  )
}

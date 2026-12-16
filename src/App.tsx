import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Profile, type Season } from './lib/supabase'
import { Avatar, Loading, ToastHost, KroneMark } from './ui'
import { Onboarding } from './screens/Onboarding'
import { Setup } from './screens/Setup'
import { LockIn } from './screens/LockIn'
import { Ranking, Squad } from './screens/Ranking'
import { Rooms } from './screens/Rooms'
import { Events } from './screens/Events'
import { ProfileScreen } from './screens/Profile'
import { Admin } from './screens/Admin'
import { t, lang, setLang, type Lang } from './lib/i18n'
import { InstallSheet } from './screens/Install'
import { isStandalone } from './lib/extras'

type Tab = 'lock' | 'rank' | 'squad' | 'rooms' | 'events' | 'profile' | 'admin'
const TABS: [Tab, string][] = [['lock', 'LOCK-IN'], ['rank', 'RANKING'], ['squad', 'SQUAD'], ['rooms', 'SALAS'], ['events', 'EVENTOS']]

// Guarda o código de indicação vindo do link (?ref=XXXX)
const ref = new URLSearchParams(location.search).get('ref')
if (ref) { localStorage.setItem('krone_ref', ref.toUpperCase()); history.replaceState(null, '', location.pathname) }

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [season, setSeason] = useState<Season | null>(null)
  const [tab, setTab] = useState<Tab>('lock')
  const [loadedFor, setLoadedFor] = useState<string | null | undefined>(undefined)
  const [install, setInstall] = useState(false)
  const inApp = !!profile?.onboarded && !!profile.goals_set
  useEffect(() => {
    if (!inApp || isStandalone() || localStorage.getItem('krone_install_seen')) return
    const tm = window.setTimeout(() => setInstall(true), 1800)
    return () => clearTimeout(tm)
  }, [inApp])
  const closeInstall = () => { localStorage.setItem('krone_install_seen', '1'); setInstall(false) }

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const loadSeason = useCallback(async () => {
    const { data } = await supabase.from('seasons').select('*').eq('is_active', true).maybeSingle()
    setSeason((data as Season) ?? null)
  }, [])

  const uid = session?.user.id
  const ready = session !== undefined
  useEffect(() => {
    if (!ready) return
    let alive = true
    setTab('lock')
    if (!uid) { setProfile(null); setLoadedFor(null); return }
    void Promise.all([supabase.from('profiles').select('*').eq('id', uid).single(), loadSeason()]).then(([{ data }]) => {
      if (!alive) return
      const prof = data as Profile | null
      // O idioma salvo no perfil vale em qualquer aparelho
      if (prof?.onboarded && prof.language && prof.language !== lang()) { setLang(prof.language as Lang); location.reload(); return }
      setProfile(prof ?? null)
      setLoadedFor(uid)
    })
    return () => { alive = false }
  }, [uid, ready, loadSeason])

  // Só mostra algo depois de carregar o perfil desta sessão (evita pular a análise)
  if (!ready || loadedFor !== (uid ?? null)) return <div className="app"><Loading /></div>

  if (!session || !profile || !profile.onboarded) {
    return <><Onboarding key={session ? 'in' : 'out'} signedIn={!!session} onDone={(p) => { setProfile(p); void loadSeason() }} /><ToastHost /></>
  }
  if (!profile.goals_set) return <><Setup profile={profile} onSaved={setProfile} /><ToastHost /></>

  return (
    <div className="app">
      <header className="header">
        <button onClick={() => setTab('lock')} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--silver)' }} aria-label={t('Início')}><KroneMark size={34} /></button>
        <button onClick={() => setTab('profile')} aria-label={t('Seu perfil')} style={{ background: 'none', border: 'none', padding: 4, margin: -4 }}>
          <Avatar name={profile.full_name} url={profile.avatar_url} size={32} />
        </button>
      </header>
      <main className="scroll" key={tab}>
        {tab === 'lock' && <LockIn profile={profile} season={season} onOpenProfile={() => setTab('profile')} />}
        {tab === 'rank' && <Ranking profile={profile} season={season} />}
        {tab === 'squad' && <Squad profile={profile} />}
        {tab === 'rooms' && <Rooms profile={profile} />}
        {tab === 'events' && <Events profile={profile} />}
        {tab === 'profile' && <ProfileScreen profile={profile} season={season} onChange={setProfile} onAdmin={() => setTab('admin')} />}
        {tab === 'admin' && profile.is_admin && <Admin season={season} onBack={() => setTab('profile')} onSeason={() => void loadSeason()} />}
      </main>
      <nav className="nav" aria-label={t('Navegação')}>
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{id === 'rank' ? t('Ranking').toUpperCase() : t(label)}<i /></button>
        ))}
      </nav>
      {install && <InstallSheet onClose={closeInstall} />}
      <ToastHost />
    </div>
  )
}

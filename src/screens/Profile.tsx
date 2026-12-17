import { useEffect, useRef, useState } from 'react'
import { supabase, errMsg, memberNo, todayBR, daysBetween, myTimezone, type Profile, type Season } from '../lib/supabase'
import { uploadImage, storyImage, shareOrDownload, downloadReminder } from '../lib/media'
import { Avatar, Sheet, toast } from '../ui'
import { MemberCard } from './Onboarding'
import { GoalsForm } from './Setup'
import { Privacy } from './Privacy'
import { squadName } from './Ranking'
import { t, LANGS, COUNTRIES, countryName, setLang, type Lang } from '../lib/i18n'
import { BADGES, bestStreak, topBadge, badgeName, isStandalone, getTheme, setTheme, type Theme } from '../lib/extras'
import { InstallSheet } from './Install'
import { cleanIg } from './Onboarding'

export function ProfileScreen({ profile, season, onChange, onAdmin }: { profile: Profile; season: Season | null; onChange: (p: Profile) => void; onAdmin: () => void }) {
  const [editGoals, setEditGoals] = useState(false)
  const [privacy, setPrivacy] = useState(false)
  const [name, setName] = useState(profile.full_name)
  const [ig, setIg] = useState(profile.instagram ?? '')
  const [busy, setBusy] = useState(false)
  const [stats, setStats] = useState<{ points: number; streak: number; rank: number | null }>({ points: 0, streak: 0, rank: null })
  const [best, setBest] = useState(0)
  const [install, setInstall] = useState(false)
  const [theme, setTh] = useState<Theme>(getTheme())
  const fileRef = useRef<HTMLInputElement>(null)
  const refLink = `${location.origin}/?ref=${profile.referral_code}`

  useEffect(() => {
    void supabase.rpc('leaderboard').then(({ data }) => {
      const me = (data as { user_id: string; points: number; streak: number; rank: number }[] | null)?.find((r) => r.user_id === profile.id)
      if (me) setStats({ points: me.points, streak: me.streak, rank: me.rank })
    })
  }, [profile.id])

  useEffect(() => {
    if (!season) return
    void supabase.from('checkins').select('day').eq('user_id', profile.id).gte('day', season.starts_on).lte('day', season.ends_on)
      .then(({ data }) => setBest(bestStreak(((data as { day: string }[] | null) ?? []).map((c) => c.day))))
  }, [profile.id, season])
  const next = BADGES.find((b) => best < b.days)

  async function copyPerk() {
    const code = season?.perk_code ?? ''
    try { await navigator.clipboard.writeText(code); toast(t('Cupom copiado')) }
    catch { prompt(t('Copie o cupom:'), code) }
  }

  async function avatar(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setBusy(true)
    try {
      const url = await uploadImage('avatars', profile.id, f)
      const { data, error } = await supabase.rpc('update_profile', { p_full_name: null, p_avatar_url: url, p_goals: null, p_season_goal: null })
      if (error) throw error
      onChange(data as Profile); toast(t('Foto atualizada'))
    } catch (err) { toast(errMsg(err)) }
    setBusy(false)
  }

  async function saveIg() {
    const v = cleanIg(ig)
    if (v === (profile.instagram ?? '')) return
    const { data, error } = await supabase.rpc('set_my_instagram', { p_instagram: v })
    if (error) return toast(errMsg(error))
    setIg((data as string | null) ?? ''); onChange({ ...profile, instagram: data as string | null }); toast(t('Instagram atualizado'))
  }

  async function saveName() {
    if (name.trim() === profile.full_name || name.trim().length < 3) return
    const { data, error } = await supabase.rpc('update_profile', { p_full_name: name.trim(), p_avatar_url: null, p_goals: null, p_season_goal: null })
    if (error) return toast(errMsg(error))
    onChange(data as Profile); toast(t('Nome atualizado'))
  }

  async function changeLang(l: Lang) {
    const { error } = await supabase.rpc('update_profile', { p_full_name: null, p_avatar_url: null, p_goals: null, p_season_goal: null, p_language: l, p_timezone: myTimezone() })
    if (error) return toast(errMsg(error))
    setLang(l); location.reload()
  }

  async function changeCountry(c: string) {
    const { data, error } = await supabase.rpc('update_profile', { p_full_name: null, p_avatar_url: null, p_goals: null, p_season_goal: null, p_country: c, p_timezone: myTimezone() })
    if (error) return toast(errMsg(error))
    onChange(data as Profile)
  }

  async function story() {
    const total = season ? daysBetween(season.starts_on, season.ends_on) + 1 : 90
    const day = season ? Math.min(total, Math.max(1, daysBetween(season.starts_on, todayBR()) + 1)) : 1
    const blob = await storyImage({ name: profile.full_name, number: memberNo(profile.member_number), streak: stats.streak, day, total, points: stats.points, rank: stats.rank, season: season?.name ?? 'Season 01', badge: topBadge(best) ? badgeName(topBadge(best)!.days) : undefined })
    await shareOrDownload(blob, 'krone-lockin.png', t('Dia {d} do Lock-In. {l}', { d: day, l: refLink }))
  }

  async function copyRef() {
    try { await navigator.clipboard.writeText(refLink); toast(t('Link copiado')) }
    catch { prompt(t('Copie seu link:'), refLink) }
  }

  async function deleteAccount() {
    if (!confirm(t('Excluir sua conta apaga seu perfil, check-ins, posts e eventos para sempre. Continuar?'))) return
    const { error } = await supabase.rpc('delete_me')
    if (error) return toast(errMsg(error))
    await supabase.auth.signOut()
  }

  return (
    <div className="pad stack gap32 fade">
      <div className="row gap16">
        <button onClick={() => fileRef.current?.click()} disabled={busy} aria-label={t('Trocar foto de perfil')} style={{ background: 'none', border: 'none', padding: 0 }}>
          <Avatar name={profile.full_name} url={profile.avatar_url} size={72} />
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="sr" onChange={avatar} aria-label={t('Foto de perfil')} />
        <div className="stack gap4 grow">
          <span style={{ fontSize: 18, fontWeight: 300 }}>{profile.full_name}</span>
          <span className="tiny">{t('Membro {n}', { n: memberNo(profile.member_number) })} · {squadName(Math.floor((profile.member_number - 1) / 5) + 1)}</span>
          <button className="link muted" style={{ alignSelf: 'flex-start', minHeight: 32, padding: 0 }} onClick={() => fileRef.current?.click()}>{busy ? t('Enviando') : t('Trocar foto')}</button>
        </div>
      </div>

      <MemberCard name={profile.full_name} number={profile.member_number} season={season?.name} />
      <button className="btn" onClick={story}>{t('Compartilhar no Stories')}</button>

      <section className="stack gap16">
        <span className="eyebrow">{t('Conquistas')}</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {BADGES.map((b) => {
            const on = best >= b.days
            return (
              <div key={b.days} className="stack gap8" style={{ alignItems: 'center', textAlign: 'center' }} aria-label={`${badgeName(b.days)}: ${on ? t('conquistado') : t('bloqueado')}`}>
                <span className={'medal' + (on ? ' on' : '')}>{b.days}</span>
                <span className="tiny" style={{ letterSpacing: 1, color: on ? 'var(--silver)' : 'var(--dim)', lineHeight: 1.4 }}>{badgeName(b.days)}</span>
              </div>
            )
          })}
        </div>
        <p className="p">{next ? t('Melhor sequência: {b} dias. Faltam {n} para “{x}”.', { b: best, n: next.days - best, x: badgeName(next.days) }) : t('Você completou todas as conquistas da season.')}</p>
      </section>

      {season?.perk_code && (
        <section className="box stack gap12">
          <span className="eyebrow">{t('Benefício de membro')}</span>
          <span style={{ fontSize: 20, fontWeight: 300 }}>{season.perk_label || t('Desconto na loja Krone')}</span>
          <div className="row gap12" style={{ borderBottom: '1px solid var(--ring)', paddingBottom: 10 }}>
            <span className="grow" style={{ fontSize: 18, letterSpacing: 4 }}>{season.perk_code}</span>
            <button className="link" style={{ padding: 0 }} onClick={copyPerk}>{t('Copiar')}</button>
          </div>
          {season.perk_url && <a className="btn ghost sm" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', padding: '0 20px' }} href={season.perk_url} target="_blank" rel="noopener">{t('Ir para a loja')}</a>}
        </section>
      )}

      <section className="stack gap12">
        <span className="eyebrow">{t('Indique e ganhe')}</span>
        <p className="p">{t('Cada pessoa que entrar pelo seu link vale +50 pontos para você na season.')}</p>
        <div className="row gap12" style={{ borderBottom: '1px solid var(--ring)', paddingBottom: 10 }}>
          <span className="grow light" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{refLink}</span>
          <button className="link" style={{ padding: 0 }} onClick={copyRef}>{t('Copiar')}</button>
        </div>
      </section>

      <section className="stack gap12">
        <span className="eyebrow">{t('Suas metas')}</span>
        {profile.goals.map((g, i) => <span key={i} className="light" style={{ fontSize: 15 }}>{g}</span>)}
        <span className="p">{t('Season: {g}', { g: profile.season_goal || '—' })}</span>
        <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setEditGoals(true)}>{t('Editar metas')}</button>
      </section>

      <section className="stack gap24">
        <div className="row gap16">
          <label className="field grow"><span className="label">{t('Idioma')}</span>
            <select className="select" style={{ fontSize: 16 }} value={profile.language} onChange={(e) => changeLang(e.target.value as Lang)}>
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select></label>
          <label className="field grow"><span className="label">{t('País')}</span>
            <select className="select" style={{ fontSize: 16 }} value={profile.country} onChange={(e) => changeCountry(e.target.value)}>
              {COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
            </select></label>
        </div>
        <div className="row between" style={{ alignItems: 'center' }}>
          <span className="label">{t('Aparência')}</span>
          <div className="row gap8">
            {(['dark', 'light'] as Theme[]).map((th) => (
              <button key={th} className={'chip' + (theme === th ? ' on' : '')} onClick={() => { setTheme(th); setTh(th) }}>
                {t(th === 'dark' ? 'Escuro' : 'Claro')}
              </button>
            ))}
          </div>
        </div>
        <label className="field"><span className="label">{t('Nome')}</span>
          <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={saveName} /></label>
        <label className="field"><span className="label">Instagram</span>
          <div className="row ig-field" style={{ alignItems: 'baseline', gap: 2 }}>
            <span style={{ color: 'var(--muted)' }}>@</span>
            <input className="input grow" value={ig} maxLength={80} placeholder={t('seuperfil')} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setIg(e.target.value.replace(/\s/g, ''))} onBlur={saveIg} />
          </div>
          <span className="tiny" style={{ letterSpacing: 1, textTransform: 'none' }}>{t('Os membros veem seu @ para saber quem é você antes de um evento.')}</span></label>
      </section>

      <section className="stack" style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
        {!isStandalone() && <button className="link" style={{ textAlign: 'left' }} onClick={() => setInstall(true)}>{t('Instalar o app')}</button>}
        <button className="link" style={{ textAlign: 'left' }} onClick={() => { downloadReminder(21); toast(t('Abra o arquivo para criar o lembrete')) }}>{t('Lembrete diário (21h)')}</button>
        {profile.is_admin && <button className="link" style={{ textAlign: 'left' }} onClick={onAdmin}>{t('Painel admin')}</button>}
        <button className="link muted" style={{ textAlign: 'left' }} onClick={() => setPrivacy(true)}>{t('Privacidade')}</button>
        <button className="link muted" style={{ textAlign: 'left' }} onClick={() => supabase.auth.signOut()}>{t('Sair')}</button>
        <button className="link muted" style={{ textAlign: 'left' }} onClick={deleteAccount}>{t('Excluir conta')}</button>
      </section>

      {editGoals && <Sheet title={t('Metas')} onClose={() => setEditGoals(false)}><GoalsForm profile={profile} cta={t('Salvar')} onSaved={(p) => { onChange(p); setEditGoals(false); toast(t('Metas salvas')) }} /></Sheet>}
      {install && <InstallSheet onClose={() => setInstall(false)} />}
      {privacy && <Sheet title={t('Privacidade')} onClose={() => setPrivacy(false)}><Privacy /></Sheet>}
    </div>
  )
}

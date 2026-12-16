import { useState } from 'react'
import { supabase, errMsg, type Profile } from '../lib/supabase'
import { t, currency } from '../lib/i18n'
import { KroneMark } from '../ui'

export function GoalsForm({ profile, onSaved, cta }: { profile: Profile; onSaved: (p: Profile) => void; cta?: string }) {
  cta = cta ?? t('Começar o Lock-In')
  const [goals, setGoals] = useState<string[]>(profile.goals_set ? profile.goals : ['', '', ''])
  const [seasonGoal, setSeasonGoal] = useState(profile.season_goal)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const ok = goals.every((g) => g.trim()) && seasonGoal.trim()
  const ph = [t('Ex.: Treinar'), t('Ex.: 2h de deep work'), t('Ex.: Zero álcool')]

  async function save() {
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('update_profile', { p_full_name: null, p_avatar_url: null, p_goals: goals.map((g) => g.trim()), p_season_goal: seasonGoal.trim() })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    onSaved(data as Profile)
  }

  return (
    <div className="stack gap28">
      <div className="stack gap16">
        <span className="label">{t('3 metas diárias inegociáveis')}</span>
        {goals.map((g, i) => (
          <label key={i} className="field"><span className="sr">{t('Meta {n}', { n: i + 1 })}</span>
            <input className="input" value={g} maxLength={60} placeholder={ph[i]} onChange={(e) => setGoals((x) => x.map((y, j) => (j === i ? e.target.value : y)))} /></label>
        ))}
      </div>
      <label className="field"><span className="label">{t('Meta da season (90 dias)')}</span>
        <input className="input" value={seasonGoal} maxLength={120} placeholder={t('Ex.: Faturar {c}10 mil/mês', { c: currency(profile.country) })} onChange={(e) => setSeasonGoal(e.target.value)} /></label>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn" disabled={!ok || busy} onClick={save}>{busy ? t('Salvando') : cta}</button>
    </div>
  )
}

export function Setup({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  return (
    <div className="app">
      <div className="scroll pad" style={{ paddingTop: 'max(32px, env(safe-area-inset-top))' }}>
        <div className="stack gap32 fade">
          <span style={{ color: 'var(--silver)' }}><KroneMark size={34} /></span>
          <div className="stack gap12">
            <span className="eyebrow">Lock-In · Season 01</span>
            <h1 className="q">{t('Defina o que você vai cumprir todo dia.')}</h1>
            <p className="p">{t('Três metas diárias. Cada check-in pede uma foto como prova. Seu squad vê tudo.')}</p>
          </div>
          <GoalsForm profile={profile} onSaved={onSaved} />
        </div>
      </div>
    </div>
  )
}

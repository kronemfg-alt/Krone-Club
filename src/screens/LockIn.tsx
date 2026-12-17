import { useEffect, useRef, useState } from 'react'
import { supabase, errMsg, todayBR, daysBetween, type Profile, type Season } from '../lib/supabase'
import { uploadImage, downloadReminder } from '../lib/media'
import { Check, Loading, Sheet, Track, toast, KroneMark, buzz } from '../ui'
import { BADGES, badgeName } from '../lib/extras'
import { t, locale } from '../lib/i18n'

type Checkin = { id: number; day: string; goals_done: boolean[]; photo_url: string | null; points: number; is_joker: boolean }

export function LockIn({ profile, season, onOpenProfile }: { profile: Profile; season: Season | null; onOpenProfile: () => void }) {
  const [loading, setLoading] = useState(true)
  const [recent, setRecent] = useState<Checkin[]>([])
  const [streak, setStreak] = useState(0)
  const [rank, setRank] = useState<number | null>(null)
  const [points, setPoints] = useState(0)
  const [done, setDone] = useState([false, false, false])
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [badge, setBadge] = useState<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const today = todayBR()

  async function load() {
    const since = new Date(Date.now() - 40 * 86400000).toISOString().slice(0, 10)
    const [c, s, lb] = await Promise.all([
      supabase.from('checkins').select('id, day, goals_done, photo_url, points, is_joker').eq('user_id', profile.id).gte('day', since).order('day', { ascending: false }),
      supabase.rpc('streak_of', { uid: profile.id }),
      supabase.rpc('leaderboard'),
    ])
    setRecent((c.data as Checkin[]) ?? [])
    setStreak((s.data as number) ?? 0)
    const me = (lb.data as { user_id: string; rank: number; points: number }[] | null)?.find((r) => r.user_id === profile.id)
    setRank(me?.rank ?? null); setPoints(me?.points ?? 0)
    setLoading(false)
  }
  useEffect(() => { void load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Loading />
  if (!season) return <div className="pad"><p className="p">{t('Nenhuma season ativa no momento. Fique de olho: a próxima vem aí.')}</p></div>

  const total = daysBetween(season.starts_on, season.ends_on) + 1
  const day = Math.min(total, Math.max(0, daysBetween(season.starts_on, today) + 1))
  const notStarted = today < season.starts_on
  const ended = today > season.ends_on
  const todayC = recent.find((c) => c.day === today)
  const yday = new Date(Date.parse(today + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10)
  const dbefore = new Date(Date.parse(today + 'T12:00:00Z') - 2 * 86400000).toISOString().slice(0, 10)
  const month = today.slice(0, 7)
  const jokerUsed = recent.some((c) => c.is_joker && c.day.slice(0, 7) === month)
  const atRisk = !todayC && !recent.some((c) => c.day === yday) && recent.some((c) => c.day === dbefore) && yday >= season.starts_on
  const count = done.filter(Boolean).length
  const mult = Math.min(1 + Math.floor((streak + 1) / 7) * 0.1, 1.5)

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setPhoto(f); setPreview(URL.createObjectURL(f)); setErr('')
  }

  async function confirm() {
    if (!photo) return
    setBusy(true); setErr('')
    try {
      const url = await uploadImage('checkins', profile.id, photo)
      const { data, error } = await supabase.rpc('do_checkin', { p_goals_done: done, p_photo_url: url })
      if (!error) buzz(30)
      if (error) throw error
      const r = data as { points: number; streak: number }
      setPhoto(null); setPreview(null)
      if (BADGES.some((b) => b.days === r.streak)) setBadge(r.streak)
      else toast(t('Check-in feito · +{n} pts', { n: r.points }))
      await load()
    } catch (e) { setErr(errMsg(e)) }
    setBusy(false)
  }

  async function joker() {
    const { error } = await supabase.rpc('use_joker')
    if (error) return toast(errMsg(error))
    toast(t('Coringa usado. Streak salvo.'))
    await load()
  }

  return (
    <div className="pad stack gap32 fade">
      <section className="stack gap16">
        <span className="eyebrow">Lock-In · {season.name}</span>
        {notStarted ? (
          <p className="h1" style={{ fontSize: 28 }}>{t('Começa em {d}.', { d: new Date(season.starts_on + 'T12:00:00').toLocaleDateString(locale(), { day: '2-digit', month: 'long' }) })}</p>
        ) : (
          <div className="row gap12" style={{ alignItems: 'baseline' }}><span className="big">{day}</span><span className="label" style={{ fontSize: 13 }}>{t('/ {n} dias', { n: total })}</span></div>
        )}
        <Track pct={(day / total) * 100} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <div className="stack gap4"><span className="num">{streak}</span><span className="tiny">{t('Streak')}</span></div>
          <div className="stack gap4"><span className="num">{rank ? `#${rank}` : '—'}</span><span className="tiny">{t('Ranking')}</span></div>
          <div className="stack gap4"><span className="num">{points}</span><span className="tiny">{t('Pontos')}</span></div>
        </div>
      </section>

      {atRisk && (
        <section className="box stack gap12">
          <span className="label">{t('Streak em risco')}</span>
          <p className="p">{t('Você não fez check-in ontem.')} {jokerUsed ? t('O coringa deste mês já foi usado.') : t('Use o coringa do mês para não perder a sequência.')}</p>
          {!jokerUsed && <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={joker}>{t('Usar coringa')}</button>}
        </section>
      )}

      {!ended && !notStarted && (
        <section className="stack">
          <div className="row between" style={{ alignItems: 'baseline', paddingBottom: 8 }}>
            <h2 className="label" style={{ margin: 0, color: 'var(--silver)', letterSpacing: 4, fontWeight: 500 }}>{t('Metas de hoje')}</h2>
            <span className="label">{todayC ? todayC.goals_done.filter(Boolean).length : count} / 3</span>
          </div>
          {profile.goals.map((g, i) => {
            const on = todayC ? todayC.goals_done[i] : done[i]
            return (
              <button key={i} className="goal item" disabled={!!todayC} aria-pressed={on} onClick={() => { buzz(); setDone((d) => d.map((x, j) => (j === i ? !x : x))) }}>
                <span className={'dot' + (on ? ' on' : '')}>{on && <Check />}</span>
                <span className="grow" style={{ fontSize: 15 }}>{g}</span>
                <span className="label" style={{ letterSpacing: 1 }}>+10</span>
              </button>
            )
          })}
          <button className="link muted" style={{ alignSelf: 'flex-start' }} onClick={onOpenProfile}>{t('Editar metas')}</button>
        </section>
      )}

      {!ended && !notStarted && (todayC ? (
        <section className="stack gap12">
          <div className="row gap16">
            {todayC.photo_url && <img className="thumb" src={todayC.photo_url} alt={t('Sua foto do check-in de hoje')} />}
            <div className="stack gap4"><span className="label" style={{ color: 'var(--silver)' }}>{todayC.is_joker ? t('Coringa') : t('Check-in feito')}</span><span className="p">{t('+{n} pts hoje. Volte amanhã.', { n: todayC.points })}</span></div>
          </div>
        </section>
      ) : (
        <section className="stack gap12">
          <input ref={fileRef} type="file" accept="image/*" onChange={pick} className="sr" aria-label={t('Foto do check-in')} />
          <button className="btn" disabled={count === 0} onClick={() => fileRef.current?.click()}>{t('Fazer check-in')}</button>
          <p className="p" style={{ fontSize: 11, textAlign: 'center' }}>{count === 0 ? t('Marque as metas que você bateu hoje.') : t('Envie uma foto como prova · {n} pts', { n: Math.round((count * 10 + 10 + (count === 3 ? 20 : 0)) * mult) })}</p>
        </section>
      ))}

      {ended && <section className="box stack gap8"><span className="label">{t('Season encerrada')}</span><p className="p">{t('Confira o ranking final. A próxima season vem aí.')}</p></section>}

      <section className="stack gap12" style={{ paddingTop: 24, borderTop: '1px solid var(--line)' }}>
        <span className="eyebrow">{t('Meta da season')}</span>
        <span style={{ fontSize: 18, fontWeight: 300, lineHeight: 1.4 }}>{profile.season_goal || '—'}</span>
      </section>

      <section className="stack gap4" style={{ paddingTop: 8 }}>
        <span className="eyebrow">{t('Seus últimos dias')}</span>
        <div className="row gap4" style={{ paddingTop: 12, flexWrap: 'wrap' }} aria-label={t('Histórico de check-ins')}>
          {Array.from({ length: 14 }, (_, i) => {
            const d = new Date(Date.parse(today + 'T12:00:00Z') - (13 - i) * 86400000).toISOString().slice(0, 10)
            const c = recent.find((x) => x.day === d)
            return <span key={d} title={d} style={{ width: 16, height: 16, borderRadius: '50%', border: '1px solid ' + (c ? 'var(--silver)' : 'var(--line2)'), background: c && !c.is_joker ? 'var(--silver)' : 'transparent' }} />
          })}
        </div>
        <button className="link muted" style={{ alignSelf: 'flex-start', marginTop: 12 }} onClick={() => { downloadReminder(21); toast(t('Abra o arquivo para criar o lembrete')) }}>{t('Ativar lembrete diário (21h)')}</button>
      </section>

      {preview && (
        <Sheet title={t('Confirmar check-in')} onClose={() => { if (!busy) { setPhoto(null); setPreview(null) } }}>
          <img className="photo" src={preview} alt={t('Prévia da foto')} />
          <p className="p">{t('{n} de 3 metas · a foto fica visível para o club.', { n: count })}</p>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn" onClick={confirm} disabled={busy}>{busy ? t('Enviando') : t('Confirmar check-in')}</button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()} disabled={busy}>{t('Trocar foto')}</button>
        </Sheet>
      )}
      {badge && (
        <Sheet title={t('Conquista desbloqueada')} onClose={() => setBadge(null)}>
          <div className="stack gap16 badge-win" style={{ alignItems: 'center', textAlign: 'center', padding: '12px 0' }}>
            <span style={{ color: 'var(--silver)' }}><KroneMark size={88} draw /></span>
            <span style={{ fontSize: 64, fontWeight: 200, lineHeight: 1 }}>{badge}</span>
            <span className="eyebrow">{t('dias seguidos')}</span>
            <span style={{ fontSize: 22, fontWeight: 300 }}>{badgeName(badge)}</span>
            <p className="p">{t('Seu selo já aparece no perfil e no cartão dos Stories.')}</p>
          </div>
          <button className="btn" onClick={() => { setBadge(null); onOpenProfile() }}>{t('Ver no perfil')}</button>
          <button className="btn ghost" onClick={() => setBadge(null)}>{t('Continuar')}</button>
        </Sheet>
      )}
    </div>
  )
}

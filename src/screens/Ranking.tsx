import { useEffect, useState } from 'react'
import { supabase, type Profile, type Season } from '../lib/supabase'
import { Avatar, Loading, Track, IgLink } from '../ui'
import { t, plural } from '../lib/i18n'

type Row = { user_id: string; full_name: string; avatar_url: string | null; member_number: number; points: number; streak: number; rank: number }
type Sq = { user_id: string; full_name: string; avatar_url: string | null; squad: number; checked_today: boolean; goals_today: number; photo_today: string | null; streak: number; week_rate: number }

export function Ranking({ profile, season }: { profile: Profile; season: Season | null }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  useEffect(() => { void supabase.rpc('leaderboard').then(({ data }) => setRows((data as Row[]) ?? [])) }, [])
  if (!rows) return <Loading />
  return (
    <div className="pad stack gap28 fade">
      <h2 className="h2">{t('Ranking')}</h2>
      {season && (
        <section className="box stack gap8">
          <span className="eyebrow">{t('Prêmio')} · {season.name}</span>
          <span style={{ fontSize: 24, fontWeight: 300, letterSpacing: 1 }}>{season.prize || t('Em breve')}</span>
          <span className="p" style={{ fontSize: 12 }}>{t('Top 10: peça exclusiva. Completou a season: acesso ao drop Lock-In.')}</span>
        </section>
      )}
      <div className="stack">
        {rows.length === 0 && <p className="p">{t('Ninguém pontuou ainda. Seja o primeiro.')}</p>}
        {rows.map((r) => {
          const me = r.user_id === profile.id
          return (
            <div key={r.user_id} className="row gap16" style={{ minHeight: 60, padding: '0 12px', borderBottom: '1px solid var(--line)', background: me ? 'var(--hi)' : 'transparent' }}>
              <span className="light muted" style={{ width: 22, fontSize: 12 }}>{String(r.rank).padStart(2, '0')}</span>
              <Avatar name={r.full_name} url={r.avatar_url} size={32} />
              <span className="grow stack gap4"><span style={{ fontSize: 14, fontWeight: me ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me ? t('Você') : r.full_name}</span><span className="tiny" style={{ letterSpacing: 1 }}>{plural(r.streak, '{n} dia de streak', '{n} dias de streak')}</span></span>
              <span className="light" style={{ fontSize: 14, letterSpacing: 1 }}>{r.points}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const SQUAD_NAMES = ['Lobos', 'Falcões', 'Titãs', 'Corvos', 'Leões', 'Panteras', 'Tubarões', 'Águias', 'Ursos', 'Raposas']
export function squadName(n: number) { return `Squad ${String(n).padStart(2, '0')} · ${t(SQUAD_NAMES[(n - 1) % SQUAD_NAMES.length])}` }

export function Squad({ profile }: { profile: Profile }) {
  const [rows, setRows] = useState<Sq[] | null>(null)
  const [view, setView] = useState<Sq | null>(null)
  const [ig, setIg] = useState<Record<string, string | null>>({})
  useEffect(() => {
    void supabase.rpc('my_squad').then(async ({ data }) => {
      const r = (data as Sq[]) ?? []; setRows(r)
      if (r.length) { const { data: ps } = await supabase.from('profiles').select('id, instagram').in('id', r.map((x) => x.user_id)); setIg(Object.fromEntries((ps ?? []).map((p) => [p.id, p.instagram]))) }
    })
  }, [])
  if (!rows) return <Loading />
  const sq = rows[0]?.squad ?? 1
  const rate = rows.length ? Math.round(rows.reduce((a, r) => a + r.week_rate, 0) / rows.length) : 0
  const today = rows.filter((r) => r.checked_today).length
  return (
    <div className="pad stack gap28 fade">
      <div className="stack gap12">
        <h2 className="h2" style={{ fontSize: 22 }}>{squadName(sq)}</h2>
        <p className="p">{t('Seu squad são as pessoas que entraram junto com você. Cobrem, apoiem e não deixem ninguém para trás.')}</p>
      </div>
      <section className="stack gap12">
        <div className="row between label"><span>{t('Últimos 7 dias')}</span><span style={{ color: 'var(--silver)' }}>{rate}%</span></div>
        <Track pct={rate} />
        <span className="tiny">{t('{a} de {b} fizeram check-in hoje', { a: today, b: rows.length })}</span>
      </section>
      <div className="stack">
        {rows.length < 2 && <p className="p" style={{ paddingBottom: 16 }}>{t('Seu squad está se formando. Os próximos membros entram aqui com você.')}</p>}
        {rows.map((m) => (
          <button key={m.user_id} className="item goal" onClick={() => setView(m)} aria-label={t('Ver check-in de {n}', { n: m.full_name })}>
            <Avatar name={m.full_name} url={m.avatar_url} size={40} />
            <span className="grow stack gap4"><span style={{ fontSize: 14 }}>{m.user_id === profile.id ? t('Você') : m.full_name}</span><span className="p" style={{ fontSize: 12 }}>{m.checked_today ? t('{g}/3 metas hoje · {s}', { g: m.goals_today, s: plural(m.streak, '{n} dia', '{n} dias') }) : t('Sem check-in hoje · {s}', { s: plural(m.streak, '{n} dia', '{n} dias') })}</span></span>
            {m.photo_today ? <img className="thumb" src={m.photo_today} alt="" /> : <span className="tiny">{t('Pendente')}</span>}
          </button>
        ))}
      </div>
      {view && (
        <div className="sheet-bg" onClick={() => setView(null)} role="dialog" aria-label={t('Check-in de {n}', { n: view.full_name })}>
          <div className="sheet fade">
            <div className="row between gap12"><span className="label">{t('{n} · hoje', { n: view.full_name })}</span><IgLink h={ig[view.user_id]} size={13} /></div>
            {view.photo_today ? <img className="photo" src={view.photo_today} alt={t('Check-in de {n}', { n: view.full_name })} /> : <p className="p">{t('Sem check-in hoje · {s}', { s: plural(view.streak, '{n} dia', '{n} dias') })}</p>}
            <button className="btn ghost" onClick={() => setView(null)}>{t('Fechar')}</button>
          </div>
        </div>
      )}
    </div>
  )
}

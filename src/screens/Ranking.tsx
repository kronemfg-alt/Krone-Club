import { useEffect, useState } from 'react'
import { supabase, type Profile, type Season } from '../lib/supabase'
import { Avatar, Loading, Track } from '../ui'

type Row = { user_id: string; full_name: string; avatar_url: string | null; member_number: number; points: number; streak: number; rank: number }
type Sq = { user_id: string; full_name: string; avatar_url: string | null; squad: number; checked_today: boolean; goals_today: number; photo_today: string | null; streak: number; week_rate: number }

export function Ranking({ profile, season }: { profile: Profile; season: Season | null }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  useEffect(() => { void supabase.rpc('leaderboard').then(({ data }) => setRows((data as Row[]) ?? [])) }, [])
  if (!rows) return <Loading />
  return (
    <div className="pad stack gap28 fade">
      <h2 className="h2">Ranking</h2>
      {season && (
        <section className="box stack gap8">
          <span className="eyebrow">Prêmio · {season.name}</span>
          <span style={{ fontSize: 24, fontWeight: 300, letterSpacing: 1 }}>{season.prize || 'Em breve'}</span>
          <span className="p" style={{ fontSize: 12 }}>Top 10: peça exclusiva. Completou a season: acesso ao drop Lock-In.</span>
        </section>
      )}
      <div className="stack">
        {rows.length === 0 && <p className="p">Ninguém pontuou ainda. Seja o primeiro.</p>}
        {rows.map((r) => {
          const me = r.user_id === profile.id
          return (
            <div key={r.user_id} className="row gap16" style={{ minHeight: 60, padding: '0 12px', borderBottom: '1px solid var(--line)', background: me ? '#111' : 'transparent' }}>
              <span className="light muted" style={{ width: 22, fontSize: 12 }}>{String(r.rank).padStart(2, '0')}</span>
              <Avatar name={r.full_name} url={r.avatar_url} size={32} />
              <span className="grow stack gap4"><span style={{ fontSize: 14, fontWeight: me ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me ? 'Você' : r.full_name}</span><span className="tiny" style={{ letterSpacing: 1 }}>{r.streak} {r.streak === 1 ? "dia" : "dias"} de streak</span></span>
              <span className="light" style={{ fontSize: 14, letterSpacing: 1 }}>{r.points}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const SQUAD_NAMES = ['Lobos', 'Falcões', 'Titãs', 'Corvos', 'Leões', 'Panteras', 'Tubarões', 'Águias', 'Ursos', 'Raposas']
export function squadName(n: number) { return `Squad ${String(n).padStart(2, '0')} · ${SQUAD_NAMES[(n - 1) % SQUAD_NAMES.length]}` }

export function Squad({ profile }: { profile: Profile }) {
  const [rows, setRows] = useState<Sq[] | null>(null)
  const [view, setView] = useState<Sq | null>(null)
  useEffect(() => { void supabase.rpc('my_squad').then(({ data }) => setRows((data as Sq[]) ?? [])) }, [])
  if (!rows) return <Loading />
  const sq = rows[0]?.squad ?? 1
  const rate = rows.length ? Math.round(rows.reduce((a, r) => a + r.week_rate, 0) / rows.length) : 0
  const today = rows.filter((r) => r.checked_today).length
  return (
    <div className="pad stack gap28 fade">
      <div className="stack gap12">
        <h2 className="h2" style={{ fontSize: 22 }}>{squadName(sq)}</h2>
        <p className="p">Seu squad são as pessoas que entraram junto com você. Cobrem, apoiem e não deixem ninguém para trás.</p>
      </div>
      <section className="stack gap12">
        <div className="row between label"><span>Últimos 7 dias</span><span style={{ color: 'var(--silver)' }}>{rate}%</span></div>
        <Track pct={rate} />
        <span className="tiny">{today} de {rows.length} fizeram check-in hoje</span>
      </section>
      <div className="stack">
        {rows.length < 2 && <p className="p" style={{ paddingBottom: 16 }}>Seu squad está se formando. Os próximos membros entram aqui com você.</p>}
        {rows.map((m) => (
          <button key={m.user_id} className="item goal" onClick={() => m.photo_today && setView(m)} disabled={!m.photo_today} aria-label={m.photo_today ? `Ver check-in de ${m.full_name}` : undefined}>
            <Avatar name={m.full_name} url={m.avatar_url} size={40} />
            <span className="grow stack gap4"><span style={{ fontSize: 14 }}>{m.user_id === profile.id ? 'Você' : m.full_name}</span><span className="p" style={{ fontSize: 12 }}>{m.checked_today ? `${m.goals_today}/3 metas hoje · ${m.streak} ${m.streak === 1 ? "dia" : "dias"}` : `Sem check-in hoje · ${m.streak} ${m.streak === 1 ? "dia" : "dias"}`}</span></span>
            {m.photo_today ? <img className="thumb" src={m.photo_today} alt="" /> : <span className="tiny">Pendente</span>}
          </button>
        ))}
      </div>
      {view && (
        <div className="sheet-bg" onClick={() => setView(null)} role="dialog" aria-label={`Check-in de ${view.full_name}`}>
          <div className="sheet fade">
            <span className="label">{view.full_name} · hoje</span>
            <img className="photo" src={view.photo_today!} alt={`Check-in de ${view.full_name}`} />
            <button className="btn ghost" onClick={() => setView(null)}>Fechar</button>
          </div>
        </div>
      )}
    </div>
  )
}

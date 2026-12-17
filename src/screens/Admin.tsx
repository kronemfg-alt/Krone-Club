import { useEffect, useState } from 'react'
import { supabase, errMsg, memberNo, type Season } from '../lib/supabase'
import { Avatar, BackIcon, Loading, toast } from '../ui'
import { squadName } from './Ranking'

type Member = { id: string; member_number: number; full_name: string; avatar_url: string | null; created_at: string; applications: { instagram: string | null; age: number | null; purpose: string; business: string; revenue_goal: string; sacrifice: string } | null }

export function Admin({ season, onBack, onSeason }: { season: Season | null; onBack: () => void; onSeason: () => void }) {
  const [tab, setTab] = useState<'membros' | 'recusados' | 'season'>('membros')
  const [members, setMembers] = useState<Member[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [s, setS] = useState({ name: season?.name ?? 'Season 01', starts_on: season?.starts_on ?? '', ends_on: season?.ends_on ?? '', prize: season?.prize ?? '', perk_label: season?.perk_label ?? '', perk_code: season?.perk_code ?? '', perk_url: season?.perk_url ?? 'https://kronemgf.com' })
  const [stats, setStats] = useState({ checkinsToday: 0, posts: 0, events: 0, pending: 0 })
  type Rejected = { user_id: string; instagram: string | null; purpose: string; business: string; sacrifice: string; reason: string | null; reviewed_at: string; profiles: { full_name: string } | null }
  const [rejected, setRejected] = useState<Rejected[]>([])
  const loadRejected = () => supabase.from('applications').select('user_id, instagram, purpose, business, sacrifice, reason, reviewed_at, profiles(full_name)').eq('status', 'rejected').order('reviewed_at', { ascending: false }).limit(30)
    .then(({ data }) => setRejected((data as unknown as Rejected[]) ?? []))
  async function approveAnyway(r: Rejected) {
    if (!confirm(`Aprovar ${r.profiles?.full_name || 'esta pessoa'} mesmo assim?`)) return
    const { error } = await supabase.rpc('admin_approve', { p_user: r.user_id })
    if (error) return toast(errMsg(error))
    toast('Aprovado'); void loadRejected()
  }

  useEffect(() => {
    void supabase.from('profiles').select('id, member_number, full_name, avatar_url, created_at, applications(instagram, age, purpose, business, revenue_goal, sacrifice)').eq('onboarded', true).order('member_number', { ascending: false })
      .then(({ data }) => setMembers((data as unknown as Member[]) ?? []))
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
    void Promise.all([
      supabase.from('checkins').select('id', { count: 'exact', head: true }).eq('day', today),
      supabase.from('posts').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }).eq('approved', false),
    ]).then(([a, b, c, d]) => setStats({ checkinsToday: a.count ?? 0, posts: b.count ?? 0, events: c.count ?? 0, pending: d.count ?? 0 }))
    void loadRejected()
  }, [])

  async function saveSeason() {
    if (!s.starts_on || !s.ends_on || s.ends_on < s.starts_on) return toast('Datas inválidas')
    const { error } = season
      ? await supabase.from('seasons').update(s).eq('id', season.id)
      : await supabase.from('seasons').insert({ ...s, is_active: true })
    if (error) return toast(errMsg(error))
    toast('Season salva'); onSeason()
  }

  async function newSeason() {
    if (!confirm('Encerrar a season atual e abrir uma nova? O ranking recomeça do zero.')) return
    if (season) await supabase.from('seasons').update({ is_active: false }).eq('id', season.id)
    const n = (parseInt((season?.name ?? '').replace(/\D/g, ''), 10) || 0) + 1
    const start = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
    const end = new Date(Date.parse(start + 'T12:00:00Z') + 89 * 86400000).toISOString().slice(0, 10)
    const { error } = await supabase.from('seasons').insert({ name: `Season ${String(n).padStart(2, '0')}`, starts_on: start, ends_on: end, prize: season?.prize ?? '', perk_label: season?.perk_label ?? '', perk_code: season?.perk_code ?? '', perk_url: season?.perk_url ?? '', is_active: true })
    if (error) return toast(errMsg(error))
    toast('Nova season aberta'); onSeason()
  }

  function exportCsv() {
    if (!members) return
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [['membro', 'nome', 'instagram', 'idade', 'proposito', 'negocio', 'meta_faturamento', 'abre_mao', 'entrou_em'],
      ...members.map((m) => [m.member_number, m.full_name, m.applications?.instagram ? '@' + m.applications.instagram : '', m.applications?.age, m.applications?.purpose, m.applications?.business, m.applications?.revenue_goal, m.applications?.sacrifice, m.created_at.slice(0, 10)])]
    const url = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a'); a.href = url; a.download = 'krone-membros.csv'; a.click()
  }

  const shown = members?.filter((m) => !q || m.full_name.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="pad stack gap24 fade">
      <div className="row gap8"><button className="icon-btn" style={{ marginLeft: -12 }} onClick={onBack} aria-label="Voltar"><BackIcon /></button><h2 className="h2" style={{ fontSize: 22 }}>Admin</h2></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
        {[['Membros', members?.length ?? 0], ['Check-ins hoje', stats.checkinsToday], ['Posts', stats.posts], ['Eventos', stats.events]].map(([l, v]) => (
          <div key={l as string} className="stack gap4"><span className="num">{v}</span><span className="tiny" style={{ letterSpacing: 1 }}>{l}</span></div>
        ))}
      </div>
      {stats.pending > 0 && <div className="box stack gap8"><span className="label">{stats.pending === 1 ? '1 evento aguardando aprovação' : `${stats.pending} eventos aguardando aprovação`}</span><p className="p">Abra a aba Eventos para aprovar ou recusar.</p></div>}
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'membros'} className={tab === 'membros' ? 'on' : ''} onClick={() => setTab('membros')}>MEMBROS</button>
        <button role="tab" aria-selected={tab === 'recusados'} className={tab === 'recusados' ? 'on' : ''} onClick={() => setTab('recusados')}>RECUSADOS{rejected.length ? ` (${rejected.length})` : ''}</button>
        <button role="tab" aria-selected={tab === 'season'} className={tab === 'season' ? 'on' : ''} onClick={() => setTab('season')}>SEASON</button>
      </div>
      {tab === 'membros' && (!shown ? <Loading /> : (
        <div className="stack">
          <div className="row gap12" style={{ paddingBottom: 12 }}>
            <label className="field grow"><span className="sr">Buscar</span><input className="input" style={{ fontSize: 15 }} placeholder="Buscar por nome" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <button className="link" onClick={exportCsv}>Exportar CSV</button>
          </div>
          {shown.map((m) => (
            <div key={m.id} style={{ borderBottom: '1px solid var(--line)' }}>
              <button className="item goal" style={{ borderBottom: 'none' }} onClick={() => setOpen(open === m.id ? null : m.id)} aria-expanded={open === m.id}>
                <Avatar name={m.full_name} url={m.avatar_url} size={32} />
                <span className="grow stack gap4"><span style={{ fontSize: 14 }}>{m.full_name}</span><span className="tiny" style={{ letterSpacing: 1 }}>{memberNo(m.member_number)} · {m.applications?.age ?? '—'} anos · {squadName(Math.floor((m.member_number - 1) / 5) + 1)}</span></span>
              </button>
              {open === m.id && m.applications && (
                <div className="stack gap12" style={{ paddingBottom: 20 }}>
                  <Ig h={m.applications.instagram} />
                  {[['Propósito', m.applications.purpose], ['Negócio', m.applications.business], ['Meta de faturamento', m.applications.revenue_goal], ['Abre mão de', m.applications.sacrifice]].map(([l, v]) => (
                    <div key={l} className="stack gap4"><span className="label">{l}</span><p className="body" style={{ fontSize: 13 }}>{v}</p></div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
      {tab === 'recusados' && (
        <div className="stack gap24">
          <p className="p">Quem a análise automática recusou. A pessoa pode revisar as respostas e tentar de novo. Se achar que merece entrar, aprove aqui.</p>
          {rejected.length === 0 ? <p className="p" style={{ color: 'var(--silver)' }}>Ninguém recusado.</p> : rejected.map((r) => (
            <div key={r.user_id} className="stack gap12" style={{ paddingBottom: 20, borderBottom: '1px solid var(--line)' }}>
              <span style={{ fontSize: 15 }}>{r.profiles?.full_name || '—'}</span>
              <Ig h={r.instagram} />
              {[['Propósito', r.purpose], ['Negócio', r.business], ['Abre mão de', r.sacrifice]].map(([l, v]) => (
                <div key={l} className="stack gap4"><span className="label">{l}</span><p className="body" style={{ fontSize: 13 }}>{v || '—'}</p></div>
              ))}
              <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => approveAnyway(r)}>Aprovar mesmo assim</button>
            </div>
          ))}
        </div>
      )}
      {tab === 'season' && (
        <div className="stack gap24">
          <label className="field"><span className="label">Nome</span><input className="input" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></label>
          <div className="row gap16">
            <label className="field grow"><span className="label">Início</span><input className="input" type="date" value={s.starts_on} onChange={(e) => setS({ ...s, starts_on: e.target.value })} /></label>
            <label className="field grow"><span className="label">Fim</span><input className="input" type="date" value={s.ends_on} onChange={(e) => setS({ ...s, ends_on: e.target.value })} /></label>
          </div>
          <label className="field"><span className="label">Prêmio</span><input className="input" value={s.prize} onChange={(e) => setS({ ...s, prize: e.target.value })} /></label>
          <div className="stack gap16" style={{ paddingTop: 8, borderTop: '1px solid var(--line)' }}>
            <span className="eyebrow" style={{ paddingTop: 16 }}>Benefício de membro (cupom)</span>
            <p className="p">Aparece no perfil de todos os membros. Deixe o código vazio para esconder.</p>
            <label className="field"><span className="label">Título</span><input className="input" placeholder="15% OFF na loja Krone" value={s.perk_label} onChange={(e) => setS({ ...s, perk_label: e.target.value })} /></label>
            <label className="field"><span className="label">Código do cupom</span><input className="input" placeholder="KRONECLUB15" value={s.perk_code} onChange={(e) => setS({ ...s, perk_code: e.target.value.toUpperCase().replace(/\s/g, '') })} /></label>
            <label className="field"><span className="label">Link da loja</span><input className="input" type="url" value={s.perk_url} onChange={(e) => setS({ ...s, perk_url: e.target.value })} /></label>
          </div>
          <button className="btn" onClick={saveSeason}>Salvar season</button>
          <button className="btn ghost" onClick={newSeason}>Encerrar e abrir nova season</button>
          <p className="p">Para dar o selo Krone Sponsored a um evento, abra o evento na aba Eventos. Para apagar posts, use o botão Apagar nas Salas.</p>
        </div>
      )}
    </div>
  )
}

function Ig({ h }: { h: string | null | undefined }) {
  if (!h) return <span className="tiny" style={{ letterSpacing: 1 }}>Instagram não informado</span>
  return <a className="link" style={{ alignSelf: 'flex-start', padding: 0, minHeight: 0, textTransform: 'none', letterSpacing: 1, fontSize: 13 }} href={`https://instagram.com/${h}`} target="_blank" rel="noopener noreferrer">@{h} ↗</a>
}

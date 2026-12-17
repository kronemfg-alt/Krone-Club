import { useEffect, useState } from 'react'
import { supabase, errMsg, type Profile } from '../lib/supabase'
import { Loading, Sheet, toast, IgLink, buzz } from '../ui'
import { t, locale } from '../lib/i18n'

const KINDS = ['TREINO', 'JANTAR', 'ENCONTRO', 'VIAGEM'] as const
export const SPONSOR_MIN = 8
type Ev = { id: number; host_id: string; kind: string; title: string; starts_at: string; place: string; description: string; sponsored: boolean; approved: boolean; profiles: { full_name: string; instagram: string | null }; event_rsvps: { user_id: string; profiles: { full_name: string; instagram: string | null } }[] }

function when(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString(locale(), { weekday: 'short', day: '2-digit', month: 'short' }).replace('.', '').toUpperCase() + ' · ' + d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
}

export function Events({ profile }: { profile: Profile }) {
  const [list, setList] = useState<Ev[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState<Ev | null>(null)

  async function load() {
    const since = new Date(Date.now() - 6 * 3600000).toISOString()
    const { data } = await supabase.from('events').select('*, profiles!events_host_id_fkey(full_name, instagram), event_rsvps(user_id, profiles(full_name, instagram))').gte('starts_at', since).order('starts_at')
    setList((data as unknown as Ev[]) ?? [])
  }
  useEffect(() => { void load() }, [])

  async function rsvp(e: Ev) {
    const going = e.event_rsvps.some((r) => r.user_id === profile.id)
    // atualiza na hora; o servidor confirma por trás
    const me = { user_id: profile.id, profiles: { full_name: profile.full_name, instagram: profile.instagram ?? null } }
    setList((l) => l?.map((x) => x.id !== e.id ? x : { ...x, event_rsvps: going ? x.event_rsvps.filter((r) => r.user_id !== profile.id) : [...x.event_rsvps, me] }) ?? null)
    if (!going) { buzz(); toast(t('Presença confirmada')) }
    const { error } = going
      ? await supabase.from('event_rsvps').delete().eq('event_id', e.id).eq('user_id', profile.id)
      : await supabase.from('event_rsvps').insert({ event_id: e.id, user_id: profile.id })
    if (error) toast(errMsg(error))
    void load()
  }

  async function sponsor(e: Ev) {
    const { error } = await supabase.from('events').update({ sponsored: !e.sponsored }).eq('id', e.id)
    if (error) return toast(errMsg(error))
    setOpen(null); await load()
  }

  async function approve(e: Ev) {
    const { error } = await supabase.from('events').update({ approved: true }).eq('id', e.id)
    if (error) return toast(errMsg(error))
    toast(t('Evento aprovado')); setOpen(null); await load()
  }

  async function reject(e: Ev) {
    if (!confirm(t('Recusar e apagar este evento?'))) return
    const { error } = await supabase.from('events').delete().eq('id', e.id)
    if (error) return toast(errMsg(error))
    toast(t('Evento recusado')); setOpen(null); await load()
  }

  async function remove(e: Ev) {
    if (!confirm(t('Cancelar este evento?'))) return
    const { error } = await supabase.from('events').delete().eq('id', e.id)
    if (error) return toast(errMsg(error))
    setOpen(null); await load()
  }

  return (
    <div className="pad stack gap24 fade">
      <div className="row between"><h2 className="h2">{t('Eventos')}</h2><button className="link" onClick={() => setCreating(true)}>{t('+ Criar')}</button></div>
      <p className="p">{t('Treinos, jantares, encontros e viagens criados pelos membros. Com {n} confirmados, vira Krone Sponsored: a marca entra com kit e apoio.', { n: SPONSOR_MIN })}</p>
      {!list ? <Loading /> : list.length === 0 ? <p className="p" style={{ color: 'var(--silver)' }}>{t('Nenhum evento marcado. Crie o primeiro.')}</p> : [...list].sort((a, b) => Number(a.approved ?? true) - Number(b.approved ?? true)).map((e) => {
        const pending = e.approved === false
        if (pending) return (
          <article key={e.id} className="stack gap8 box">
            <span className="label">{t('Aguardando aprovação')} · {t(e.kind)} · {when(e.starts_at)}</span>
            <button onClick={() => setOpen(e)} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: 'var(--silver)', fontSize: 20, fontWeight: 300 }}>{e.title}</button>
            <span className="p" style={{ fontSize: 12 }}>{e.place} · {t('por {n}', { n: e.host_id === profile.id ? t('você') : e.profiles.full_name })}</span>
            {profile.is_admin ? (
              <div className="row gap12" style={{ paddingTop: 4 }}>
                <button className="btn sm" onClick={() => approve(e)}>{t('Aprovar')}</button>
                <button className="btn sm ghost" onClick={() => reject(e)}>{t('Recusar')}</button>
              </div>
            ) : <p className="p" style={{ fontSize: 12 }}>{t('Só você vê este evento. Ele aparece para todos assim que a Krone aprovar.')}</p>}
          </article>
        )
        const going = e.event_rsvps.some((r) => r.user_id === profile.id)
        const sponsored = e.sponsored || e.event_rsvps.length >= SPONSOR_MIN
        return (
          <article key={e.id} className="stack gap8" style={{ paddingBottom: 24, borderBottom: '1px solid var(--line)' }}>
            <div className="row between gap8"><span className="label">{t(e.kind)} · {when(e.starts_at)}</span>{sponsored && <span className="badge">KRONE SPONSORED</span>}</div>
            <button onClick={() => setOpen(e)} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: 'var(--silver)', fontSize: 20, fontWeight: 300, letterSpacing: 0.5 }}>{e.title}</button>
            <span className="p" style={{ fontSize: 12 }}>{e.place} · {t('por {n}', { n: e.host_id === profile.id ? t('você') : e.profiles.full_name })}{e.host_id !== profile.id && e.profiles.instagram && <> · <IgLink h={e.profiles.instagram} /></>}</span>
            <div className="row between gap12" style={{ paddingTop: 4 }}>
              <button className="link muted" onClick={() => setOpen(e)}>{t('{n} confirmados', { n: e.event_rsvps.length })}</button>
              <button className={'btn sm' + (going ? '' : ' ghost')} style={going ? {} : { borderColor: 'var(--silver)' }} onClick={() => rsvp(e)}>{going ? t('Confirmado') : t('Eu vou')}</button>
            </div>
          </article>
        )
      })}
      {creating && <CreateEvent profile={profile} onClose={(ok) => { setCreating(false); if (ok) void load() }} />}
      {open && (
        <Sheet title={t(open.kind)} onClose={() => setOpen(null)}>
          <span style={{ fontSize: 24, fontWeight: 300 }}>{open.title}</span>
          <span className="label">{when(open.starts_at)}</span>
          <span className="p">{open.place} · {t('por {n}', { n: open.profiles.full_name })} {open.profiles.instagram && <IgLink h={open.profiles.instagram} size={13} />}</span>
          {open.description && <p className="body">{open.description}</p>}
          <div className="stack gap8"><span className="label">{t('Confirmados ({n})', { n: open.event_rsvps.length })}</span>
            {open.event_rsvps.length === 0 ? <p className="p">{t('Ninguém ainda.')}</p> : open.event_rsvps.map((r) => (
              <div key={r.user_id} className="row between gap12" style={{ minHeight: 32 }}><span className="p" style={{ color: 'var(--silver)' }}>{r.profiles.full_name}</span><IgLink h={r.profiles.instagram} size={13} /></div>
            ))}</div>
          <a className="link muted" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(open.place)}`} target="_blank" rel="noreferrer">{t('Ver no mapa')}</a>
          {profile.is_admin && open.approved === false && <button className="btn" onClick={() => approve(open)}>{t('Aprovar')}</button>}
          {profile.is_admin && open.approved !== false && <button className="btn ghost" onClick={() => sponsor(open)}>{open.sponsored ? t('Remover patrocínio') : t('Marcar como Krone Sponsored')}</button>}
          {(open.host_id === profile.id || profile.is_admin) && <button className="btn ghost" onClick={() => remove(open)}>{t('Cancelar evento')}</button>}
        </Sheet>
      )}
    </div>
  )
}

function CreateEvent({ profile, onClose }: { profile: Profile; onClose: (ok: boolean) => void }) {
  const [kind, setKind] = useState<string>('TREINO')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('07:00')
  const [place, setPlace] = useState('')
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const ok = title.trim().length >= 3 && date && time && place.trim().length >= 2
  async function save() {
    const starts = new Date(`${date}T${time}:00`)
    if (starts.getTime() < Date.now()) return setErr(t('Escolha uma data no futuro.'))
    setBusy(true); setErr('')
    const { error } = await supabase.from('events').insert({ host_id: profile.id, approved: profile.is_admin, kind, title: title.trim(), starts_at: starts.toISOString(), place: place.trim(), description: desc.trim() })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast(profile.is_admin ? t('Evento criado') : t('Evento enviado para aprovação')); onClose(true)
  }
  return (
    <Sheet title={t('Novo evento')} onClose={() => onClose(false)}>
      <div className="tabs" role="radiogroup" aria-label={t('Tipo')}>
        {KINDS.map((k) => <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{t(k)}</button>)}
      </div>
      <label className="field"><span className="label">{t('Título')}</span><input className="input" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('Ex.: Corrida 10K + café')} /></label>
      <div className="row gap16">
        <label className="field grow"><span className="label">{t('Data')}</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field" style={{ width: 110 }}><span className="label">{t('Hora')}</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <label className="field"><span className="label">{t('Local')}</span><input className="input" maxLength={120} value={place} onChange={(e) => setPlace(e.target.value)} placeholder={t('Ex.: Parque Ibirapuera, portão 3')} /></label>
      <label className="field"><span className="label">{t('Detalhes (opcional)')}</span><textarea className="textarea" rows={2} maxLength={1000} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t('O que levar, ritmo, valor…')} /></label>
      {err && <p className="error" role="alert">{err}</p>}
      {!profile.is_admin && <p className="p" style={{ fontSize: 12 }}>{t('A Krone revisa cada evento antes de ele aparecer para o club.')}</p>}
      <button className="btn" disabled={!ok || busy} onClick={save}>{busy ? t('Criando') : t('Criar evento')}</button>
    </Sheet>
  )
}

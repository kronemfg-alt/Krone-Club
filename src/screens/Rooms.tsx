import { useEffect, useState } from 'react'
import { supabase, errMsg, ago, type Profile } from '../lib/supabase'
import { Avatar, Loading, Sheet, toast } from '../ui'
import { t } from '../lib/i18n'

const ROOMS = ['IA', 'DINHEIRO', 'CORPO', 'MINDSET', 'WINS'] as const
const HINT: Record<string, string> = {
  IA: 'Ferramentas e descobertas de IA que estão te fazendo ganhar tempo ou dinheiro.',
  DINHEIRO: 'Vendas, renda, investimentos e negócios.',
  CORPO: 'Treino, dieta, sono e convites para treinar junto.',
  MINDSET: 'Livros, rotina e o que está mudando sua cabeça.',
  WINS: 'Conquistas. Grandes ou pequenas. Comemore aqui.',
}
type Author = { full_name: string; avatar_url: string | null }
type Post = { id: number; body: string; created_at: string; user_id: string; profiles: Author; post_likes: { user_id: string }[]; comments: { count: number }[] }
type Comment = { id: number; body: string; created_at: string; user_id: string; profiles: Author }

export function Rooms({ profile }: { profile: Profile }) {
  const [room, setRoom] = useState<string>('IA')
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState<Post | null>(null)

  async function load(r = room) {
    const { data } = await supabase.from('posts')
      .select('id, body, created_at, user_id, profiles!posts_user_id_fkey(full_name, avatar_url), post_likes(user_id), comments(count)')
      .eq('room', r).order('created_at', { ascending: false }).limit(50)
    setPosts((data as unknown as Post[]) ?? [])
  }
  useEffect(() => { setPosts(null); void load(room) }, [room]) // eslint-disable-line react-hooks/exhaustive-deps

  async function publish() {
    if (!text.trim()) return
    setBusy(true)
    const { error } = await supabase.from('posts').insert({ user_id: profile.id, room, body: text.trim() })
    setBusy(false)
    if (error) return toast(errMsg(error))
    setText(''); void load()
  }

  async function like(p: Post) {
    const liked = p.post_likes.some((l) => l.user_id === profile.id)
    setPosts((ps) => ps?.map((x) => x.id !== p.id ? x : { ...x, post_likes: liked ? x.post_likes.filter((l) => l.user_id !== profile.id) : [...x.post_likes, { user_id: profile.id }] }) ?? null)
    const q = liked
      ? supabase.from('post_likes').delete().eq('post_id', p.id).eq('user_id', profile.id)
      : supabase.from('post_likes').insert({ post_id: p.id, user_id: profile.id })
    const { error } = await q
    if (error) void load()
  }

  async function remove(p: Post) {
    if (!confirm(t('Apagar este post?'))) return
    const { error } = await supabase.from('posts').delete().eq('id', p.id)
    if (error) return toast(errMsg(error))
    setOpen(null); void load()
  }

  return (
    <div className="pad stack gap24 fade">
      <h2 className="h2">{t('Salas')}</h2>
      <div className="tabs" role="tablist">
        {ROOMS.map((r) => <button key={r} role="tab" aria-selected={room === r} className={room === r ? 'on' : ''} onClick={() => setRoom(r)}>{t(r)}</button>)}
      </div>
      <div className="stack gap12">
        <label className="field"><span className="sr">{t('Novo post em {r}', { r: t(room) })}</span>
          <textarea className="textarea" rows={2} maxLength={2000} placeholder={t(HINT[room])} value={text} onChange={(e) => setText(e.target.value)} style={{ fontSize: 15 }} /></label>
        {text.trim() && <button className="btn sm" style={{ alignSelf: 'flex-end' }} onClick={publish} disabled={busy}>{busy ? t('Publicando') : t('Publicar')}</button>}
      </div>
      {!posts ? <Loading /> : posts.length === 0 ? <p className="p">{t('Nada por aqui ainda. Abra a conversa.')}</p> : posts.map((p) => {
        const liked = p.post_likes.some((l) => l.user_id === profile.id)
        return (
          <article key={p.id} className="stack gap12" style={{ paddingBottom: 24, borderBottom: '1px solid var(--line)' }}>
            <div className="row gap12">
              <Avatar name={p.profiles.full_name} url={p.profiles.avatar_url} size={28} />
              <span className="grow" style={{ fontSize: 13, fontWeight: 500 }}>{p.profiles.full_name}</span>
              <span className="tiny" style={{ letterSpacing: 1 }}>{ago(p.created_at)}</span>
            </div>
            <p className="body">{p.body}</p>
            <div className="row gap24">
              <button className="link" style={{ color: liked ? 'var(--silver)' : 'var(--muted)' }} onClick={() => like(p)} aria-pressed={liked}>{p.post_likes.length} {t('Forte')}{liked ? ' ✓' : ''}</button>
              <button className="link muted" onClick={() => setOpen(p)}>{p.comments[0]?.count ?? 0} {t('Respostas')}</button>
              {(p.user_id === profile.id || profile.is_admin) && <button className="link muted" style={{ marginLeft: 'auto' }} onClick={() => remove(p)}>{t('Apagar')}</button>}
            </div>
          </article>
        )
      })}
      {open && <Thread post={open} profile={profile} onClose={() => { setOpen(null); void load() }} />}
    </div>
  )
}

function Thread({ post, profile, onClose }: { post: Post; profile: Profile; onClose: () => void }) {
  const [list, setList] = useState<Comment[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() {
    const { data } = await supabase.from('comments').select('id, body, created_at, user_id, profiles(full_name, avatar_url)').eq('post_id', post.id).order('created_at')
    setList((data as unknown as Comment[]) ?? [])
  }
  useEffect(() => { void load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  async function send() {
    if (!text.trim()) return
    setBusy(true)
    const { error } = await supabase.from('comments').insert({ post_id: post.id, user_id: profile.id, body: text.trim() })
    setBusy(false)
    if (error) return toast(errMsg(error))
    setText(''); void load()
  }
  async function del(c: Comment) {
    await supabase.from('comments').delete().eq('id', c.id); void load()
  }
  return (
    <Sheet title={t('Respostas')} onClose={onClose}>
      <div className="stack gap8" style={{ paddingBottom: 16, borderBottom: '1px solid var(--line)' }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>{post.profiles.full_name}</span>
        <p className="body">{post.body}</p>
      </div>
      {!list ? <Loading /> : list.length === 0 ? <p className="p">{t('Seja o primeiro a responder.')}</p> : list.map((c) => (
        <div key={c.id} className="stack gap4">
          <div className="row gap8"><span style={{ fontSize: 12, fontWeight: 500 }}>{c.profiles.full_name}</span><span className="tiny" style={{ letterSpacing: 1 }}>{ago(c.created_at)}</span>
            {(c.user_id === profile.id || profile.is_admin) && <button className="link muted" style={{ marginLeft: 'auto', minHeight: 32, padding: 0 }} onClick={() => del(c)}>{t('Apagar')}</button>}</div>
          <p className="body" style={{ fontSize: 13 }}>{c.body}</p>
        </div>
      ))}
      <div className="row gap12" style={{ alignItems: 'flex-end' }}>
        <label className="field grow"><span className="sr">{t('Sua resposta')}</span>
          <textarea className="textarea" rows={1} maxLength={1000} placeholder={t('Responder')} value={text} onChange={(e) => setText(e.target.value)} style={{ fontSize: 15 }} /></label>
        <button className="btn sm" onClick={send} disabled={!text.trim() || busy}>{t('Enviar')}</button>
      </div>
    </Sheet>
  )
}

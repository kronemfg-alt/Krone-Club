import { useEffect, useState, type ReactNode } from 'react'
import { initials } from './lib/supabase'
import { t } from './lib/i18n'

export function Avatar({ name, url, size = 36 }: { name: string; url?: string | null; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.max(9, size / 3.6) }} aria-hidden="true">
      {url ? <img src={url} alt="" /> : initials(name)}
    </span>
  )
}

export function Check({ size = 10 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ stroke: 'var(--ink)' }} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12l5 5L20 6" />
    </svg>
  )
}

export function BackIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet fade" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <span className="label">{title}</span>
          <button className="icon-btn" style={{ marginRight: -12 }} onClick={onClose} aria-label={t('Fechar')}><CloseIcon /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

let pushToast: (m: string) => void = () => {}
export function toast(m: string) { pushToast(m) }

export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    let tm: number | undefined
    pushToast = (m) => { setMsg(m); clearTimeout(tm); tm = window.setTimeout(() => setMsg(null), 2200) }
    return () => clearTimeout(tm)
  }, [])
  return msg ? <div key={msg} className="toast" role="status" onClick={() => setMsg(null)}>{msg}</div> : null
}

// Vibraçãozinha de toque (Android; no iPhone o navegador ignora)
export function buzz(ms = 8) { try { navigator.vibrate?.(ms) } catch { /* sem suporte */ } }

export function Loading() {
  return <div className="center" style={{ alignItems: 'center', padding: 40 }}><div className="spin" aria-label={t('Carregando')} /></div>
}

export function Track({ pct }: { pct: number }) {
  return <div className="track"><div style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>
}

// Logo Krone (três picos) em traço. draw: anima o traço sendo desenhado
export function KroneMark({ size = 120, draw = false }: { size?: number; draw?: boolean }) {
  const lines = ['M15 510 L207 140 L400 510', 'M175 510 L430 10 L685 510', 'M465 510 L655 140 L850 510', 'M10 510 L855 510']
  return (
    <svg viewBox="-10 -10 885 542" width={size} height={size * 542 / 885} fill="none" stroke="currentColor" strokeWidth={size < 60 ? 32 : 14} strokeLinecap="round" strokeLinejoin="round" aria-label="Krone" role="img" className={draw ? 'mark-draw' : undefined}>
      {lines.map((d, i) => <path key={i} d={d} pathLength={1} style={draw ? { animationDelay: `${1.1 + i * 0.25}s` } : undefined} />)}
    </svg>
  )
}

// @ do Instagram que abre o perfil da pessoa
export function IgLink({ h, size = 12 }: { h: string | null | undefined; size?: number }) {
  if (!h) return null
  return <a className="ig" style={{ fontSize: size }} href={`https://instagram.com/${h}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>@{h}</a>
}

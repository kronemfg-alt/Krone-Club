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
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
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
    pushToast = (m) => { setMsg(m); clearTimeout(tm); tm = window.setTimeout(() => setMsg(null), 2800) }
    return () => clearTimeout(tm)
  }, [])
  return msg ? <div className="toast fade" role="status">{msg}</div> : null
}

export function Loading() {
  return <div className="center" style={{ alignItems: 'center', padding: 40 }}><div className="spin" aria-label={t('Carregando')} /></div>
}

export function Track({ pct }: { pct: number }) {
  return <div className="track"><div style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>
}

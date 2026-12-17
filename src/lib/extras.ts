// Conquistas de streak e detecção de instalação do app
import { t } from './i18n'

export const BADGES: { days: number; name: string }[] = [
  { days: 7, name: 'Primeira semana' },
  { days: 30, name: 'Um mês' },
  { days: 60, name: 'Inabalável' },
  { days: 90, name: 'Lock-In completo' },
]
export const badgeName = (days: number) => t(BADGES.find((b) => b.days === days)?.name ?? '')

// Maior sequência de dias seguidos (o coringa conta como dia)
export function bestStreak(days: string[]): number {
  const ds = [...new Set(days)].sort()
  let best = 0, run = 0, prev = 0
  for (const d of ds) {
    const n = Math.round(Date.parse(d + 'T12:00:00Z') / 86400000)
    run = n === prev + 1 ? run + 1 : 1
    prev = n
    best = Math.max(best, run)
  }
  return best
}
export const topBadge = (best: number) => [...BADGES].reverse().find((b) => best >= b.days) ?? null

// Instalação
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: BIP | null = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as BIP })
window.addEventListener('appinstalled', () => { deferred = null; localStorage.setItem('krone_install_seen', '1') })

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
export const canPromptInstall = () => !!deferred
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  return outcome === 'accepted'
}
export function platform(): 'ios' | 'android' | 'other' {
  const ua = navigator.userAgent
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/android/i.test(ua)) return 'android'
  return 'other'
}
// Navegador dentro do Instagram, Facebook ou TikTok: não deixa instalar
export const inAppBrowser = () => /Instagram|FBAN|FBAV|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent)

// Tema claro/escuro
export type Theme = 'dark' | 'light'
export const getTheme = (): Theme => (localStorage.getItem('krone_theme') === 'light' ? 'light' : 'dark')
export function setTheme(th: Theme) {
  localStorage.setItem('krone_theme', th)
  if (th === 'light') document.documentElement.setAttribute('data-theme', 'light')
  else document.documentElement.removeAttribute('data-theme')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', th === 'light' ? '#8a8a8a' : '#000000')
}

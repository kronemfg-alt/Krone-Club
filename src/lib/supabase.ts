import { createClient } from '@supabase/supabase-js'
import { t, locale } from './i18n'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export type Profile = {
  id: string
  member_number: number
  full_name: string
  avatar_url: string | null
  instagram?: string | null
  goals: string[]
  season_goal: string
  referral_code: string
  onboarded: boolean
  goals_set: boolean
  is_admin: boolean
  country: string
  language: string
  timezone: string
}

export type Season = { id: number; name: string; starts_on: string; ends_on: string; prize: string; is_active: boolean; perk_label?: string; perk_code?: string; perk_url?: string }

const messages: Record<string, string> = {
  not_authenticated: 'Sua sessão expirou. Entre de novo.',
  invalid_name: 'Escreva seu nome completo.',
  invalid_instagram: 'Instagram inválido. Use só letras, números, ponto e _.',
  need_three_goals: 'Defina as 3 metas.',
  no_active_season: 'Nenhuma season ativa agora.',
  photo_required: 'O check-in precisa de uma foto.',
  already_checked_in: 'Você já fez o check-in de hoje.',
  no_goals_done: 'Marque pelo menos uma meta.',
  not_needed: 'Seu streak não está em risco.',
  no_streak_to_save: 'Não há streak para salvar.',
  joker_used_this_month: 'Você já usou o coringa deste mês.',
}

export function errMsg(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e)
  for (const k of Object.keys(messages)) if (m.includes(k)) return t(messages[k])
  if (/rate limit/i.test(m)) return t('Muitas tentativas. Espere um minuto e tente de novo.')
  if (/expired|invalid/i.test(m) && /otp|token/i.test(m)) return t('Código inválido ou expirado.')
  return t('Algo deu errado. Tente de novo.')
}

export function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return 'K'
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase()
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || t('Membro')
}

export const myTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'
// "Hoje" no fuso horário do aparelho (o servidor usa o fuso salvo no perfil)
export function todayBR(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: myTimezone() }).format(new Date())
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000)
}

export function ago(iso: string): string {
  const s = (Date.now() - Date.parse(iso)) / 1000
  if (s < 60) return t('AGORA')
  if (s < 3600) return Math.floor(s / 60) + 'MIN'
  if (s < 86400) return Math.floor(s / 3600) + 'H'
  if (s < 172800) return t('ONTEM')
  return new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'short' }).toUpperCase()
}

export function memberNo(n: number): string {
  return t('Nº') + ' ' + String(n).padStart(4, '0')
}

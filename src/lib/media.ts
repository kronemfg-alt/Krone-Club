import { supabase } from './supabase'
import { t } from './i18n'

// Reduz a foto (máx. 1280px, JPEG) antes de enviar: rápido no 4G e barato no armazenamento.
export async function compress(file: File, max = 1280): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null)
  if (!bmp) return file
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.82))
}

export async function uploadImage(bucket: 'checkins' | 'avatars', userId: string, file: File): Promise<string> {
  const blob = await compress(file, bucket === 'avatars' ? 512 : 1280)
  const path = `${userId}/${Date.now()}.jpg`
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: false })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

// Lembrete diário: um evento de calendário que se repete todo dia (funciona no iPhone e no Android).
export function downloadReminder(hour = 21) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const d = new Date()
  const start = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(hour)}0000`
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Krone Club//PT', 'BEGIN:VEVENT',
    `UID:krone-checkin-${Date.now()}@krone.club`, `DTSTAMP:${start}`,
    `DTSTART;TZID=America/Sao_Paulo:${start}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${t('Check-in Krone Club')}`, `DESCRIPTION:${t('Bateu as metas de hoje? Faça seu check-in: {u}', { u: location.origin })}`,
    `URL:${location.origin}`,
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', `DESCRIPTION:${t('Check-in Krone Club')}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'krone-lembrete.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// Arte para o Stories (1080x1920) com o cartão de membro e o streak.
export async function storyImage(o: { name: string; number: string; streak: number; day: number; total: number; points: number; rank: number | null; season: string; badge?: string }): Promise<Blob> {
  await document.fonts.ready
  const W = 1080, H = 1920
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  const silver = '#C8C8C8', muted = '#8A8A8A'
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
  const text = (str: string, x: number, y: number, size: number, weight: number, color: string, spacing = 0, align: CanvasTextAlign = 'left') => {
    g.font = `${weight} ${size}px Manrope, Inter, sans-serif`
    g.fillStyle = color
    g.textAlign = align
    ;(g as unknown as { letterSpacing: string }).letterSpacing = spacing + 'px'
    g.fillText(str, x, y)
  }
  // logo (três picos)
  g.save(); g.translate(120, 150); g.scale(170 / 865, 170 / 865)
  g.strokeStyle = silver; g.lineWidth = 22; g.lineCap = 'round'; g.lineJoin = 'round'
  g.stroke(new Path2D('M15 510 L207 140 L400 510 M175 510 L430 10 L685 510 M465 510 L655 140 L850 510 M10 510 L855 510'))
  g.restore()
  text(`LOCK-IN · ${o.season.toUpperCase()}`, 120, 420, 30, 400, muted, 10)
  text(String(o.streak), 110, 760, 360, 200, silver, -12)
  text(t('DIAS DE STREAK'), 120, 850, 32, 400, muted, 10)
  g.fillStyle = '#222'; g.fillRect(120, 940, W - 240, 2)
  g.fillStyle = silver; g.fillRect(120, 940, (W - 240) * Math.min(1, o.day / o.total), 2)
  text(t('DIA {d} / {t}', { d: o.day, t: o.total }), 120, 1010, 30, 400, muted, 8)
  text(`${o.points} PTS`, W - 120, 1010, 30, 400, silver, 8, 'right')
  if (o.badge) text(t('CONQUISTA · {b}', { b: o.badge.toUpperCase() }), 120, 1090, 28, 400, silver, 8)
  // cartão
  const x = 120, y = 1180, w = W - 240, h = Math.round(w / 1.586)
  g.strokeStyle = '#3A3A3A'; g.lineWidth = 2
  g.beginPath(); g.roundRect(x, y, w, h, 36); g.stroke()
  text('KRONE', x + 60, y + 100, 36, 300, silver, 22)
  text('CLUB', x + w - 60, y + 100, 24, 400, muted, 8, 'right')
  text(o.name.toUpperCase(), x + 60, y + h - 110, 40, 400, silver, 8)
  text(t('MEMBRO {n}', { n: o.number }).toUpperCase(), x + 60, y + h - 55, 24, 400, muted, 6)
  if (o.rank) text(t('#{r} NO RANKING', { r: o.rank }), x + w - 60, y + h - 55, 24, 400, muted, 6, 'right')
  text(location.host.toUpperCase(), W / 2, H - 140, 26, 400, muted, 8, 'center')
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'))
}

export async function shareOrDownload(blob: Blob, filename: string, text: string) {
  const file = new File([blob], filename, { type: blob.type })
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return } catch { /* cancelado */ }
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

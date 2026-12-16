import { useState } from 'react'
import { Sheet, toast } from '../ui'
import { t } from '../lib/i18n'
import { canPromptInstall, inAppBrowser, platform, promptInstall } from '../lib/extras'

function ShareIcon() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: -3 }}><path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8" /></svg>
}

export function InstallSheet({ onClose }: { onClose: () => void }) {
  const [, force] = useState(0)
  const os = platform()
  const inApp = inAppBrowser()
  const steps: React.ReactNode[] = []
  if (inApp) steps.push(os === 'ios' ? t('Toque nos ··· no canto da tela e escolha “Abrir no navegador”.') : t('Toque nos ⋮ no canto da tela e escolha “Abrir no Chrome”.'))
  if (os === 'ios') {
    steps.push(<>{t('No Safari, toque em Compartilhar')} <ShareIcon /> {t('na barra de baixo.')}</>)
    steps.push(t('Role e toque em “Adicionar à Tela de Início”.'))
    steps.push(t('Toque em “Adicionar”. Pronto: o Krone fica na sua tela, como um app.'))
  } else {
    steps.push(t('No Chrome, toque nos ⋮ no canto de cima.'))
    steps.push(t('Toque em “Instalar app” ou “Adicionar à tela inicial”.'))
    steps.push(t('Confirme. Pronto: o Krone fica na sua tela, como um app.'))
  }

  async function install() {
    const ok = await promptInstall()
    if (ok) { toast(t('App instalado')); onClose() } else force((n) => n + 1)
  }

  return (
    <Sheet title={t('Coloque o Krone na sua tela')} onClose={onClose}>
      <p className="p">{t('Abra o club com um toque, em tela cheia, todo dia. Leva 10 segundos.')}</p>
      {!inApp && canPromptInstall() ? (
        <button className="btn" onClick={install}>{t('Instalar agora')}</button>
      ) : (
        <ol className="stack gap16" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {steps.map((s, i) => (
            <li key={i} className="row gap16" style={{ alignItems: 'flex-start' }}>
              <span className="label" style={{ minWidth: 22, paddingTop: 3 }}>0{i + 1}</span>
              <span className="light" style={{ fontSize: 15, lineHeight: 1.5 }}>{s}</span>
            </li>
          ))}
        </ol>
      )}
      <button className="btn ghost" onClick={onClose}>{t('Agora não')}</button>
    </Sheet>
  )
}

import { t } from '../lib/i18n'

// Edite o e-mail de contato abaixo antes de publicar.
export const CONTACT_EMAIL = 'Instagram @kronemgf'

export function Privacy() {
  const s = { margin: 0, fontSize: 13, fontWeight: 300, lineHeight: 1.7, color: 'var(--muted)' } as const
  const h = { margin: '8px 0 0', fontSize: 10, letterSpacing: 3, fontWeight: 500 } as const
  return (
    <div className="stack gap8">
      <p style={s}>{t('O Krone Club é operado pela Krone. Esta política explica quais dados coletamos e por quê, conforme a Lei Geral de Proteção de Dados (LGPD).')}</p>
      <h3 style={h}>{t('O QUE COLETAMOS')}</h3>
      <p style={s}>{t('Nome, Instagram, idade, país, e-mail, suas respostas da entrada (propósito, negócio, meta de faturamento e compromisso), suas metas, check-ins com foto, posts, comentários e eventos.')}</p>
      <h3 style={h}>{t('QUEM VÊ')}</h3>
      <p style={s}>{t('Nome, Instagram, foto de perfil, pontos, streak, fotos de check-in, posts e eventos ficam visíveis para os membros do club. As respostas da entrada e o seu e-mail só são vistos por você e pela equipe Krone.')}</p>
      <h3 style={h}>{t('PARA QUE USAMOS')}</h3>
      <p style={s}>{t('Para montar os squads, o ranking e a premiação da season, conectar membros com objetivos parecidos e melhorar o club. Não vendemos seus dados.')}</p>
      <h3 style={h}>{t('SEUS DIREITOS')}</h3>
      <p style={s}>{t('Você pode excluir sua conta e todos os seus dados a qualquer momento em Perfil › Excluir conta. Dúvidas: {e}.', { e: CONTACT_EMAIL })}</p>
    </div>
  )
}

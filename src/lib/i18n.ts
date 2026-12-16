// Traduções do Krone Club. A chave é o texto em português; cada linha traz [inglês, italiano, francês, espanhol].
export type Lang = 'pt' | 'en' | 'it' | 'fr' | 'es'
export const LANGS: { code: Lang; name: string }[] = [
  { code: 'pt', name: 'Português' },
  { code: 'en', name: 'English' },
  { code: 'it', name: 'Italiano' },
  { code: 'fr', name: 'Français' },
  { code: 'es', name: 'Español' },
]
const LOCALES: Record<Lang, string> = { pt: 'pt-BR', en: 'en-US', it: 'it-IT', fr: 'fr-FR', es: 'es-ES' }
const IDX: Record<Exclude<Lang, 'pt'>, number> = { en: 0, it: 1, fr: 2, es: 3 }

function detect(): Lang | null {
  const s = localStorage.getItem('krone_lang') as Lang | null
  return s && LOCALES[s] ? s : null
}
let current: Lang = detect() ?? 'pt'
export const hasChosenLang = () => detect() !== null
export const lang = () => current
export const locale = () => LOCALES[current]
export function setLang(l: Lang) { current = l; localStorage.setItem('krone_lang', l); document.documentElement.lang = LOCALES[l] }
document.documentElement.lang = LOCALES[current]

export function t(key: string, vars?: Record<string, string | number>): string {
  let s = current === 'pt' ? key : (D[key]?.[IDX[current]] ?? key)
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v))
  return s
}
export const plural = (n: number, one: string, many: string, vars?: Record<string, string | number>) => t(n === 1 ? one : many, { n, ...vars })

// Países mais prováveis primeiro; nomes saem no idioma escolhido.
export const COUNTRIES = ['BR', 'PT', 'US', 'IT', 'FR', 'ES', 'AR', 'MX', 'CO', 'CL', 'UY', 'PY', 'PE', 'GB', 'IE', 'DE', 'CH', 'BE', 'NL', 'CA', 'AO', 'MZ', 'AE', 'JP', 'AU']
export function countryName(code: string): string {
  try { return new Intl.DisplayNames([locale()], { type: 'region' }).of(code) ?? code } catch { return code }
}
export const DEFAULT_COUNTRY: Record<Lang, string> = { pt: 'BR', en: 'US', it: 'IT', fr: 'FR', es: 'ES' }

const EURO = ['PT', 'IT', 'FR', 'ES', 'DE', 'IE', 'BE', 'NL']
export function currency(country: string): string {
  if (country === 'BR') return 'R$'
  if (EURO.includes(country)) return '€'
  if (country === 'GB') return '£'
  if (country === 'CH') return 'CHF '
  return 'US$'
}
export function revenueOptions(country: string): string[] {
  const c = currency(country)
  return ['Começando do zero', 'Até {c}100 mil', '{c}100 mil a {c}500 mil', '{c}500 mil a {c}1 milhão', 'Acima de {c}1 milhão'].map((k) => t(k, { c }))
}

const D: Record<string, [string, string, string, string]> = {
  // Geral
  'Carregando': ['Loading', 'Caricamento', 'Chargement', 'Cargando'],
  'Voltar': ['Back', 'Indietro', 'Retour', 'Volver'],
  'Fechar': ['Close', 'Chiudi', 'Fermer', 'Cerrar'],
  'Continuar': ['Continue', 'Continua', 'Continuer', 'Continuar'],
  'Confirmar': ['Confirm', 'Conferma', 'Confirmer', 'Confirmar'],
  'Enviar': ['Send', 'Invia', 'Envoyer', 'Enviar'],
  'Enviando': ['Sending', 'Invio', 'Envoi', 'Enviando'],
  'Salvar': ['Save', 'Salva', 'Enregistrer', 'Guardar'],
  'Salvando': ['Saving', 'Salvataggio', 'Enregistrement', 'Guardando'],
  'Apagar': ['Delete', 'Elimina', 'Supprimer', 'Borrar'],
  'Você': ['You', 'Tu', 'Vous', 'Tú'],
  'você': ['you', 'te', 'vous', 'ti'],
  'Membro': ['Member', 'Membro', 'Membre', 'Miembro'],
  'Membro {n}': ['Member {n}', 'Membro {n}', 'Membre {n}', 'Miembro {n}'],
  'Nº': ['No.', 'N.', 'N°', 'N.º'],
  'Escreva aqui': ['Write here', 'Scrivi qui', 'Écrivez ici', 'Escribe aquí'],
  'Privacidade': ['Privacy', 'Privacy', 'Confidentialité', 'Privacidad'],
  'Idioma': ['Language', 'Lingua', 'Langue', 'Idioma'],
  'País': ['Country', 'Paese', 'Pays', 'País'],
  'Selecione': ['Select', 'Seleziona', 'Choisir', 'Selecciona'],
  'Início': ['Home', 'Home', 'Accueil', 'Inicio'],
  'Seu perfil': ['Your profile', 'Il tuo profilo', 'Votre profil', 'Tu perfil'],
  'Navegação': ['Navigation', 'Navigazione', 'Navigation', 'Navegación'],
  'AGORA': ['NOW', 'ORA', 'MAINTENANT', 'AHORA'],
  'ONTEM': ['YESTERDAY', 'IERI', 'HIER', 'AYER'],
  'SALAS': ['ROOMS', 'STANZE', 'SALONS', 'SALAS'],
  'EVENTOS': ['EVENTS', 'EVENTI', 'ÉVÉNEMENTS', 'EVENTOS'],

  // Erros
  'Sua sessão expirou. Entre de novo.': ['Your session expired. Sign in again.', 'La sessione è scaduta. Accedi di nuovo.', 'Votre session a expiré. Reconnectez-vous.', 'Tu sesión expiró. Entra de nuevo.'],
  'Escreva seu nome completo.': ['Write your full name.', 'Scrivi il tuo nome completo.', 'Écrivez votre nom complet.', 'Escribe tu nombre completo.'],
  'Defina as 3 metas.': ['Set all 3 goals.', 'Definisci i 3 obiettivi.', 'Définissez les 3 objectifs.', 'Define las 3 metas.'],
  'Nenhuma season ativa agora.': ['No active season right now.', 'Nessuna season attiva ora.', 'Aucune saison active pour le moment.', 'No hay ninguna season activa.'],
  'O check-in precisa de uma foto.': ['Check-in needs a photo.', 'Il check-in richiede una foto.', 'Le check-in nécessite une photo.', 'El check-in necesita una foto.'],
  'Você já fez o check-in de hoje.': ['You already checked in today.', 'Hai già fatto il check-in oggi.', 'Vous avez déjà fait votre check-in aujourd’hui.', 'Ya hiciste el check-in de hoy.'],
  'Marque pelo menos uma meta.': ['Mark at least one goal.', 'Segna almeno un obiettivo.', 'Cochez au moins un objectif.', 'Marca al menos una meta.'],
  'Seu streak não está em risco.': ['Your streak is not at risk.', 'Il tuo streak non è a rischio.', 'Votre série n’est pas en danger.', 'Tu racha no está en riesgo.'],
  'Não há streak para salvar.': ['There is no streak to save.', 'Non c’è uno streak da salvare.', 'Aucune série à sauver.', 'No hay racha que salvar.'],
  'Você já usou o coringa deste mês.': ['You already used this month’s joker.', 'Hai già usato il jolly di questo mese.', 'Vous avez déjà utilisé le joker de ce mois.', 'Ya usaste el comodín de este mes.'],
  'Muitas tentativas. Espere um minuto e tente de novo.': ['Too many attempts. Wait a minute and try again.', 'Troppi tentativi. Aspetta un minuto e riprova.', 'Trop de tentatives. Attendez une minute et réessayez.', 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.'],
  'Código inválido ou expirado.': ['Invalid or expired code.', 'Codice non valido o scaduto.', 'Code invalide ou expiré.', 'Código inválido o vencido.'],
  'Algo deu errado. Tente de novo.': ['Something went wrong. Try again.', 'Qualcosa è andato storto. Riprova.', 'Une erreur est survenue. Réessayez.', 'Algo salió mal. Inténtalo de nuevo.'],

  // Entrada
  'Solicitar acesso': ['Request access', 'Richiedi accesso', 'Demander l’accès', 'Solicitar acceso'],
  'Enviar solicitação': ['Send request', 'Invia richiesta', 'Envoyer la demande', 'Enviar solicitud'],
  'Receber código': ['Get code', 'Ricevi codice', 'Recevoir le code', 'Recibir código'],
  'Verificando': ['Verifying', 'Verifica', 'Vérification', 'Verificando'],
  'Entrar no club': ['Enter the club', 'Entra nel club', 'Entrer dans le club', 'Entrar al club'],
  'Já sou membro': ['I’m already a member', 'Sono già membro', 'Je suis déjà membre', 'Ya soy miembro'],
  'Não é para todo mundo.': ['Not for everyone.', 'Non è per tutti.', 'Pas pour tout le monde.', 'No es para todos.'],
  'Uma comunidade de jovens que constroem. Responda cinco perguntas. Cada perfil é analisado antes da entrada.': ['A community of young people who build. Answer five questions. Every profile is reviewed before entry.', 'Una community di giovani che costruiscono. Rispondi a cinque domande. Ogni profilo viene analizzato prima dell’ingresso.', 'Une communauté de jeunes qui construisent. Répondez à cinq questions. Chaque profil est analysé avant l’entrée.', 'Una comunidad de jóvenes que construyen. Responde cinco preguntas. Cada perfil se analiza antes de entrar.'],
  'Quem é você?': ['Who are you?', 'Chi sei?', 'Qui êtes-vous ?', '¿Quién eres?'],
  'Nome completo': ['Full name', 'Nome completo', 'Nom complet', 'Nombre completo'],
  'Seu nome': ['Your name', 'Il tuo nome', 'Votre nom', 'Tu nombre'],
  'Idade': ['Age', 'Età', 'Âge', 'Edad'],
  'Qual é o seu propósito?': ['What is your purpose?', 'Qual è il tuo scopo?', 'Quel est votre but ?', '¿Cuál es tu propósito?'],
  'O que te tira da cama todo dia. Sem frase pronta.': ['What gets you out of bed every day. No clichés.', 'Cosa ti fa alzare dal letto ogni giorno. Niente frasi fatte.', 'Ce qui vous sort du lit chaque jour. Pas de phrase toute faite.', 'Lo que te saca de la cama cada día. Sin frases hechas.'],
  'Conte sobre o seu negócio.': ['Tell us about your business.', 'Raccontaci il tuo business.', 'Parlez-nous de votre business.', 'Cuéntanos sobre tu negocio.'],
  'Seu ramo, o que você faz e em que fase está. Começando do zero também conta.': ['Your field, what you do and what stage you’re at. Starting from zero counts too.', 'Il tuo settore, cosa fai e in che fase sei. Anche partire da zero conta.', 'Votre secteur, ce que vous faites et où vous en êtes. Partir de zéro compte aussi.', 'Tu sector, lo que haces y en qué etapa estás. Empezar de cero también cuenta.'],
  'Qual é a sua meta de faturamento para {y}?': ['What is your revenue goal for {y}?', 'Qual è il tuo obiettivo di fatturato per il {y}?', 'Quel est votre objectif de chiffre d’affaires pour {y} ?', '¿Cuál es tu meta de facturación para {y}?'],
  'Começando do zero': ['Starting from zero', 'Parto da zero', 'Je pars de zéro', 'Empezando de cero'],
  'Até {c}100 mil': ['Up to {c}100k', 'Fino a {c}100 mila', 'Jusqu’à {c}100 k', 'Hasta {c}100 mil'],
  '{c}100 mil a {c}500 mil': ['{c}100k to {c}500k', 'Da {c}100 mila a {c}500 mila', 'De {c}100 k à {c}500 k', 'De {c}100 mil a {c}500 mil'],
  '{c}500 mil a {c}1 milhão': ['{c}500k to {c}1M', 'Da {c}500 mila a {c}1 milione', 'De {c}500 k à {c}1 M', 'De {c}500 mil a {c}1 millón'],
  'Acima de {c}1 milhão': ['Over {c}1M', 'Oltre {c}1 milione', 'Plus de {c}1 M', 'Más de {c}1 millón'],
  'Do que você abre mão nos próximos 90 dias?': ['What will you give up for the next 90 days?', 'A cosa rinunci nei prossimi 90 giorni?', 'À quoi renoncez-vous pendant les 90 prochains jours ?', '¿A qué renuncias en los próximos 90 días?'],
  'Todo objetivo grande cobra um preço. Qual é o seu?': ['Every big goal has a price. What’s yours?', 'Ogni grande obiettivo ha un prezzo. Qual è il tuo?', 'Chaque grand objectif a un prix. Quel est le vôtre ?', 'Toda gran meta tiene un precio. ¿Cuál es el tuyo?'],
  'Bem-vindo de volta.': ['Welcome back.', 'Bentornato.', 'Bon retour.', 'Bienvenido de nuevo.'],
  'Para onde enviamos a resposta?': ['Where should we send the answer?', 'Dove ti mandiamo la risposta?', 'Où envoyons-nous la réponse ?', '¿A dónde enviamos la respuesta?'],
  'Digite seu e-mail. Enviaremos um código de acesso.': ['Enter your email. We’ll send you an access code.', 'Inserisci la tua email. Ti invieremo un codice di accesso.', 'Saisissez votre e-mail. Nous vous enverrons un code d’accès.', 'Escribe tu email. Te enviaremos un código de acceso.'],
  'Enviaremos um código para confirmar que é você.': ['We’ll send a code to confirm it’s you.', 'Ti invieremo un codice per confermare che sei tu.', 'Nous enverrons un code pour confirmer que c’est vous.', 'Enviaremos un código para confirmar que eres tú.'],
  'E-mail': ['Email', 'Email', 'E-mail', 'Email'],
  'voce@email.com': ['you@email.com', 'tu@email.com', 'vous@email.com', 'tu@email.com'],
  'Concordo com a': ['I agree to the', 'Accetto la', 'J’accepte la', 'Acepto la'],
  'política de privacidade': ['privacy policy', 'privacy policy', 'politique de confidentialité', 'política de privacidad'],
  'e com o uso das minhas respostas para análise do perfil.': ['and to the use of my answers to review my profile.', 'e l’uso delle mie risposte per l’analisi del profilo.', 'et l’utilisation de mes réponses pour analyser mon profil.', 'y el uso de mis respuestas para analizar mi perfil.'],
  'Digite o código.': ['Enter the code.', 'Inserisci il codice.', 'Saisissez le code.', 'Escribe el código.'],
  'Enviamos 6 dígitos para {e}. Confira também o spam.': ['We sent 6 digits to {e}. Check your spam too.', 'Abbiamo inviato 6 cifre a {e}. Controlla anche lo spam.', 'Nous avons envoyé 6 chiffres à {e}. Vérifiez aussi les spams.', 'Enviamos 6 dígitos a {e}. Revisa también el spam.'],
  'Código': ['Code', 'Codice', 'Code', 'Código'],
  'Reenviar código': ['Resend code', 'Invia di nuovo', 'Renvoyer le code', 'Reenviar código'],
  'Análise de perfil': ['Profile review', 'Analisi del profilo', 'Analyse du profil', 'Análisis de perfil'],
  'Recebemos sua solicitação.': ['We received your request.', 'Abbiamo ricevuto la tua richiesta.', 'Nous avons reçu votre demande.', 'Recibimos tu solicitud.'],
  'Analisando se o seu perfil combina com o Krone Club.': ['Checking whether your profile fits Krone Club.', 'Stiamo valutando se il tuo profilo è in linea con il Krone Club.', 'Nous vérifions si votre profil correspond au Krone Club.', 'Analizando si tu perfil encaja con Krone Club.'],
  'Verificando vagas na Season 01.': ['Checking spots in Season 01.', 'Verifica dei posti nella Season 01.', 'Vérification des places de la Season 01.', 'Verificando plazas en la Season 01.'],
  'Finalizando sua análise.': ['Finishing your review.', 'Stiamo completando l’analisi.', 'Finalisation de votre analyse.', 'Finalizando tu análisis.'],
  'Tentar de novo': ['Try again', 'Riprova', 'Réessayer', 'Intentar de nuevo'],
  'Acesso concedido': ['Access granted', 'Accesso concesso', 'Accès accordé', 'Acceso concedido'],
  'Você está dentro, {n}.': ['You’re in, {n}.', 'Sei dentro, {n}.', 'Vous êtes dedans, {n}.', 'Estás dentro, {n}.'],
  'Seu perfil combina com o que estamos construindo. A partir de agora, o seu progresso é público.': ['Your profile fits what we’re building. From now on, your progress is public.', 'Il tuo profilo è in linea con ciò che stiamo costruendo. Da ora in poi, i tuoi progressi sono pubblici.', 'Votre profil correspond à ce que nous construisons. Désormais, votre progression est publique.', 'Tu perfil encaja con lo que estamos construyendo. Desde ahora, tu progreso es público.'],

  // Metas
  '3 metas diárias inegociáveis': ['3 non-negotiable daily goals', '3 obiettivi quotidiani non negoziabili', '3 objectifs quotidiens non négociables', '3 metas diarias innegociables'],
  'Meta {n}': ['Goal {n}', 'Obiettivo {n}', 'Objectif {n}', 'Meta {n}'],
  'Meta da season (90 dias)': ['Season goal (90 days)', 'Obiettivo della season (90 giorni)', 'Objectif de la saison (90 jours)', 'Meta de la season (90 días)'],
  'Ex.: Treinar': ['E.g. Train', 'Es.: Allenarmi', 'Ex. : M’entraîner', 'Ej.: Entrenar'],
  'Ex.: 2h de deep work': ['E.g. 2h of deep work', 'Es.: 2h di deep work', 'Ex. : 2 h de deep work', 'Ej.: 2h de deep work'],
  'Ex.: Zero álcool': ['E.g. Zero alcohol', 'Es.: Zero alcol', 'Ex. : Zéro alcool', 'Ej.: Cero alcohol'],
  'Ex.: Faturar {c}10 mil/mês': ['E.g. Make {c}10k/month', 'Es.: Fatturare {c}10 mila/mese', 'Ex. : Facturer {c}10 k/mois', 'Ej.: Facturar {c}10 mil/mes'],
  'Começar o Lock-In': ['Start the Lock-In', 'Inizia il Lock-In', 'Commencer le Lock-In', 'Empezar el Lock-In'],
  'Defina o que você vai cumprir todo dia.': ['Define what you’ll deliver every day.', 'Definisci cosa porterai a termine ogni giorno.', 'Définissez ce que vous accomplirez chaque jour.', 'Define lo que vas a cumplir cada día.'],
  'Três metas diárias. Cada check-in pede uma foto como prova. Seu squad vê tudo.': ['Three daily goals. Every check-in needs a photo as proof. Your squad sees everything.', 'Tre obiettivi quotidiani. Ogni check-in richiede una foto come prova. Il tuo squad vede tutto.', 'Trois objectifs quotidiens. Chaque check-in demande une photo comme preuve. Votre squad voit tout.', 'Tres metas diarias. Cada check-in pide una foto como prueba. Tu squad lo ve todo.'],
  'Metas': ['Goals', 'Obiettivi', 'Objectifs', 'Metas'],
  'Metas salvas': ['Goals saved', 'Obiettivi salvati', 'Objectifs enregistrés', 'Metas guardadas'],

  // Lock-In
  'Nenhuma season ativa no momento. Fique de olho: a próxima vem aí.': ['No active season right now. Stay tuned: the next one is coming.', 'Nessuna season attiva al momento. Resta sintonizzato: la prossima arriva.', 'Aucune saison active pour le moment. Restez à l’affût : la prochaine arrive.', 'No hay season activa por ahora. Atento: la próxima viene pronto.'],
  'Começa em {d}.': ['Starts on {d}.', 'Inizia il {d}.', 'Commence le {d}.', 'Empieza el {d}.'],
  '/ {n} dias': ['/ {n} days', '/ {n} giorni', '/ {n} jours', '/ {n} días'],
  'Streak': ['Streak', 'Streak', 'Série', 'Racha'],
  'Ranking': ['Ranking', 'Classifica', 'Classement', 'Ranking'],
  'Pontos': ['Points', 'Punti', 'Points', 'Puntos'],
  'Streak em risco': ['Streak at risk', 'Streak a rischio', 'Série en danger', 'Racha en riesgo'],
  'Você não fez check-in ontem.': ['You didn’t check in yesterday.', 'Ieri non hai fatto il check-in.', 'Vous n’avez pas fait de check-in hier.', 'Ayer no hiciste check-in.'],
  'O coringa deste mês já foi usado.': ['This month’s joker has been used.', 'Il jolly di questo mese è già stato usato.', 'Le joker de ce mois a déjà été utilisé.', 'El comodín de este mes ya se usó.'],
  'Use o coringa do mês para não perder a sequência.': ['Use this month’s joker to keep your streak.', 'Usa il jolly del mese per non perdere lo streak.', 'Utilisez le joker du mois pour garder votre série.', 'Usa el comodín del mes para no perder la racha.'],
  'Usar coringa': ['Use joker', 'Usa il jolly', 'Utiliser le joker', 'Usar comodín'],
  'Coringa': ['Joker', 'Jolly', 'Joker', 'Comodín'],
  'Coringa usado. Streak salvo.': ['Joker used. Streak saved.', 'Jolly usato. Streak salvato.', 'Joker utilisé. Série sauvée.', 'Comodín usado. Racha salvada.'],
  'Metas de hoje': ['Today’s goals', 'Obiettivi di oggi', 'Objectifs du jour', 'Metas de hoy'],
  'Editar metas': ['Edit goals', 'Modifica obiettivi', 'Modifier les objectifs', 'Editar metas'],
  'Check-in feito': ['Checked in', 'Check-in fatto', 'Check-in fait', 'Check-in hecho'],
  'Check-in feito · +{n} pts': ['Checked in · +{n} pts', 'Check-in fatto · +{n} pt', 'Check-in fait · +{n} pts', 'Check-in hecho · +{n} pts'],
  '+{n} pts hoje. Volte amanhã.': ['+{n} pts today. Come back tomorrow.', '+{n} pt oggi. Torna domani.', '+{n} pts aujourd’hui. Revenez demain.', '+{n} pts hoy. Vuelve mañana.'],
  'Sua foto do check-in de hoje': ['Your check-in photo today', 'La tua foto del check-in di oggi', 'Votre photo de check-in du jour', 'Tu foto del check-in de hoy'],
  'Foto do check-in': ['Check-in photo', 'Foto del check-in', 'Photo du check-in', 'Foto del check-in'],
  'Fazer check-in': ['Check in', 'Fai il check-in', 'Faire le check-in', 'Hacer check-in'],
  'Marque as metas que você bateu hoje.': ['Mark the goals you hit today.', 'Segna gli obiettivi che hai raggiunto oggi.', 'Cochez les objectifs atteints aujourd’hui.', 'Marca las metas que cumpliste hoy.'],
  'Envie uma foto como prova · {n} pts': ['Send a photo as proof · {n} pts', 'Invia una foto come prova · {n} pt', 'Envoyez une photo comme preuve · {n} pts', 'Envía una foto como prueba · {n} pts'],
  'Season encerrada': ['Season over', 'Season conclusa', 'Saison terminée', 'Season terminada'],
  'Confira o ranking final. A próxima season vem aí.': ['Check the final ranking. The next season is coming.', 'Guarda la classifica finale. La prossima season arriva.', 'Consultez le classement final. La prochaine saison arrive.', 'Mira el ranking final. La próxima season viene pronto.'],
  'Meta da season': ['Season goal', 'Obiettivo della season', 'Objectif de la saison', 'Meta de la season'],
  'Seus últimos dias': ['Your last days', 'I tuoi ultimi giorni', 'Vos derniers jours', 'Tus últimos días'],
  'Histórico de check-ins': ['Check-in history', 'Storico dei check-in', 'Historique des check-ins', 'Historial de check-ins'],
  'Ativar lembrete diário (21h)': ['Turn on daily reminder (9 pm)', 'Attiva promemoria giornaliero (21:00)', 'Activer le rappel quotidien (21 h)', 'Activar recordatorio diario (21 h)'],
  'Lembrete diário (21h)': ['Daily reminder (9 pm)', 'Promemoria giornaliero (21:00)', 'Rappel quotidien (21 h)', 'Recordatorio diario (21 h)'],
  'Abra o arquivo para criar o lembrete': ['Open the file to create the reminder', 'Apri il file per creare il promemoria', 'Ouvrez le fichier pour créer le rappel', 'Abre el archivo para crear el recordatorio'],
  'Confirmar check-in': ['Confirm check-in', 'Conferma check-in', 'Confirmer le check-in', 'Confirmar check-in'],
  'Prévia da foto': ['Photo preview', 'Anteprima foto', 'Aperçu de la photo', 'Vista previa'],
  '{n} de 3 metas · a foto fica visível para o club.': ['{n} of 3 goals · the photo is visible to the club.', '{n} di 3 obiettivi · la foto è visibile al club.', '{n} sur 3 objectifs · la photo est visible par le club.', '{n} de 3 metas · la foto es visible para el club.'],
  'Trocar foto': ['Change photo', 'Cambia foto', 'Changer la photo', 'Cambiar foto'],
  'Check-in Krone Club': ['Krone Club check-in', 'Check-in Krone Club', 'Check-in Krone Club', 'Check-in Krone Club'],
  'Bateu as metas de hoje? Faça seu check-in: {u}': ['Did you hit today’s goals? Check in: {u}', 'Hai raggiunto gli obiettivi di oggi? Fai il check-in: {u}', 'Objectifs du jour atteints ? Faites votre check-in : {u}', '¿Cumpliste las metas de hoy? Haz tu check-in: {u}'],

  // Ranking e squad
  'Prêmio': ['Prize', 'Premio', 'Prix', 'Premio'],
  'Em breve': ['Coming soon', 'In arrivo', 'Bientôt', 'Próximamente'],
  'Top 10: peça exclusiva. Completou a season: acesso ao drop Lock-In.': ['Top 10: exclusive piece. Finish the season: access to the Lock-In drop.', 'Top 10: capo esclusivo. Completi la season: accesso al drop Lock-In.', 'Top 10 : pièce exclusive. Saison terminée : accès au drop Lock-In.', 'Top 10: prenda exclusiva. Completas la season: acceso al drop Lock-In.'],
  'Ninguém pontuou ainda. Seja o primeiro.': ['No one has scored yet. Be the first.', 'Nessuno ha ancora fatto punti. Sii il primo.', 'Personne n’a encore marqué. Soyez le premier.', 'Nadie ha puntuado todavía. Sé el primero.'],
  '{n} dia de streak': ['{n} day streak', '{n} giorno di streak', '{n} jour de série', '{n} día de racha'],
  '{n} dias de streak': ['{n} day streak', '{n} giorni di streak', '{n} jours de série', '{n} días de racha'],
  '{n} dia': ['{n} day', '{n} giorno', '{n} jour', '{n} día'],
  '{n} dias': ['{n} days', '{n} giorni', '{n} jours', '{n} días'],
  'Seu squad são as pessoas que entraram junto com você. Cobrem, apoiem e não deixem ninguém para trás.': ['Your squad is the people who joined with you. Push each other, support each other, leave no one behind.', 'Il tuo squad sono le persone entrate insieme a te. Spronatevi, sostenetevi e non lasciate indietro nessuno.', 'Votre squad, ce sont les personnes entrées avec vous. Poussez-vous, soutenez-vous, ne laissez personne derrière.', 'Tu squad son las personas que entraron contigo. Exígete, apóyalos y no dejes a nadie atrás.'],
  'Últimos 7 dias': ['Last 7 days', 'Ultimi 7 giorni', '7 derniers jours', 'Últimos 7 días'],
  '{a} de {b} fizeram check-in hoje': ['{a} of {b} checked in today', '{a} su {b} hanno fatto check-in oggi', '{a} sur {b} ont fait leur check-in aujourd’hui', '{a} de {b} hicieron check-in hoy'],
  'Seu squad está se formando. Os próximos membros entram aqui com você.': ['Your squad is forming. The next members join here with you.', 'Il tuo squad si sta formando. I prossimi membri entreranno qui con te.', 'Votre squad se forme. Les prochains membres vous rejoindront ici.', 'Tu squad se está formando. Los próximos miembros entran aquí contigo.'],
  'Ver check-in de {n}': ['See {n}’s check-in', 'Vedi il check-in di {n}', 'Voir le check-in de {n}', 'Ver check-in de {n}'],
  '{g}/3 metas hoje · {s}': ['{g}/3 goals today · {s}', '{g}/3 obiettivi oggi · {s}', '{g}/3 objectifs aujourd’hui · {s}', '{g}/3 metas hoy · {s}'],
  'Sem check-in hoje · {s}': ['No check-in today · {s}', 'Nessun check-in oggi · {s}', 'Pas de check-in aujourd’hui · {s}', 'Sin check-in hoy · {s}'],
  'Pendente': ['Pending', 'In attesa', 'En attente', 'Pendiente'],
  '{n} · hoje': ['{n} · today', '{n} · oggi', '{n} · aujourd’hui', '{n} · hoy'],
  'Check-in de {n}': ['{n}’s check-in', 'Check-in di {n}', 'Check-in de {n}', 'Check-in de {n}'],
  'Lobos': ['Wolves', 'Lupi', 'Loups', 'Lobos'], 'Falcões': ['Falcons', 'Falchi', 'Faucons', 'Halcones'], 'Titãs': ['Titans', 'Titani', 'Titans', 'Titanes'],
  'Corvos': ['Ravens', 'Corvi', 'Corbeaux', 'Cuervos'], 'Leões': ['Lions', 'Leoni', 'Lions', 'Leones'], 'Panteras': ['Panthers', 'Pantere', 'Panthères', 'Panteras'],
  'Tubarões': ['Sharks', 'Squali', 'Requins', 'Tiburones'], 'Águias': ['Eagles', 'Aquile', 'Aigles', 'Águilas'], 'Ursos': ['Bears', 'Orsi', 'Ours', 'Osos'], 'Raposas': ['Foxes', 'Volpi', 'Renards', 'Zorros'],

  // Salas
  'Salas': ['Rooms', 'Stanze', 'Salons', 'Salas'],
  'IA': ['AI', 'IA', 'IA', 'IA'],
  'DINHEIRO': ['MONEY', 'SOLDI', 'ARGENT', 'DINERO'],
  'CORPO': ['BODY', 'CORPO', 'CORPS', 'CUERPO'],
  'MINDSET': ['MINDSET', 'MINDSET', 'MINDSET', 'MINDSET'],
  'WINS': ['WINS', 'WINS', 'WINS', 'WINS'],
  'Ferramentas e descobertas de IA que estão te fazendo ganhar tempo ou dinheiro.': ['AI tools and discoveries saving you time or making you money.', 'Strumenti e scoperte di IA che ti fanno risparmiare tempo o guadagnare.', 'Outils et découvertes d’IA qui vous font gagner du temps ou de l’argent.', 'Herramientas y descubrimientos de IA que te ahorran tiempo o te hacen ganar dinero.'],
  'Vendas, renda, investimentos e negócios.': ['Sales, income, investing and business.', 'Vendite, entrate, investimenti e business.', 'Ventes, revenus, investissements et business.', 'Ventas, ingresos, inversiones y negocios.'],
  'Treino, dieta, sono e convites para treinar junto.': ['Training, diet, sleep and invites to train together.', 'Allenamento, dieta, sonno e inviti ad allenarsi insieme.', 'Entraînement, alimentation, sommeil et invitations à s’entraîner ensemble.', 'Entreno, dieta, sueño e invitaciones para entrenar juntos.'],
  'Livros, rotina e o que está mudando sua cabeça.': ['Books, routines and what’s changing your mind.', 'Libri, routine e ciò che ti sta cambiando la testa.', 'Livres, routines et ce qui change votre façon de penser.', 'Libros, rutina y lo que te está cambiando la cabeza.'],
  'Conquistas. Grandes ou pequenas. Comemore aqui.': ['Wins. Big or small. Celebrate here.', 'Conquiste. Grandi o piccole. Festeggia qui.', 'Victoires. Grandes ou petites. Célébrez ici.', 'Logros. Grandes o pequeños. Celébralos aquí.'],
  'Novo post em {r}': ['New post in {r}', 'Nuovo post in {r}', 'Nouveau post dans {r}', 'Nuevo post en {r}'],
  'Publicar': ['Post', 'Pubblica', 'Publier', 'Publicar'],
  'Publicando': ['Posting', 'Pubblicazione', 'Publication', 'Publicando'],
  'Nada por aqui ainda. Abra a conversa.': ['Nothing here yet. Start the conversation.', 'Ancora niente qui. Apri la conversazione.', 'Rien ici pour l’instant. Lancez la conversation.', 'Nada por aquí todavía. Abre la conversación.'],
  'Forte': ['Strong', 'Forte', 'Fort', 'Fuerte'],
  'Respostas': ['Replies', 'Risposte', 'Réponses', 'Respuestas'],
  'Apagar este post?': ['Delete this post?', 'Eliminare questo post?', 'Supprimer ce post ?', '¿Borrar este post?'],
  'Seja o primeiro a responder.': ['Be the first to reply.', 'Sii il primo a rispondere.', 'Soyez le premier à répondre.', 'Sé el primero en responder.'],
  'Responder': ['Reply', 'Rispondi', 'Répondre', 'Responder'],
  'Sua resposta': ['Your reply', 'La tua risposta', 'Votre réponse', 'Tu respuesta'],

  // Eventos
  'Eventos': ['Events', 'Eventi', 'Événements', 'Eventos'],
  '+ Criar': ['+ Create', '+ Crea', '+ Créer', '+ Crear'],
  'TREINO': ['TRAINING', 'ALLENAMENTO', 'ENTRAÎNEMENT', 'ENTRENO'],
  'JANTAR': ['DINNER', 'CENA', 'DÎNER', 'CENA'],
  'ENCONTRO': ['MEETUP', 'INCONTRO', 'RENCONTRE', 'ENCUENTRO'],
  'VIAGEM': ['TRIP', 'VIAGGIO', 'VOYAGE', 'VIAJE'],
  'Treinos, jantares, encontros e viagens criados pelos membros. Com {n} confirmados, vira Krone Sponsored: a marca entra com kit e apoio.': ['Training sessions, dinners, meetups and trips created by members. With {n} confirmed, it becomes Krone Sponsored: the brand steps in with a kit and support.', 'Allenamenti, cene, incontri e viaggi creati dai membri. Con {n} confermati diventa Krone Sponsored: il brand entra con kit e supporto.', 'Entraînements, dîners, rencontres et voyages créés par les membres. À {n} confirmés, il devient Krone Sponsored : la marque apporte un kit et du soutien.', 'Entrenos, cenas, encuentros y viajes creados por los miembros. Con {n} confirmados, pasa a ser Krone Sponsored: la marca entra con kit y apoyo.'],
  'Nenhum evento marcado. Crie o primeiro.': ['No events yet. Create the first one.', 'Nessun evento in programma. Crea il primo.', 'Aucun événement prévu. Créez le premier.', 'No hay eventos. Crea el primero.'],
  'por {n}': ['by {n}', 'di {n}', 'par {n}', 'por {n}'],
  '{n} confirmados': ['{n} going', '{n} confermati', '{n} confirmés', '{n} confirmados'],
  'Confirmados ({n})': ['Going ({n})', 'Confermati ({n})', 'Confirmés ({n})', 'Confirmados ({n})'],
  'Confirmado': ['Going', 'Confermato', 'Confirmé', 'Confirmado'],
  'Eu vou': ['I’m going', 'Ci sono', 'J’y vais', 'Voy'],
  'Presença confirmada': ['You’re going', 'Presenza confermata', 'Présence confirmée', 'Asistencia confirmada'],
  'Ninguém ainda.': ['No one yet.', 'Ancora nessuno.', 'Personne pour l’instant.', 'Nadie todavía.'],
  'Ver no mapa': ['View on map', 'Vedi sulla mappa', 'Voir sur la carte', 'Ver en el mapa'],
  'Remover patrocínio': ['Remove sponsorship', 'Rimuovi sponsorizzazione', 'Retirer le sponsoring', 'Quitar patrocinio'],
  'Marcar como Krone Sponsored': ['Mark as Krone Sponsored', 'Segna come Krone Sponsored', 'Marquer comme Krone Sponsored', 'Marcar como Krone Sponsored'],
  'Cancelar evento': ['Cancel event', 'Annulla evento', 'Annuler l’événement', 'Cancelar evento'],
  'Cancelar este evento?': ['Cancel this event?', 'Annullare questo evento?', 'Annuler cet événement ?', '¿Cancelar este evento?'],
  'Novo evento': ['New event', 'Nuovo evento', 'Nouvel événement', 'Nuevo evento'],
  'Tipo': ['Type', 'Tipo', 'Type', 'Tipo'],
  'Título': ['Title', 'Titolo', 'Titre', 'Título'],
  'Ex.: Corrida 10K + café': ['E.g. 10K run + coffee', 'Es.: Corsa 10K + caffè', 'Ex. : Course 10 km + café', 'Ej.: Carrera 10K + café'],
  'Data': ['Date', 'Data', 'Date', 'Fecha'],
  'Hora': ['Time', 'Ora', 'Heure', 'Hora'],
  'Local': ['Place', 'Luogo', 'Lieu', 'Lugar'],
  'Ex.: Parque Ibirapuera, portão 3': ['E.g. Central Park, south gate', 'Es.: Parco Sempione, ingresso nord', 'Ex. : Jardin du Luxembourg, entrée nord', 'Ej.: Parque del Retiro, puerta norte'],
  'Detalhes (opcional)': ['Details (optional)', 'Dettagli (facoltativo)', 'Détails (facultatif)', 'Detalles (opcional)'],
  'O que levar, ritmo, valor…': ['What to bring, pace, cost…', 'Cosa portare, ritmo, costo…', 'Quoi apporter, rythme, prix…', 'Qué llevar, ritmo, precio…'],
  'Escolha uma data no futuro.': ['Choose a future date.', 'Scegli una data futura.', 'Choisissez une date future.', 'Elige una fecha futura.'],
  'Criar evento': ['Create event', 'Crea evento', 'Créer l’événement', 'Crear evento'],
  'Criando': ['Creating', 'Creazione', 'Création', 'Creando'],
  'Evento criado': ['Event created', 'Evento creato', 'Événement créé', 'Evento creado'],

  // Perfil
  'Trocar foto de perfil': ['Change profile photo', 'Cambia foto profilo', 'Changer la photo de profil', 'Cambiar foto de perfil'],
  'Foto de perfil': ['Profile photo', 'Foto profilo', 'Photo de profil', 'Foto de perfil'],
  'Foto atualizada': ['Photo updated', 'Foto aggiornata', 'Photo mise à jour', 'Foto actualizada'],
  'Compartilhar no Stories': ['Share to Stories', 'Condividi nelle Storie', 'Partager en Story', 'Compartir en Stories'],
  'Indique e ganhe': ['Invite and earn', 'Invita e guadagna', 'Parrainez et gagnez', 'Invita y gana'],
  'Cada pessoa que entrar pelo seu link vale +50 pontos para você na season.': ['Each person who joins through your link is worth +50 points to you this season.', 'Ogni persona che entra con il tuo link vale +50 punti per te nella season.', 'Chaque personne qui entre par votre lien vous rapporte +50 points dans la saison.', 'Cada persona que entre con tu link vale +50 puntos para ti en la season.'],
  'Copiar': ['Copy', 'Copia', 'Copier', 'Copiar'],
  'Link copiado': ['Link copied', 'Link copiato', 'Lien copié', 'Link copiado'],
  'Copie seu link:': ['Copy your link:', 'Copia il tuo link:', 'Copiez votre lien :', 'Copia tu link:'],
  'Suas metas': ['Your goals', 'I tuoi obiettivi', 'Vos objectifs', 'Tus metas'],
  'Season: {g}': ['Season: {g}', 'Season: {g}', 'Saison : {g}', 'Season: {g}'],
  'Nome': ['Name', 'Nome', 'Nom', 'Nombre'],
  'Nome atualizado': ['Name updated', 'Nome aggiornato', 'Nom mis à jour', 'Nombre actualizado'],
  'Painel admin': ['Admin panel', 'Pannello admin', 'Panneau admin', 'Panel admin'],
  'Sair': ['Sign out', 'Esci', 'Se déconnecter', 'Salir'],
  'Excluir conta': ['Delete account', 'Elimina account', 'Supprimer le compte', 'Eliminar cuenta'],
  'Excluir sua conta apaga seu perfil, check-ins, posts e eventos para sempre. Continuar?': ['Deleting your account erases your profile, check-ins, posts and events forever. Continue?', 'Eliminare l’account cancella per sempre profilo, check-in, post ed eventi. Continuare?', 'Supprimer votre compte efface définitivement votre profil, check-ins, posts et événements. Continuer ?', 'Eliminar tu cuenta borra para siempre tu perfil, check-ins, posts y eventos. ¿Continuar?'],
  'Dia {d} do Lock-In. {l}': ['Day {d} of the Lock-In. {l}', 'Giorno {d} del Lock-In. {l}', 'Jour {d} du Lock-In. {l}', 'Día {d} del Lock-In. {l}'],
  'DIAS DE STREAK': ['DAY STREAK', 'GIORNI DI STREAK', 'JOURS DE SÉRIE', 'DÍAS DE RACHA'],
  'DIA {d} / {t}': ['DAY {d} / {t}', 'GIORNO {d} / {t}', 'JOUR {d} / {t}', 'DÍA {d} / {t}'],
  'MEMBRO {n}': ['MEMBER {n}', 'MEMBRO {n}', 'MEMBRE {n}', 'MIEMBRO {n}'],
  '#{r} NO RANKING': ['#{r} IN THE RANKING', '#{r} IN CLASSIFICA', '#{r} AU CLASSEMENT', '#{r} EN EL RANKING'],

  // Privacidade
  'O Krone Club é operado pela Krone. Esta política explica quais dados coletamos e por quê, conforme a Lei Geral de Proteção de Dados (LGPD).': ['Krone Club is operated by Krone. This policy explains what data we collect and why, in line with Brazil’s LGPD and the GDPR.', 'Il Krone Club è gestito da Krone. Questa informativa spiega quali dati raccogliamo e perché, ai sensi del GDPR.', 'Le Krone Club est exploité par Krone. Cette politique explique quelles données nous collectons et pourquoi, conformément au RGPD.', 'Krone Club es operado por Krone. Esta política explica qué datos recopilamos y por qué, de acuerdo con el RGPD.'],
  'O QUE COLETAMOS': ['WHAT WE COLLECT', 'COSA RACCOGLIAMO', 'CE QUE NOUS COLLECTONS', 'QUÉ RECOPILAMOS'],
  'Nome, idade, país, e-mail, suas respostas da entrada (propósito, negócio, meta de faturamento e compromisso), suas metas, check-ins com foto, posts, comentários e eventos.': ['Name, age, country, email, your entry answers (purpose, business, revenue goal and commitment), your goals, photo check-ins, posts, comments and events.', 'Nome, età, paese, email, le tue risposte d’ingresso (scopo, business, obiettivo di fatturato e impegno), i tuoi obiettivi, check-in con foto, post, commenti ed eventi.', 'Nom, âge, pays, e-mail, vos réponses d’entrée (but, business, objectif de chiffre d’affaires et engagement), vos objectifs, check-ins avec photo, posts, commentaires et événements.', 'Nombre, edad, país, email, tus respuestas de entrada (propósito, negocio, meta de facturación y compromiso), tus metas, check-ins con foto, posts, comentarios y eventos.'],
  'QUEM VÊ': ['WHO SEES IT', 'CHI LO VEDE', 'QUI LE VOIT', 'QUIÉN LO VE'],
  'Nome, foto de perfil, pontos, streak, fotos de check-in, posts e eventos ficam visíveis para os membros do club. As respostas da entrada e o seu e-mail só são vistos por você e pela equipe Krone.': ['Name, profile photo, points, streak, check-in photos, posts and events are visible to club members. Your entry answers and email are only seen by you and the Krone team.', 'Nome, foto profilo, punti, streak, foto dei check-in, post ed eventi sono visibili ai membri del club. Le risposte d’ingresso e la tua email sono visibili solo a te e al team Krone.', 'Nom, photo de profil, points, série, photos de check-in, posts et événements sont visibles par les membres du club. Vos réponses d’entrée et votre e-mail ne sont vus que par vous et l’équipe Krone.', 'Nombre, foto de perfil, puntos, racha, fotos de check-in, posts y eventos son visibles para los miembros del club. Tus respuestas de entrada y tu email solo los ves tú y el equipo Krone.'],
  'PARA QUE USAMOS': ['WHY WE USE IT', 'PERCHÉ LI USIAMO', 'POURQUOI NOUS LES UTILISONS', 'PARA QUÉ LO USAMOS'],
  'Para montar os squads, o ranking e a premiação da season, conectar membros com objetivos parecidos e melhorar o club. Não vendemos seus dados.': ['To build squads, the ranking and season prizes, connect members with similar goals and improve the club. We never sell your data.', 'Per formare gli squad, la classifica e i premi della season, mettere in contatto membri con obiettivi simili e migliorare il club. Non vendiamo i tuoi dati.', 'Pour former les squads, le classement et les prix de la saison, connecter des membres aux objectifs proches et améliorer le club. Nous ne vendons pas vos données.', 'Para armar los squads, el ranking y los premios de la season, conectar miembros con metas parecidas y mejorar el club. No vendemos tus datos.'],
  'SEUS DIREITOS': ['YOUR RIGHTS', 'I TUOI DIRITTI', 'VOS DROITS', 'TUS DERECHOS'],
  'Você pode excluir sua conta e todos os seus dados a qualquer momento em Perfil › Excluir conta. Dúvidas: {e}.': ['You can delete your account and all your data at any time in Profile › Delete account. Questions: {e}.', 'Puoi eliminare l’account e tutti i tuoi dati in qualsiasi momento in Profilo › Elimina account. Domande: {e}.', 'Vous pouvez supprimer votre compte et toutes vos données à tout moment dans Profil › Supprimer le compte. Questions : {e}.', 'Puedes eliminar tu cuenta y todos tus datos en cualquier momento en Perfil › Eliminar cuenta. Dudas: {e}.'],
}

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const KEY = 'phishguard_lang'

const EN = {
  appName: 'PhishGuard', tagline: 'Email with an AI security assistant',
  compose: 'Compose', inbox: 'Inbox', suspicious: 'Suspicious', sent: 'Sent', trash: 'Trash',
  dashboard: 'Security dashboard', aiAssistant: 'AI assistant', reminders: 'Reminders', autoReply: 'Auto-reply',
  signOut: 'Sign out', menu: 'Menu', back: 'Back', collapse: 'Collapse', expand: 'Expand',
  searchMail: 'Search mail', noMessages: 'No messages', noSubject: '(no subject)',
  suspiciousNotice: "Emails PhishGuard moved here because they look dangerous. Don't click their links.",
  selectMessage: 'Select a message to read it and see its security scan.',
  explainAI: 'Explain with AI', replyDraft: 'Reply with AI draft', drafting: 'Drafting…',
  reportPhishing: 'Report phishing', notDangerous: 'Not dangerous', restore: 'Restore',
  delete: 'Delete', deleteForever: 'Delete forever',
  external: 'External', externalTitle: 'Sent from outside your organization', to: 'To', repliesGoTo: 'Replies go to',
  linkNotOpened: 'Link not opened', shownText: 'Shown text', realDestination: 'Real destination', dismiss: 'Dismiss',
  revealHidden: 'This email hides text from you. Reveal it', hideHidden: 'Hide the hidden text again',
  securityAnalysis: 'Security analysis', seeWhy: 'See why ({n})', riskScore: 'Risk score',
  bannerSafe: 'No threat detected', bannerSuspicious: 'Be careful with this email',
  bannerDangerous: "This email is probably an attack: don't click its links",
  remoteBlocked: '{n} remote image(s) blocked',
  mlNotApplied: 'AI model not applied: text is not in English (rule-based checks still apply)',
  mlApplied: 'AI model (TF-IDF + logistic regression): {label}, {conf}% confidence',
  autoReplyNote: 'Auto-reply: {text}',
  v_safe: 'safe', v_suspicious: 'suspicious', v_dangerous: 'dangerous',
  c_phishing: 'Phishing', c_bec: 'BEC / CEO fraud', c_spam: 'Spam', c_lookalike: 'Look-alike domain',
  c_prompt_injection: 'Prompt injection', c_tracking: 'Tracking pixel', c_malware: 'Dangerous attachment',
  markedSafe: 'Marked as safe, moved to Inbox', reportedAs: 'Reported as {label}', movedTrash: 'Moved to Trash',
  deletedForever: 'Deleted forever', movedInbox: 'Moved to Inbox', messageSent: 'Message sent',
  autoReplySaved: 'Auto-reply saved', reminderSaved: 'Reminder saved', newMail: '{n} new email(s)', open: 'Open',
  newMessage: 'New message', reply: 'Reply', toPh: 'To', subjectPh: 'Subject', bodyPh: 'Write your message…',
  aiDraftNote: 'Draft written by the AI. Read and edit it: nothing is sent until you press Send.',
  outsideOrg: 'This recipient is outside your organization.', send: 'Send', sending: 'Sending…',
  autoReplyTitle: 'Auto-reply (out of office)', autoReplyEnable: 'Automatically reply to new messages',
  autoReplyDefault: "Hello,\n\nI'm currently away and will answer your message when I'm back.\n\nBest regards,\n{name}",
  safetyRules: 'Safety rules built in:',
  rule1: 'No auto-reply to suspicious or dangerous emails (it would confirm your address to attackers).',
  rule2: 'No auto-reply to other automatic replies (prevents infinite loops).',
  rule3: 'No auto-reply to addresses outside your organization.', save: 'Save',
  remindersTitle: 'Reminders', reminderTip: 'Tip: you can also tell the AI assistant "remind me to call Bob tomorrow".',
  reminderPh: 'Reminder…', add: 'Add', noReminders: 'No reminders', overdue: 'Overdue',
  chatTitle: 'PhishGuard AI',
  chatHello: 'Hi! I\'m your PhishGuard assistant. Ask me about an email, security advice, or say "remind me to…".',
  modelChecking: 'Checking model…', modelLocal: 'Local model: {model}',
  modelNotInstalled: 'Ollama running, but model {model} is not installed', modelOffline: 'AI model offline: rule-based answers',
  quick1: 'Is this email safe?', quick2: 'How do I recognize CEO fraud (BEC)?', quick3: 'What is a tracking pixel?',
  quick4: 'Remind me to check my emails tomorrow', aboutEmail: 'About the open email: "{subject}"',
  askPh: 'Ask something…', explainThis: 'Explain this email: "{subject}"', askAI: 'Ask PhishGuard AI',
  signIn: 'Sign in', createAccount: 'Create account', username: 'Username', fullName: 'Full name',
  password: 'Password', wait: 'Please wait…',
  heroTitle: 'Your inbox, protected by AI',
  heroSub: 'Every email is scanned, scored and explained in plain language before you click.',
  feat1: 'Phishing, BEC and spam detection', feat2: 'Look-alike domains and deceptive links',
  feat3: 'Prompt-injection-proof AI assistant', feat4: 'Tracking pixels blocked automatically',
  dashSub: 'What PhishGuard caught in your mailbox', statTotal: 'Emails scanned', statDangerous: 'Dangerous',
  statSuspicious: 'Suspicious', statSafe: 'Safe', statTrackers: 'Remote images blocked',
  byCategory: 'Threats by type', last14: 'Last 14 days', topThreats: 'Most dangerous emails',
  noThreats: 'No threats detected yet.', protection: 'Share of threats (%)', avgScore: 'Average risk score',
  externalMail: 'From outside', loading: 'Loading…',
  shortcutsTitle: 'Keyboard shortcuts', sc_compose: 'New message', sc_search: 'Search',
  sc_next: 'Next email', sc_prev: 'Previous email', sc_explain: 'Explain with AI', sc_dashboard: 'Dashboard',
  sc_help: 'Show shortcuts', sc_close: 'Close window / panel', shortcuts: 'Shortcuts',
  theme: 'Theme', light: 'Light', dark: 'Dark', system: 'Auto', language: 'Language',
}

const FR = {
  appName: 'PhishGuard', tagline: 'Messagerie avec un assistant de sécurité IA',
  compose: 'Nouveau message', inbox: 'Boîte de réception', suspicious: 'Suspects', sent: 'Envoyés', trash: 'Corbeille',
  dashboard: 'Tableau de bord', aiAssistant: 'Assistant IA', reminders: 'Rappels', autoReply: 'Réponse auto',
  signOut: 'Se déconnecter', menu: 'Menu', back: 'Retour', collapse: 'Réduire', expand: 'Agrandir',
  searchMail: 'Rechercher', noMessages: 'Aucun message', noSubject: '(sans objet)',
  suspiciousNotice: 'E-mails déplacés ici par PhishGuard car ils semblent dangereux. Ne cliquez pas sur leurs liens.',
  selectMessage: 'Sélectionnez un message pour le lire et voir son analyse de sécurité.',
  explainAI: "Expliquer avec l'IA", replyDraft: 'Brouillon de réponse IA', drafting: 'Rédaction…',
  reportPhishing: 'Signaler', notDangerous: 'Pas dangereux', restore: 'Restaurer',
  delete: 'Supprimer', deleteForever: 'Supprimer définitivement',
  external: 'Externe', externalTitle: "Envoyé depuis l'extérieur de votre organisation", to: 'À', repliesGoTo: 'Les réponses partent vers',
  linkNotOpened: 'Lien non ouvert', shownText: 'Texte affiché', realDestination: 'Vraie destination', dismiss: 'Fermer',
  revealHidden: 'Cet e-mail vous cache du texte. Le révéler', hideHidden: 'Masquer à nouveau le texte caché',
  securityAnalysis: 'Analyse de sécurité', seeWhy: 'Pourquoi ? ({n})', riskScore: 'Score de risque',
  bannerSafe: 'Aucune menace détectée', bannerSuspicious: 'Prudence avec cet e-mail',
  bannerDangerous: 'Cet e-mail est probablement une attaque : ne cliquez pas sur ses liens',
  remoteBlocked: '{n} image(s) distante(s) bloquée(s)',
  mlNotApplied: "Modèle d'IA non appliqué : texte non anglais (les règles s'appliquent toujours)",
  mlApplied: "Modèle d'IA (TF-IDF + régression logistique) : {label}, confiance {conf} %",
  autoReplyNote: 'Réponse automatique : {text}',
  v_safe: 'sûr', v_suspicious: 'suspect', v_dangerous: 'dangereux',
  c_phishing: 'Phishing', c_bec: 'Fraude au président (BEC)', c_spam: 'Spam', c_lookalike: 'Domaine sosie',
  c_prompt_injection: 'Injection de prompt', c_tracking: 'Pixel de suivi', c_malware: 'Pièce jointe dangereuse',
  markedSafe: 'Marqué comme sûr, déplacé dans la boîte de réception', reportedAs: 'Signalé : {label}',
  movedTrash: 'Déplacé dans la corbeille', deletedForever: 'Supprimé définitivement', movedInbox: 'Déplacé dans la boîte de réception',
  messageSent: 'Message envoyé', autoReplySaved: 'Réponse automatique enregistrée', reminderSaved: 'Rappel enregistré',
  newMail: '{n} nouvel(s) e-mail(s)', open: 'Ouvrir',
  newMessage: 'Nouveau message', reply: 'Répondre', toPh: 'À', subjectPh: 'Objet', bodyPh: 'Écrivez votre message…',
  aiDraftNote: "Brouillon rédigé par l'IA. Relisez-le et modifiez-le : rien n'est envoyé tant que vous ne cliquez pas sur Envoyer.",
  outsideOrg: 'Ce destinataire est extérieur à votre organisation.', send: 'Envoyer', sending: 'Envoi…',
  autoReplyTitle: "Réponse automatique (absence)", autoReplyEnable: 'Répondre automatiquement aux nouveaux messages',
  autoReplyDefault: "Bonjour,\n\nJe suis actuellement absent(e) et répondrai à votre message à mon retour.\n\nCordialement,\n{name}",
  safetyRules: 'Règles de sécurité intégrées :',
  rule1: "Pas de réponse aux e-mails suspects ou dangereux (cela confirmerait votre adresse à l'attaquant).",
  rule2: 'Pas de réponse aux autres réponses automatiques (évite les boucles).',
  rule3: 'Pas de réponse aux adresses extérieures à votre organisation.', save: 'Enregistrer',
  remindersTitle: 'Rappels', reminderTip: "Astuce : vous pouvez aussi dire à l'assistant « rappelle-moi d'appeler Bob demain ».",
  reminderPh: 'Rappel…', add: 'Ajouter', noReminders: 'Aucun rappel', overdue: 'En retard',
  chatTitle: 'PhishGuard IA',
  chatHello: 'Bonjour ! Je suis votre assistant PhishGuard. Posez-moi une question sur un e-mail, demandez un conseil ou dites « rappelle-moi de… ».',
  modelChecking: 'Vérification du modèle…', modelLocal: 'Modèle local : {model}',
  modelNotInstalled: "Ollama est lancé, mais le modèle {model} n'est pas installé", modelOffline: 'IA hors ligne : réponses par règles',
  quick1: 'Cet e-mail est-il sûr ?', quick2: 'Comment reconnaître la fraude au président ?', quick3: "C'est quoi un pixel de suivi ?",
  quick4: 'Rappelle-moi de vérifier mes e-mails demain', aboutEmail: "À propos de l'e-mail ouvert : « {subject} »",
  askPh: 'Posez une question…', explainThis: 'Explique cet e-mail : « {subject} »', askAI: 'Demander à PhishGuard IA',
  signIn: 'Connexion', createAccount: 'Créer un compte', username: "Nom d'utilisateur", fullName: 'Nom complet',
  password: 'Mot de passe', wait: 'Patientez…',
  heroTitle: "Votre boîte mail, protégée par l'IA",
  heroSub: 'Chaque e-mail est analysé, noté et expliqué simplement avant que vous ne cliquiez.',
  feat1: 'Détection du phishing, du BEC et du spam', feat2: 'Domaines sosies et liens trompeurs',
  feat3: "Assistant IA résistant à l'injection de prompt", feat4: 'Pixels de suivi bloqués automatiquement',
  dashSub: 'Ce que PhishGuard a intercepté dans votre boîte', statTotal: 'E-mails analysés', statDangerous: 'Dangereux',
  statSuspicious: 'Suspects', statSafe: 'Sûrs', statTrackers: 'Images distantes bloquées',
  byCategory: 'Menaces par type', last14: '14 derniers jours', topThreats: 'E-mails les plus dangereux',
  noThreats: 'Aucune menace détectée pour le moment.', protection: 'Part des menaces (%)', avgScore: 'Score de risque moyen',
  externalMail: "Venant de l'extérieur", loading: 'Chargement…',
  shortcutsTitle: 'Raccourcis clavier', sc_compose: 'Nouveau message', sc_search: 'Rechercher',
  sc_next: 'E-mail suivant', sc_prev: 'E-mail précédent', sc_explain: "Expliquer avec l'IA", sc_dashboard: 'Tableau de bord',
  sc_help: 'Afficher les raccourcis', sc_close: 'Fermer la fenêtre / le panneau', shortcuts: 'Raccourcis',
  theme: 'Thème', light: 'Clair', dark: 'Sombre', system: 'Auto', language: 'Langue',
}

// Finding titles come from the server in English: translate the fixed ones, and patterns with a value.
const FINDING_FR = {
  'Sender authentication failed': "Échec de l'authentification de l'expéditeur",
  'Replies go to a different address': 'Les réponses partent vers une autre adresse',
  'Return-Path mismatch': 'Return-Path incohérent', 'Forged internal address': 'Adresse interne falsifiée',
  'Fake address in sender name': "Fausse adresse dans le nom de l'expéditeur",
  'Impersonates a colleague': "Usurpe l'identité d'un collègue",
  'Link text lies about its destination': 'Le texte du lien ment sur sa destination',
  'Disguised link': 'Lien déguisé', 'Link to a raw IP address': 'Lien vers une adresse IP',
  'Shortened link': 'Lien raccourci', 'Risky domain extension': 'Extension de domaine à risque',
  'Risky sender domain extension': "Extension à risque pour le domaine de l'expéditeur",
  'Very long domain': 'Domaine très long', 'Pressure and urgency': 'Pression et urgence',
  'Asks for your login or personal data': 'Demande vos identifiants ou données personnelles',
  'Money transfer or gift card request': "Demande de virement ou de cartes cadeaux",
  'Secrecy or unusual personal request': 'Demande de secret ou service inhabituel',
  'Classic CEO fraud pattern': 'Schéma classique de fraude au président',
  'Typical spam wording': 'Vocabulaire typique du spam', 'Crypto or investment bait': 'Appât crypto ou investissement',
  'Shouting style': 'Style « crié » (majuscules, !!!)', 'Disguised dangerous attachment': 'Pièce jointe dangereuse déguisée',
  'Dangerous attachment': 'Pièce jointe dangereuse', 'Hidden orders for the AI': "Ordres cachés pour l'IA",
  'Hidden text': 'Texte caché', 'Tries to manipulate the AI assistant': "Tente de manipuler l'assistant IA",
  'Invisible characters': 'Caractères invisibles', 'Encoded (punycode) domain': 'Domaine encodé (punycode)',
  'Unusual characters in domain': 'Caractères inhabituels dans le domaine',
}
const FINDING_FR_PATTERNS = [
  [/^Imitates (.+)$/, 'Imite $1'], [/^Typo of (.+)$/, 'Faute de frappe de $1'],
  [/^Fake extension of (.+)$/, 'Fausse extension de $1'], [/^Uses the brand name (.+)$/, 'Utilise la marque $1'],
  [/^Pretends to be (.+)$/, 'Se fait passer pour $1'], [/^(\d+) tracking pixel\(s\) blocked$/, '$1 pixel(s) de suivi bloqué(s)'],
  [/^AI model: looks like (.+)$/, "Modèle d'IA : semble $1"],
]

const DICTS = { en: EN, fr: FR }
const LangContext = createContext(null)

function initialLang() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'en' || saved === 'fr') return saved
  } catch { /* private mode */ }
  return navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

export function LangProvider({ children }) {
  const [lang, setLang] = useState(initialLang)
  useEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.setItem(KEY, lang) } catch { /* private mode */ }
  }, [lang])

  const t = useCallback((key, vars) => {
    let s = DICTS[lang][key] ?? EN[key] ?? key
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
    return s
  }, [lang])

  const findingTitle = useCallback((title) => {
    if (lang !== 'fr') return title
    if (FINDING_FR[title]) return FINDING_FR[title]
    for (const [rx, rep] of FINDING_FR_PATTERNS) if (rx.test(title)) return title.replace(rx, rep)
    return title
  }, [lang])

  return <LangContext.Provider value={{ lang, setLang, t, findingTitle }}>{children}</LangContext.Provider>
}

export const useT = () => useContext(LangContext)

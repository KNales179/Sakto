// Who made Sakto, and how a report reaches them. Sakto has no server, so a report is an email the rider sends from
// their own email app, with the app's version and map date underneath so a problem can be traced to a build.

/** The maker, credited as in their other projects (FiCo): "Built by IBell (Ivhel)". */
export const MAKER = {
  name: 'IBell',
  alias: 'Ivhel',
  email: 'ibelldev179@gmail.com',
  portfolio: 'https://nales-portfolio-v2.vercel.app/',
} as const

export type FeedbackKind = 'fare' | 'road' | 'bug' | 'idea'
export const FEEDBACK_KINDS: readonly FeedbackKind[] = ['fare', 'road', 'bug', 'idea']

// The subject stays English in both languages, so every report sorts the same way in the inbox.
const SUBJECT: Record<FeedbackKind, string> = {
  fare: 'Wrong fare',
  road: 'Road missing or wrong',
  bug: "Something doesn't work",
  idea: 'Idea or suggestion',
}

/** A mailto: link with the subject, the message, and the app details under a line. */
export function feedbackMail(kind: FeedbackKind | null, message: string, details: Record<string, string>): string {
  const subject = kind ? `Sakto: ${SUBJECT[kind]}` : 'Sakto feedback'
  const lines = [message.trim(), '', '---', ...Object.entries(details).map(([k, v]) => `${k}: ${v}`)]
  // Mail links expect CRLF line breaks (RFC 6068).
  const body = lines.join('\n').replace(/\r?\n/g, '\r\n')
  return `mailto:${MAKER.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

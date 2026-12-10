import { describe, expect, it } from 'vitest'
import { feedbackMail, MAKER } from '../../src/app/feedback.ts'

// Sakto has no server: a report is an email the rider sends from their own email app.
const parts = (href: string) => {
  const [to, query] = href.slice('mailto:'.length).split('?')
  const q = new URLSearchParams(query)
  return { to, subject: q.get('subject'), body: q.get('body') }
}

describe('feedbackMail', () => {
  it('goes to the maker', () => {
    expect(MAKER.email).toBe('ibelldev179@gmail.com')
    expect(feedbackMail(null, 'hi', {}).startsWith('mailto:ibelldev179@gmail.com?')).toBe(true)
  })

  it('names the kind of report in the subject, in English whatever the app language', () => {
    expect(parts(feedbackMail('fare', '', {})).subject).toBe('Sakto: Wrong fare')
    expect(parts(feedbackMail('road', '', {})).subject).toBe('Sakto: Road missing or wrong')
    expect(parts(feedbackMail('bug', '', {})).subject).toBe("Sakto: Something doesn't work")
    expect(parts(feedbackMail('idea', '', {})).subject).toBe('Sakto: Idea or suggestion')
    expect(parts(feedbackMail(null, '', {})).subject).toBe('Sakto feedback')
  })

  it('puts the message first and the app details under a line, intact', () => {
    const msg = 'From Perez Park to SM: Sakto said ₱25, I paid ₱40 & he said "special"?\nIt was #7.'
    const { body } = parts(feedbackMail('fare', `  ${msg}  `, { 'App version': '2026-12-11 09:30', 'Lucena map': 'v1, Dec 10, 2026', Language: 'fil' }))
    expect(body).toBe(`${msg.replace('\n', '\r\n')}\r\n\r\n---\r\nApp version: 2026-12-11 09:30\r\nLucena map: v1, Dec 10, 2026\r\nLanguage: fil`)
  })

  it('uses CRLF line breaks, as mail links expect', () => {
    const { body } = parts(feedbackMail(null, 'one\ntwo', {}))
    expect(body).toBe('one\r\ntwo\r\n\r\n---')
  })
})

// Who made Sakto, the disclaimer, and "Report & feedback": shown in Settings (the installed app never sees the
// public page) and on the public page, so both say the same thing.
import { useId, useState } from 'react'
import { useI18n } from '../i18n/index.tsx'
import type { Key } from '../i18n/en.ts'
import { FEEDBACK_KINDS, feedbackMail, MAKER, type FeedbackKind } from './feedback.ts'

const KIND: Record<FeedbackKind, { label: Key; hint: Key }> = {
  fare: { label: 'kindFare', hint: 'phFare' },
  road: { label: 'kindRoad', hint: 'phRoad' },
  bug: { label: 'kindBug', hint: 'phBug' },
  idea: { label: 'kindIdea', hint: 'phIdea' },
}
const DISCLAIMER: Key[] = ['disclaimer1', 'disclaimer2', 'disclaimer3', 'disclaimer4', 'disclaimer5']

export function ExternalIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3.5h6.5V10M12.5 3.5 4 12" />
    </svg>
  )
}

/** "Built by IBell (Ivhel)", as in FiCo, with the portfolio and the email. */
export function MadeBy({ className = '' }: { className?: string }) {
  const { t } = useI18n()
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <p>
        {t('builtBy')} <strong className="font-semibold">{MAKER.name}</strong> <span className="text-ink/65">({MAKER.alias})</span>
      </p>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <li>
          <a href={MAKER.portfolio} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-blue underline-offset-2 hover:underline">
            {t('portfolio')}
            <ExternalIcon />
            <span className="sr-only">({t('newTab')})</span>
          </a>
        </li>
        <li>
          <a href={`mailto:${MAKER.email}`} className="font-medium text-blue underline-offset-2 hover:underline">
            {MAKER.email}
          </a>
        </li>
      </ul>
    </div>
  )
}

export function Copyright({ className = '' }: { className?: string }) {
  const { t } = useI18n()
  return <p className={className}>{t('copyright', { year: new Date().getFullYear() })}</p>
}

export function DisclaimerList({ className = '' }: { className?: string }) {
  const { t } = useI18n()
  return (
    <ul className={`flex list-disc flex-col gap-2 marker:text-ink/40 ${className}`}>
      {DISCLAIMER.map((k) => (
        <li key={k}>{t(k)}</li>
      ))}
    </ul>
  )
}

/** Copies the maker's email, for a phone with no email app set up. */
function CopyEmail() {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label={copied ? t('copied') : t('copyEmail')}
      onClick={() =>
        void navigator.clipboard?.writeText(MAKER.email).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        })
      }
      className="flex-none rounded-full px-3 py-1 text-sm font-semibold text-blue ring-1 ring-line hover:bg-line/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
    >
      {copied ? t('copied') : t('copy')}
    </button>
  )
}

/**
 * A report is an email from the rider's own email app (Sakto has no server): pick what it's about, write it here,
 * and "Send by email" opens it ready to send, with `details` (app version, map, language) under the message.
 */
export function FeedbackForm({ details }: { details: Record<string, string> }) {
  const { t } = useI18n()
  const name = useId()
  const [kind, setKind] = useState<FeedbackKind | null>(null)
  const [message, setMessage] = useState('')
  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t('feedbackKind')}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {FEEDBACK_KINDS.map((k) => {
            const on = kind === k
            return (
              <label
                key={k}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] leading-snug ring-1 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue ${on ? 'bg-blue/10 font-semibold ring-blue' : 'ring-line hover:bg-line/40'}`}
              >
                <input type="radio" name={name} value={k} checked={on} onChange={() => setKind(k)} className="sr-only" />
                <span aria-hidden className={`grid h-4 w-4 flex-none place-items-center rounded-full border-2 ${on ? 'border-blue' : 'border-ink/30'}`}>
                  {on && <span className="h-2 w-2 rounded-full bg-blue" />}
                </span>
                {t(KIND[k].label)}
              </label>
            )
          })}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">{t('feedbackMessage')}</span>
        <textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t(kind ? KIND[kind].hint : 'phNone')}
          className="resize-y rounded-xl bg-bg px-3.5 py-3 text-[15px] leading-relaxed ring-1 ring-line placeholder:text-ink/65 focus:outline-2 focus:outline-offset-1 focus:outline-blue"
        />
      </label>
      <a href={feedbackMail(kind, message, details)} className="rounded-full bg-blue py-3 text-center font-semibold text-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue">
        {t('feedbackSend')}
      </a>
      <div className="flex flex-col gap-2 text-sm text-ink/70">
        <p>{t('feedbackNote')}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span>{t('feedbackNoApp', { email: MAKER.email })}</span>
          <CopyEmail />
        </div>
      </div>
    </div>
  )
}

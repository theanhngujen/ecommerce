import type { Logger } from 'pino'

export type Mail = {
  to: string
  subject: string
  text: string
  html?: string
}

/** Sends email. Production uses a transactional provider; tests read from the in-memory one. */
export interface Mailer {
  send(mail: Mail): Promise<void>
}

export class InMemoryMailer implements Mailer {
  readonly sent: Mail[] = []

  async send(mail: Mail) {
    this.sent.push(mail)
  }
}

/** Local only: logs mail instead of sending, so verification links can be opened during development. */
export class LogMailer implements Mailer {
  constructor(private readonly logger: Logger) {}

  async send(mail: Mail) {
    this.logger.info({ mail }, 'Email (không gửi thật)')
  }
}

/** Sends via the Resend API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendMailer implements Mailer {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(mail: Mail) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: this.from, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
      signal: AbortSignal.timeout(15_000),
    })
    // Throw so the email job is retried.
    if (!res.ok) throw new Error(`Resend trả ${res.status}: ${await res.text()}`)
  }
}

/**
 * Splits `MAIL_FROM` into Brevo's sender object. Accepts `Name <a@b.c>`, `Name a@b.c` and `a@b.c`, with or without
 * surrounding quotes, since dashboard values are typed by hand.
 */
export function parseSender(from: string): { email: string; name?: string } {
  const value = from.trim().replace(/^["']|["']$/g, '')
  const match = /^(.*?)\s*<?([^\s<>"']+@[^\s<>"']+)>?$/.exec(value)
  if (!match) return { email: value }
  const [, rawName = '', email = value] = match
  const name = rawName.trim().replace(/^["']|["']$/g, '')
  return name ? { email, name } : { email }
}

/**
 * Sends via the Brevo API (https://developers.brevo.com/reference/sendtransacemail). Works without an own domain:
 * Brevo only needs the sender address verified. HTTP, since Render Free blocks outbound SMTP (ADR 0020).
 */
export class BrevoMailer implements Mailer {
  private readonly sender: { email: string; name?: string }

  constructor(
    private readonly apiKey: string,
    from: string,
    private readonly fetchFn: typeof globalThis.fetch = globalThis.fetch,
  ) {
    this.sender = parseSender(from)
  }

  async send(mail: Mail) {
    const res = await this.fetchFn('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': this.apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: this.sender,
        to: [{ email: mail.to }],
        subject: mail.subject,
        textContent: mail.text,
        ...(mail.html ? { htmlContent: mail.html } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    })
    // Throw so the email job is retried.
    if (!res.ok) throw new Error(`Brevo trả ${res.status}: ${await res.text()}`)
  }
}

/**
 * Picks the mailer from `MAIL_PROVIDER`: `brevo` (needs `BREVO_API_KEY`, `MAIL_FROM`), `resend` (needs
 * `RESEND_API_KEY`, `MAIL_FROM`) or `log` for local.
 */
export function mailerFromEnv(env: NodeJS.ProcessEnv, logger: Logger): Mailer {
  switch (env.MAIL_PROVIDER) {
    case 'brevo': {
      const { BREVO_API_KEY: apiKey, MAIL_FROM: from } = env
      if (!apiKey || !from) throw new Error('MAIL_PROVIDER=brevo cần BREVO_API_KEY và MAIL_FROM')
      return new BrevoMailer(apiKey, from)
    }
    case 'resend': {
      const { RESEND_API_KEY: apiKey, MAIL_FROM: from } = env
      if (!apiKey || !from) throw new Error('MAIL_PROVIDER=resend cần RESEND_API_KEY và MAIL_FROM')
      return new ResendMailer(apiKey, from)
    }
    case 'log':
      return new LogMailer(logger)
    default:
      throw new Error('Thiếu MAIL_PROVIDER hợp lệ (brevo, resend hoặc log)')
  }
}

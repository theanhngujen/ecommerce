import pino from 'pino'
import { describe, expect, it } from 'vitest'
import { BrevoMailer, LogMailer, mailerFromEnv, parseSender } from '../src/core/adapters/mailer.ts'

const logger = pino({ level: 'silent' })
const MAIL = { to: 'khach@example.com', subject: 'Xác minh', text: 'Mở link' }

type Call = { url: string; init: RequestInit }

/** Fake fetch: records requests, returns `response`. */
function fakeFetch(response: Response) {
  const calls: Call[] = []
  const fetch: typeof globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), init: init ?? {} })
    return response
  }
  return { calls, fetch }
}

describe('parseSender', () => {
  it('reads "Name <email>" and a bare email', () => {
    expect(parseSender('Atelier <shop@gmail.com>')).toEqual({ name: 'Atelier', email: 'shop@gmail.com' })
    expect(parseSender(' shop@gmail.com ')).toEqual({ email: 'shop@gmail.com' })
    expect(parseSender('<shop@gmail.com>')).toEqual({ email: 'shop@gmail.com' })
  })

  it('reads hand-typed forms: no angle brackets, quotes', () => {
    expect(parseSender('Atelier shop@gmail.com')).toEqual({ name: 'Atelier', email: 'shop@gmail.com' })
    expect(parseSender('"Atelier <shop@gmail.com>"')).toEqual({ name: 'Atelier', email: 'shop@gmail.com' })
    expect(parseSender('"Atelier Shop" <shop@gmail.com>')).toEqual({ name: 'Atelier Shop', email: 'shop@gmail.com' })
  })
})

describe('BrevoMailer', () => {
  it('posts the mail to the Brevo API with the key and sender', async () => {
    const { calls, fetch } = fakeFetch(new Response('{"messageId":"m1"}', { status: 201 }))
    await new BrevoMailer('key-1', 'Atelier <shop@gmail.com>', fetch).send({ ...MAIL, html: '<p>Mở link</p>' })

    expect(calls).toHaveLength(1)
    const [call] = calls
    expect(call!.url).toBe('https://api.brevo.com/v3/smtp/email')
    expect(call!.init.method).toBe('POST')
    expect(new Headers(call!.init.headers).get('api-key')).toBe('key-1')
    expect(JSON.parse(String(call!.init.body))).toEqual({
      sender: { name: 'Atelier', email: 'shop@gmail.com' },
      to: [{ email: 'khach@example.com' }],
      subject: 'Xác minh',
      textContent: 'Mở link',
      htmlContent: '<p>Mở link</p>',
    })
  })

  it('leaves out htmlContent for a text-only mail', async () => {
    const { calls, fetch } = fakeFetch(new Response('{}', { status: 201 }))
    await new BrevoMailer('key-1', 'shop@gmail.com', fetch).send(MAIL)
    expect(JSON.parse(String(calls[0]!.init.body))).not.toHaveProperty('htmlContent')
  })

  it('throws on an error response so the email job retries', async () => {
    const { fetch } = fakeFetch(new Response('{"code":"unauthorized"}', { status: 401 }))
    await expect(new BrevoMailer('bad', 'shop@gmail.com', fetch).send(MAIL)).rejects.toThrow(/Brevo trả 401/)
  })
})

describe('mailerFromEnv', () => {
  it('builds Brevo only with a key and sender', () => {
    expect(mailerFromEnv({ MAIL_PROVIDER: 'brevo', BREVO_API_KEY: 'k', MAIL_FROM: 'a@b.c' }, logger)).toBeInstanceOf(
      BrevoMailer,
    )
    expect(() => mailerFromEnv({ MAIL_PROVIDER: 'brevo', MAIL_FROM: 'a@b.c' }, logger)).toThrow(/BREVO_API_KEY/)
    expect(() => mailerFromEnv({ MAIL_PROVIDER: 'brevo', BREVO_API_KEY: 'k' }, logger)).toThrow(/MAIL_FROM/)
  })

  it('keeps log and rejects an unknown provider', () => {
    expect(mailerFromEnv({ MAIL_PROVIDER: 'log' }, logger)).toBeInstanceOf(LogMailer)
    expect(() => mailerFromEnv({ MAIL_PROVIDER: 'smtp' }, logger)).toThrow(/MAIL_PROVIDER/)
  })
})

import { describe, expect, it } from 'vitest'
import { accountApi } from '../layers/account/app/utils/accountApi.ts'
import { chatApi } from '../layers/chatbot/app/utils/chatApi.ts'
import { contentApi } from '../layers/content/app/utils/contentApi.ts'

type Call = { via: string; path: string; options?: Record<string, unknown> }

function recorder(bodies: Record<string, unknown> = {}) {
  const calls: Call[] = []
  const make = (via: string) => async (path: string, options?: Record<string, unknown>) => {
    calls.push({ via, path, options })
    return bodies[path] ?? null
  }
  return { calls, guest: make('guest'), optionalAuth: make('optionalAuth'), account: make('account') }
}

describe('accountApi', () => {
  it('sends password and email calls publicly, the resend with the account session', async () => {
    const f = recorder()
    const api = accountApi(f)
    await api.forgotPassword({ email: 'a@x.vn' })
    await api.verifyEmail('tok')
    await api.resendVerification()
    expect(f.calls.map((c) => [c.via, c.path, c.options?.body])).toEqual([
      ['guest', '/api/auth/forgot-password', { email: 'a@x.vn' }],
      ['guest', '/api/auth/verify-email', { token: 'tok' }],
      ['account', '/api/account/email-verification', undefined],
    ])
  })
})

describe('contentApi', () => {
  it('encodes the page slug', async () => {
    const f = recorder()
    await contentApi(f.guest)
      .page('a b')
      .catch(() => {})
    expect(f.calls[0]?.path).toBe('/api/pages/a%20b')
  })

  it('loads the footer from legal info and the page list together', async () => {
    const f = recorder({ '/api/pages': { items: [] } })
    // Legal info is null here, so parsing fails; both requests are still sent at once.
    await contentApi(f.guest)
      .footer()
      .catch(() => {})
    expect(f.calls.map((c) => c.path).sort()).toEqual(['/api/legal-info', '/api/pages'])
  })
})

describe('chatApi', () => {
  it('hands off with the optional-auth fetch, so a signed-in customer owns the request', async () => {
    const f = recorder()
    await chatApi(f)
      .handoff({ message: 'Cần hỗ trợ' })
      .catch(() => {})
    expect(f.calls[0]).toMatchObject({ via: 'optionalAuth', path: '/api/chat/handoff', options: { method: 'POST' } })
  })

  it('sends messages publicly', async () => {
    const f = recorder()
    await chatApi(f)
      .send({ content: 'Chào' })
      .catch(() => {})
    expect(f.calls[0]).toMatchObject({
      via: 'guest',
      path: '/api/chat/messages',
      options: { body: { content: 'Chào' } },
    })
  })
})

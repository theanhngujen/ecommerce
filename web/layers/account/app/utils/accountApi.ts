import type { ForgotPasswordRequest, ResetPasswordRequest } from '@ecommerce/shared'

/** A fetch as the customer session and `$fetch` provide it. */
export type AccountFetch = (
  path: string,
  options?: { method?: 'POST'; body?: Record<string, unknown> },
) => Promise<unknown>

/**
 * Account emails and passwords. Sign-in, sign-up and the session itself live in `useCustomerSession` (web-kit token
 * session); these are the calls around it.
 */
export function accountApi(fetches: { guest: AccountFetch; account: AccountFetch }) {
  return {
    forgotPassword: (body: ForgotPasswordRequest) =>
      fetches.guest('/api/auth/forgot-password', { method: 'POST', body }),
    resetPassword: (body: ResetPasswordRequest) => fetches.guest('/api/auth/reset-password', { method: 'POST', body }),
    /** The link from the email; verified during server render. */
    verifyEmail: (token: string) => fetches.guest('/api/auth/verify-email', { method: 'POST', body: { token } }),
    resendVerification: () => fetches.account('/api/account/email-verification', { method: 'POST' }),
  }
}

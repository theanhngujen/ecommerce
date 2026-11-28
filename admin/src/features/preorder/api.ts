import {
  CancelUnsuppliedResult,
  PreorderAttention,
  PreorderCampaign,
  PreorderCampaignPage,
  UnsuppliedPreview,
  type PreorderCampaignUpdate,
} from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Pre-order campaign calls to /api/admin/preorder-campaigns/...; every response is parsed with the shared schema.

const campaigns = '/api/admin/preorder-campaigns'

export const listCampaigns = async (query: { state: string; page: number; pageSize: number }) =>
  PreorderCampaignPage.parse(await adminFetch(campaigns, { query }))

export const getCampaign = async (id: string) => PreorderCampaign.parse(await adminFetch(`${campaigns}/${id}`))

export const createCampaign = async (body: PreorderCampaignUpdate & { productId: string }) =>
  PreorderCampaign.parse(await adminFetch(campaigns, { method: 'POST', body }))

export const updateCampaign = async (id: string, body: PreorderCampaignUpdate) =>
  PreorderCampaign.parse(await adminFetch(`${campaigns}/${id}`, { method: 'PATCH', body }))

export const closeCampaign = async (id: string) =>
  PreorderCampaign.parse(await adminFetch(`${campaigns}/${id}/close`, { method: 'POST' }))

/** Orders that would be cancelled (and refunded) if the supplier never delivers. */
export const previewCancelUnsupplied = async (id: string) =>
  UnsuppliedPreview.parse(await adminFetch(`${campaigns}/${id}/cancel-unsupplied`))

export const cancelUnsupplied = async (id: string, note: string) =>
  CancelUnsuppliedResult.parse(
    await adminFetch(`${campaigns}/${id}/cancel-unsupplied`, { method: 'POST', body: { note } }),
  )

/** Sales follow-up: overdue remainders and troubled campaigns. */
export const getAttention = async () => PreorderAttention.parse(await adminFetch(`${campaigns}/attention`))

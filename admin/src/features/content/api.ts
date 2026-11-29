import {
  ContentPageDetail,
  ContentPageList,
  ContentPageVersion,
  ContentPageVersionList,
  LegalInfo,
  type ContentPageKind,
} from '@ecommerce/shared'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Content pages (drafts, published versions) and the shop's legal info.

const pages = '/api/admin/pages'

export const listContentPages = async () => ContentPageList.parse(await adminFetch(pages)).items

/** A new page starts as an empty draft. */
export const createContentPage = async (body: { slug: string; kind: ContentPageKind; title: string }) =>
  ContentPageDetail.parse(await adminFetch(pages, { method: 'POST', body: { ...body, body: '' } }))

export const getContentPage = async (id: string) => ContentPageDetail.parse(await adminFetch(`${pages}/${id}`))

export const saveContentPageDraft = async (id: string, body: Record<string, unknown>) =>
  ContentPageDetail.parse(await adminFetch(`${pages}/${id}`, { method: 'PUT', body }))

/** Publishes the draft saved on the server as a new version. */
export const publishContentPage = async (id: string) =>
  ContentPageVersion.parse(await adminFetch(`${pages}/${id}/publish`, { method: 'POST' }))

export const listContentPageVersions = async (id: string) =>
  ContentPageVersionList.parse(await adminFetch(`${pages}/${id}/versions`)).items

export const getContentPageVersion = async (id: string, version: number) =>
  ContentPageVersion.parse(await adminFetch(`${pages}/${id}/versions/${version}`))

export const getLegalInfo = async () => LegalInfo.parse(await adminFetch('/api/admin/legal-info'))

export const saveLegalInfo = async (body: LegalInfo) =>
  LegalInfo.parse(await adminFetch('/api/admin/legal-info', { method: 'PUT', body }))

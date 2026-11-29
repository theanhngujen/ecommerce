import {
  AdminAttributeSchema,
  AdminAttributeSchemaList,
  AdminBrandList,
  AdminCategoryList,
  AdminCommitment,
  AdminCommitmentList,
  AdminProduct,
  AdminProductDetail,
  AdminProductDocument,
  AdminProductDocumentList,
  AdminProductImage,
  AdminProductImageList,
  AdminProductList,
  AdminVariant,
  AttributeSchema,
  BulkImageResult,
  CommitmentType,
  CommitmentTypeList,
  DocumentUrl,
  ImportPreview,
  ImportResult,
  PolicyPageOptionList,
  type BrandRequest,
  type CommitmentRequest,
  type CommitmentTypeRequest,
  type CreateCategoryRequest,
  type ProductStatus,
  type ProductType,
  type UpdateAttributeSchemaRequest,
  type UpdateCategoryRequest,
  type UpdateProductImageRequest,
} from '@ecommerce/shared'
import type { z } from 'zod'
import { adminFetch } from '@/shared/useAdminSession.ts'

// Catalog calls to /api/admin/... (and the attribute schema read); every response is parsed with the shared schema.

type In<T extends z.ZodType> = z.input<T>
/** Drafts from the editors: the API validates them (field errors come back per field), so the shape stays loose. */
type Draft = Record<string, unknown>

const fileBody = (file: File) => {
  const body = new FormData()
  body.append('file', file)
  return body
}

// Attribute schemas

/** A product type's attribute definitions (public endpoint, also used by customer filters). */
export const getAttributeSchema = async (productType: ProductType) =>
  AttributeSchema.parse(await adminFetch(`/api/attribute-schemas/${productType}`))

export const listAttributeSchemas = async () =>
  AdminAttributeSchemaList.parse(await adminFetch('/api/admin/attribute-schemas')).items

export const updateAttributeSchema = async (productType: ProductType, body: In<typeof UpdateAttributeSchemaRequest>) =>
  AdminAttributeSchema.parse(await adminFetch(`/api/admin/attribute-schemas/${productType}`, { method: 'PUT', body }))

// Brands

export const listBrands = async () => AdminBrandList.parse(await adminFetch('/api/admin/brands')).items

export const createBrand = (body: In<typeof BrandRequest>) => adminFetch('/api/admin/brands', { method: 'POST', body })

export const updateBrand = (id: string, body: In<typeof BrandRequest>) =>
  adminFetch(`/api/admin/brands/${id}`, { method: 'PUT', body })

export const setBrandHidden = (id: string, hidden: boolean) =>
  adminFetch(`/api/admin/brands/${id}/${hidden ? 'hide' : 'unhide'}`, { method: 'POST' })

export const uploadBrandLogo = (id: string, file: File) =>
  adminFetch(`/api/admin/brands/${id}/logo`, { method: 'PUT', body: fileBody(file) })

export const removeBrandLogo = (id: string) => adminFetch(`/api/admin/brands/${id}/logo`, { method: 'DELETE' })

// Categories

export const listCategories = async () => AdminCategoryList.parse(await adminFetch('/api/admin/categories')).items

export const createCategory = (body: In<typeof CreateCategoryRequest>) =>
  adminFetch('/api/admin/categories', { method: 'POST', body })

export const updateCategory = (id: string, body: In<typeof UpdateCategoryRequest>) =>
  adminFetch(`/api/admin/categories/${id}`, { method: 'PUT', body })

export const setCategoryHidden = (id: string, hidden: boolean) =>
  adminFetch(`/api/admin/categories/${id}/${hidden ? 'hide' : 'unhide'}`, { method: 'POST' })

export const deleteCategory = (id: string) => adminFetch(`/api/admin/categories/${id}`, { method: 'DELETE' })

// Commitment types

export const listCommitmentTypes = async () =>
  CommitmentTypeList.parse(await adminFetch('/api/admin/commitment-types')).items

export const createCommitmentType = async (body: In<typeof CommitmentTypeRequest>) =>
  CommitmentType.parse(await adminFetch('/api/admin/commitment-types', { method: 'POST', body }))

export const updateCommitmentType = async (id: string, body: In<typeof CommitmentTypeRequest>) =>
  CommitmentType.parse(await adminFetch(`/api/admin/commitment-types/${id}`, { method: 'PUT', body }))

// Products

export const listProducts = async () => AdminProductList.parse(await adminFetch('/api/admin/products')).items

export const createProduct = async (body: Draft) =>
  AdminProduct.parse(await adminFetch('/api/admin/products', { method: 'POST', body }))

export const getProduct = async (id: string) => AdminProductDetail.parse(await adminFetch(`/api/admin/products/${id}`))

export const updateProduct = (id: string, body: Draft) =>
  adminFetch(`/api/admin/products/${id}`, { method: 'PUT', body })

export const setProductStatus = (id: string, status: ProductStatus) =>
  adminFetch(`/api/admin/products/${id}/status`, { method: 'PUT', body: { status } })

export const setProductPolicies = (id: string, pageIds: string[]) =>
  adminFetch(`/api/admin/products/${id}/policies`, { method: 'PUT', body: { pageIds } })

export const listPolicyPages = async () =>
  PolicyPageOptionList.parse(await adminFetch('/api/admin/products/policy-pages')).items

/** Creates the variant when `variantId` is empty, else updates it. */
export const saveVariant = async (productId: string, variantId: string, body: Draft) =>
  AdminVariant.parse(
    await adminFetch(
      variantId
        ? `/api/admin/products/${productId}/variants/${variantId}`
        : `/api/admin/products/${productId}/variants`,
      { method: variantId ? 'PUT' : 'POST', body },
    ),
  )

// Product images

const images = (productId: string) => `/api/admin/products/${productId}/images`

export const listProductImages = async (productId: string) =>
  AdminProductImageList.parse(await adminFetch(images(productId))).items

export const uploadProductImage = async (productId: string, file: File) =>
  AdminProductImage.parse(await adminFetch(images(productId), { method: 'POST', body: fileBody(file) }))

export const updateProductImage = async (
  productId: string,
  imageId: string,
  body: In<typeof UpdateProductImageRequest>,
) => AdminProductImage.parse(await adminFetch(`${images(productId)}/${imageId}`, { method: 'PUT', body }))

export const deleteProductImage = (productId: string, imageId: string) =>
  adminFetch(`${images(productId)}/${imageId}`, { method: 'DELETE' })

export const reorderProductImages = (productId: string, imageIds: string[]) =>
  adminFetch(`${images(productId)}/order`, { method: 'PUT', body: { imageIds } })

/** Bulk upload: the API finds the variant from the file name's SKU. */
export const uploadImageBySku = async (file: File) =>
  BulkImageResult.parse(await adminFetch('/api/admin/images/by-sku', { method: 'POST', body: fileBody(file) }))

// Product documents (private, ADR 0005)

const documents = (productId: string) => `/api/admin/products/${productId}/documents`

export const listProductDocuments = async (productId: string) =>
  AdminProductDocumentList.parse(await adminFetch(documents(productId))).items

export const uploadProductDocument = async (productId: string, file: File) =>
  AdminProductDocument.parse(await adminFetch(documents(productId), { method: 'POST', body: fileBody(file) }))

/** A new expiring signed URL; each one is audited. */
export const productDocumentUrl = async (productId: string, documentId: string) =>
  DocumentUrl.parse(await adminFetch(`${documents(productId)}/${documentId}/url`, { method: 'POST' })).url

export const deleteProductDocument = (productId: string, documentId: string) =>
  adminFetch(`${documents(productId)}/${documentId}`, { method: 'DELETE' })

// Product commitments (ADR 0005)

const commitments = (productId: string) => `/api/admin/products/${productId}/commitments`

export const listProductCommitments = async (productId: string) =>
  AdminCommitmentList.parse(await adminFetch(commitments(productId))).items

export const createProductCommitment = async (productId: string, body: In<typeof CommitmentRequest>) =>
  AdminCommitment.parse(await adminFetch(commitments(productId), { method: 'POST', body }))

export const updateProductCommitment = async (
  productId: string,
  commitmentId: string,
  body: In<typeof CommitmentRequest>,
) => AdminCommitment.parse(await adminFetch(`${commitments(productId)}/${commitmentId}`, { method: 'PUT', body }))

export const deleteProductCommitment = (productId: string, commitmentId: string) =>
  adminFetch(`${commitments(productId)}/${commitmentId}`, { method: 'DELETE' })

// Excel import

/** Template built from current brands, categories and schemas. */
export const downloadImportTemplate = async () =>
  (await adminFetch('/api/admin/import/template', { responseType: 'blob' })) as Blob

export const previewImport = async (file: File) =>
  ImportPreview.parse(await adminFetch('/api/admin/import/preview', { method: 'POST', body: fileBody(file) }))

/** Resends the same file; the API rechecks from scratch and writes only if the whole file is valid. */
export const commitImport = async (file: File) =>
  ImportResult.parse(await adminFetch('/api/admin/import/commit', { method: 'POST', body: fileBody(file) }))

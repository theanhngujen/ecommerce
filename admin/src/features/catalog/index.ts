// Catalog: products, brands, categories, attributes, commitments, images, Excel import.
export { catalogRoutes } from './routes.ts'
export { default as ProductStatusBadge } from './components/ProductStatusBadge.vue'
export { PRODUCT_STATUS_LABELS } from './productDraft.ts'
// Reads other features need (stock filters by brand, pre-orders pick a product and its variants, vouchers limit to
// brands and categories).
export { getProduct, listBrands, listCategories, listProducts } from './api.ts'

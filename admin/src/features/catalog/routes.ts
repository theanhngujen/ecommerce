import type { RouteRecordRaw } from 'vue-router'

const EDIT_OR_PRICE = ['catalog.edit', 'price.edit'] as const

export const catalogRoutes: RouteRecordRaw[] = [
  { path: '/admin/products', component: () => import('./pages/ProductsPage.vue'), meta: { permission: EDIT_OR_PRICE } },
  {
    path: '/admin/products/:id',
    component: () => import('./pages/ProductDetailPage.vue'),
    meta: { permission: EDIT_OR_PRICE },
  },
  { path: '/admin/brands', component: () => import('./pages/BrandsPage.vue'), meta: { permission: 'catalog.edit' } },
  {
    path: '/admin/categories',
    component: () => import('./pages/CategoriesPage.vue'),
    meta: { permission: 'catalog.edit' },
  },
  {
    path: '/admin/attribute-schemas',
    component: () => import('./pages/AttributeSchemasPage.vue'),
    meta: { permission: 'catalog.edit' },
  },
  {
    path: '/admin/commitment-types',
    component: () => import('./pages/CommitmentTypesPage.vue'),
    meta: { permission: 'commitment.edit' },
  },
  {
    path: '/admin/bulk-images',
    component: () => import('./pages/BulkImagesPage.vue'),
    meta: { permission: 'media.upload' },
  },
  { path: '/admin/import', component: () => import('./pages/ImportPage.vue'), meta: { permission: 'catalog.edit' } },
]

<script setup lang="ts">
import type { AdminProduct, AdminProductList, FieldError, PreorderCampaignUpdate } from '@ecommerce/shared'
import { apiErrorMessage, apiFieldErrors } from '@ecommerce/web-kit'
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { getProduct, listProducts } from '@/features/catalog/index.ts'
import { createCampaign } from '../api.ts'
import PreorderCampaignForm from '../components/PreorderCampaignForm.vue'

const router = useRouter()
const error = ref<string | null>(null)
const errors = ref<FieldError[]>([])
const busy = ref(false)
const products = ref<AdminProductList['items']>([])
const productId = ref('')
const product = ref<AdminProduct | null>(null)

// Only published products can get a campaign.
try {
  const list = await listProducts()
  products.value = list.filter((p) => p.status === 'published').sort((a, b) => a.name.localeCompare(b.name))
} catch (err) {
  error.value = apiErrorMessage(err)
}

watch(productId, async (id) => {
  product.value = null
  errors.value = []
  if (!id) return
  try {
    product.value = await getProduct(id)
  } catch (err) {
    error.value = apiErrorMessage(err)
  }
})

async function create(body: PreorderCampaignUpdate) {
  busy.value = true
  error.value = null
  try {
    const campaign = await createCampaign({ ...body, productId: productId.value })
    await router.push(`/admin/preorders/${campaign.id}`)
  } catch (err) {
    errors.value = apiFieldErrors(err)
    error.value = apiErrorMessage(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">Mở đợt đặt trước</h1>
        <p class="admin-page-desc">
          Chỉ mở khi đã kiểm tra được khả năng cung ứng. Mức cọc và số ngày trả phần còn lại bị khóa khi đợt có đơn đầu
          tiên.
        </p>
      </div>
      <RouterLink to="/admin/preorders" class="btn btn-secondary btn-sm">‹ Danh sách đợt</RouterLink>
    </div>

    <div v-if="error" class="admin-alert admin-alert-danger" role="alert">
      <span>{{ error }}</span>
    </div>

    <div class="admin-panel" style="padding: 16px 20px">
      <div class="form-group">
        <label class="form-label" for="preorder-product">Sản phẩm (đã xuất bản) *</label>
        <select id="preorder-product" v-model="productId" class="form-input">
          <option value="">— Chọn sản phẩm —</option>
          <option v-for="p in products" :key="p.id" :value="p.id">{{ p.name }} · {{ p.brand.name }}</option>
        </select>
      </div>
      <PreorderCampaignForm
        v-if="product"
        :key="product.id"
        :product="product"
        :busy="busy"
        :errors="errors"
        submit-label="Mở đợt"
        @submit="create"
        @cancel="router.push('/admin/preorders')"
      />
    </div>
  </div>
</template>

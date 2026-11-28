<script setup lang="ts">
import type { FieldError, VoucherCreate } from '@ecommerce/shared'
import { apiErrorMessage, apiFieldErrors } from '@ecommerce/web-kit'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { createVoucher } from '../api.ts'
import VoucherForm from '../components/VoucherForm.vue'

const router = useRouter()

const error = ref<string | null>(null)
const errors = ref<FieldError[]>([])
const busy = ref(false)

async function create(body: Partial<VoucherCreate>) {
  busy.value = true
  error.value = null
  try {
    const voucher = await createVoucher(body)
    await router.push(`/admin/vouchers/${voucher.id}`)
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
        <h1 class="admin-page-title">Tạo mã giảm giá</h1>
        <p class="admin-page-desc">
          Khi mã có lượt dùng đầu tiên, loại, mức giảm, đơn tối thiểu, phạm vi và thời điểm bắt đầu bị khóa. Mã không
          xóa được, chỉ tắt được.
        </p>
      </div>
      <RouterLink to="/admin/vouchers" class="btn btn-secondary btn-sm">‹ Danh sách mã</RouterLink>
    </div>

    <div v-if="error" class="admin-alert admin-alert-danger" role="alert">
      <span>{{ error }}</span>
    </div>

    <div class="admin-panel" style="padding: 16px 20px">
      <VoucherForm
        :busy="busy"
        :errors="errors"
        submit-label="Tạo mã"
        @submit="create"
        @cancel="router.push('/admin/vouchers')"
      />
    </div>
  </div>
</template>

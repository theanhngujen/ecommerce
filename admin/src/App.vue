<script setup lang="ts">
import { apiErrorMessage } from '@ecommerce/web-kit'
import { onErrorCaptured, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AdminLayout from './app/AdminLayout.vue'
import PageView from './shared/PageView.vue'

const route = useRoute()

// A page that fails while loading (404 product, API down) shows the error inside the layout, where Nuxt showed its
// error page; the next navigation clears it.
const pageError = ref<string | null>(null)
onErrorCaptured((error) => {
  pageError.value = apiErrorMessage(error)
  console.error(error)
  return false
})
watch(
  () => route.path,
  () => (pageError.value = null),
)
</script>

<template>
  <RouterView v-if="route.meta.layout === false" />
  <AdminLayout v-else>
    <div v-if="pageError" class="admin-alert admin-alert-danger" role="alert" data-testid="page-error">
      <span>Không tải được trang: {{ pageError }}</span>
    </div>
    <PageView v-else :depth="0" />
  </AdminLayout>
</template>

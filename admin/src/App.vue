<script setup lang="ts">
import { apiErrorMessage } from '@ecommerce/web-kit'
import { onErrorCaptured, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AdminLayout from './app/AdminLayout.vue'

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

<!--
  Like NuxtPage: pages may `await` in <script setup> (Suspense), and a param change (/admin/products/1 -> /2) remounts
  the page (key = path, query excluded).
-->
<template>
  <RouterView v-if="route.meta.layout === false" />
  <AdminLayout v-else>
    <div v-if="pageError" class="admin-alert admin-alert-danger" role="alert" data-testid="page-error">
      <span>Không tải được trang: {{ pageError }}</span>
    </div>
    <RouterView v-else v-slot="{ Component }">
      <Suspense>
        <component :is="Component" :key="route.path" />
      </Suspense>
    </RouterView>
  </AdminLayout>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import AdminLayout from './app/AdminLayout.vue'

const route = useRoute()
</script>

<template>
  <RouterView v-if="route.meta.layout === false" />
  <AdminLayout v-else>
    <RouterView />
  </AdminLayout>
</template>

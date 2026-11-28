<script setup lang="ts">
import { pageKey } from './pageKey.ts'

/**
 * The page outlet at nesting `depth`, like NuxtPage: pages may `await` in <script setup> (Suspense), and the key
 * follows `pageKey`.
 */
defineProps<{ depth: number }>()
</script>

<template>
  <RouterView v-slot="{ Component, route }">
    <Suspense>
      <component :is="Component" :key="pageKey(route, depth)" />
    </Suspense>
  </RouterView>
</template>

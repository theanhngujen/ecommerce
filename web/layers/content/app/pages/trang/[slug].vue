<script setup lang="ts">
const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { data, error } = await useContentPage(slug.value)

if (error.value) throwPageError(error.value, 'trang')

const html = computed(() => (data.value ? renderMarkdown(data.value.body) : ''))
const publishedOn = computed(() => (data.value ? formatDate(data.value.publishedAt) : ''))
useSeo({
  title: () => data.value?.title ?? '',
  description: () => (data.value ? excerpt(markdownText(data.value.body)) || data.value.title : ''),
  canonicalPath: () => `/trang/${slug.value}`,
})
</script>

<template>
  <main v-if="data" class="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
    <h1>{{ data.title }}</h1>
    <p class="mt-3 text-sm text-muted-foreground">Phiên bản {{ data.version }}, cập nhật {{ publishedOn }}</p>
    <!-- renderMarkdown already escaped HTML in the content -->
    <article class="prose-content mt-10 border-t border-border pt-10" v-html="html" />
  </main>
</template>

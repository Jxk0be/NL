<script setup lang="ts">
import PageHeader from '@/components/layout/PageHeader.vue'
import { onMounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { guideVideos } from '@/content/guides'

/** Public: the league's how-to videos. preload="none" so nothing downloads until someone presses play. */
const route = useRoute()
// Discord links point at /guides#match-day; the page may mount after the router tried to scroll.
onMounted(async () => {
  if (!route.hash) return
  await nextTick()
  document.getElementById(decodeURIComponent(route.hash.slice(1)))?.scrollIntoView({ block: 'start' })
})
</script>

<template>
  <div>
    <PageHeader eyebrow="Help" title="How-to videos" description="Short videos that walk you through the league: making a team and playing your matches." />
    <div class="px-4 py-6 sm:px-6">
      <ul class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <li
          v-for="v in guideVideos"
          :id="v.id"
          :key="v.id"
          class="chamfer relative flex min-w-0 scroll-mt-24 flex-col border border-line bg-surface [--chamfer-line:var(--color-line)]"
        >
          <video
            class="aspect-video w-full bg-bg"
            controls
            playsinline
            preload="none"
            :poster="v.poster"
            :aria-label="v.title"
          >
            <source :src="v.src" type="video/mp4" />
            <a class="link" :href="v.src">Download the video</a>
          </video>
          <div class="flex flex-col gap-3 p-4 sm:p-5">
            <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 class="font-heading text-2xl text-text">{{ v.title }}</h2>
              <span class="tnum text-sm text-muted">{{ v.length }}</span>
            </div>
            <p class="eyebrow-line text-muted">{{ v.who }}</p>
            <p class="text-sm text-muted">{{ v.description }}</p>
            <ol class="flex list-decimal flex-col gap-1 pl-5 text-sm text-text marker:text-accent">
              <li v-for="s in v.steps" :key="s">{{ s }}</li>
            </ol>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

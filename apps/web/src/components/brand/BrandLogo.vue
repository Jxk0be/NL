<script setup lang="ts">
import { computed } from 'vue'
import logoLarge from '@/assets/brand/logo-960.webp'
import logoSmall from '@/assets/brand/logo-480.webp'
import emblem from '@/assets/brand/emblem-192.webp'
import emblemLarge from '@/assets/brand/emblem.png'
import { site } from '@/config/site'

/**
 * The RL logo (the purple and silver R emblem). Variants:
 *  - full:   the artwork with the league name set under it on one line (login, footer). `size` is
 *            the artwork's height; the name adds about a fifth below it.
 *  - lockup: the emblem beside the name on one line (header and menus; default)
 * The name (Dec 21, 2026, replacing HSL's stacked, tracked-out caps): "Rift" in heavy, slightly wide
 * Archivo, "League" lighter and narrower beside it, sentence case, one baseline.
 *  - emblem: the face alone
 * The logo never animates. Files come from scripts/render-brand.py.
 */
const props = withDefaults(
  defineProps<{
    /** Height in px (of the artwork for `full`). */
    size?: number
    variant?: 'full' | 'lockup' | 'emblem'
    /** Decorative when the league name is also given as text nearby (e.g. a labeled link). */
    decorative?: boolean
  }>(),
  { size: 36, variant: 'lockup' },
)

/** Width / height of the trimmed artwork (logo-960.webp). */
const ART_RATIO = 1891 / 2000
const artWidth = computed(() => Math.round(props.size * ART_RATIO))
// 480px tall covers anything up to 240px at 2x; bigger uses the 960px file.
const artSrc = computed(() => (props.size * 2 <= 480 ? logoSmall : logoLarge))
const emblemSrc = computed(() => (props.size * 2 <= 192 ? emblem : emblemLarge))
const nameSize = computed(() => Math.max(14, Math.round(props.size * 0.16)))
</script>

<template>
  <span
    v-if="variant === 'full'"
    class="inline-flex shrink-0 flex-col items-center select-none"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : site.name"
    :aria-hidden="decorative || undefined"
  >
    <img :src="artSrc" :width="artWidth" :height="size" alt="" draggable="false" decoding="async" />
    <span class="brand-name mt-[0.35em]" :style="{ fontSize: `${nameSize}px` }">
      <span class="brand-rift">{{ site.wordmark[0] }}</span><span class="brand-league">{{ site.wordmark[1] }}</span>
    </span>
  </span>
  <span v-else class="inline-flex shrink-0 items-center select-none" :class="variant === 'lockup' ? 'gap-2' : ''" :aria-hidden="decorative || undefined">
    <img
      :src="emblemSrc"
      :width="size"
      :height="size"
      :alt="decorative || variant === 'lockup' ? '' : site.name"
      class="shrink-0"
      draggable="false"
      decoding="async"
    />
    <span v-if="variant === 'lockup'" class="brand-name" :style="{ fontSize: `${Math.round(size * 0.5)}px` }">
      <span class="brand-rift">{{ site.wordmark[0] }}</span><span class="brand-league">{{ site.wordmark[1] }}</span>
    </span>
    <span v-if="variant === 'lockup' && !decorative" class="sr-only">{{ site.name }}</span>
  </span>
</template>

<style scoped>
.brand-name {
  display: inline-flex;
  align-items: baseline;
  gap: 0.26em;
  font-family: var(--font-display);
  line-height: 1;
  white-space: nowrap;
}
.brand-rift {
  color: var(--color-text);
  font-weight: 860;
  font-stretch: 112%;
  letter-spacing: -0.035em;
}
.brand-league {
  color: var(--color-accent-strong);
  font-weight: 460;
  font-stretch: 100%;
  letter-spacing: -0.01em;
}
</style>

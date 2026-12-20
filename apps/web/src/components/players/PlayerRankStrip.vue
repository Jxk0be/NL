<script setup lang="ts">
/**
 * The strip along the bottom of the player header: stat blocks side by side (equal widths on
 * phones), today just the player's level. It carries its own dark wash, because the calling card
 * behind it is brightest on the right.
 */
</script>

<template>
  <div class="border-t border-line-strong/60 bg-bg/80">
    <div class="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 *:min-w-0 *:flex-1 sm:gap-10 sm:px-6 sm:*:flex-none">
      <slot />
    </div>
  </div>
</template>

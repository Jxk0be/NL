<script setup lang="ts">
import BrandLogo from '@/components/brand/BrandLogo.vue'
import UiButton from '@/components/ui/UiButton.vue'
import PlayoffsButton from './PlayoffsButton.vue'
import SiteSearch from './SiteSearch.vue'
import UserMenu from './UserMenu.vue'
import { site } from '@/config/site'
</script>

<template>
  <header class="site-header sticky top-0 z-30 print:hidden">
    <div class="mx-auto flex h-topbar max-w-7xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
      <RouterLink to="/" class="ring-focus shrink-0 py-1" :aria-label="`${site.name} home`">
        <BrandLogo :size="34" decorative />
      </RouterLink>
      <span class="ml-3 hidden h-7 w-px bg-line-strong sm:block" aria-hidden="true" />
      <nav aria-label="Main" class="ml-1 hidden self-stretch sm:flex">
        <ul class="flex items-stretch">
          <li class="flex">
            <RouterLink to="/" class="public-link">Home</RouterLink>
          </li>
          <li class="flex">
            <RouterLink to="/rules" class="public-link">Rules</RouterLink>
          </li>
        </ul>
      </nav>
      <div class="ml-auto flex items-center gap-2">
        <PlayoffsButton />
        <SiteSearch />
        <span class="hidden sm:block">
          <UiButton :href="site.discordInviteUrl" variant="secondary" size="sm">Join Discord</UiButton>
        </span>
        <UserMenu />
      </div>
    </div>
  </header>
</template>

<style scoped>
/* Same bar as AppHeader. */
.site-header {
  background: linear-gradient(180deg, rgb(16 11 23 / 0.97), rgb(11 9 14 / 0.97));
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--color-line);
}
.site-header::after {
  content: '';
  position: absolute;
  inset: auto 0 -1px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgb(178 107 255 / 0.45) 30%, rgb(178 107 255 / 0.45) 70%, transparent);
  pointer-events: none;
}
.public-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 0 0.8rem;
  font-family: var(--font-display);
  font-weight: 620;
  font-stretch: 104%;
  font-size: 0.9375rem;
  color: var(--color-muted);
}
.public-link:hover,
.public-link.router-link-exact-active {
  color: var(--color-text);
}
.public-link:focus-visible {
  outline-offset: -6px;
}
.public-link.router-link-exact-active::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0.8rem;
  z-index: 1;
  width: 1.5rem;
  height: 3px;
  background: var(--color-accent);
}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandLogo from '@/components/brand/BrandLogo.vue'
import UiButton from '@/components/ui/UiButton.vue'
import NavMenu from './NavMenu.vue'
import NotificationBell from './NotificationBell.vue'
import PlayoffsButton from './PlayoffsButton.vue'
import SiteSearch from './SiteSearch.vue'
import UserMenu from './UserMenu.vue'
import { headerLinks, navGroups, site } from '@/config/site'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { isNavActive } from './navIcons'

/**
 * The app header: logo left (it's the Home link), main nav centered (lg and up: a few direct links,
 * then one menu per category), account right. Below lg the nav lives in the phone tab bar and the More sheet, so the header shows only the
 * logo and the account.
 */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const links = computed(() => headerLinks.filter((i) => !i.auth || auth.isSignedIn))
/** The label of the open category: one at a time. */
const openMenu = ref<string | null>(null)
watch(() => route.fullPath, () => (openMenu.value = null))

async function login() {
  try {
    await auth.signInWithDiscord(router.currentRoute.value.fullPath)
  } catch {
    toast.error('Could not start Discord login. Please try again.')
  }
}
</script>

<template>
  <header class="site-header sticky top-0 z-30 print:hidden">
    <div class="mx-auto flex h-topbar max-w-[90rem] items-center gap-5 px-4 sm:px-6">
      <RouterLink to="/" class="ring-focus shrink-0 py-1" :aria-label="`${site.name} home`">
        <BrandLogo :size="34" decorative />
      </RouterLink>
      <span class="hidden h-7 w-px bg-line-strong lg:block" aria-hidden="true" />

      <nav aria-label="Main" class="main-nav hidden min-w-0 flex-1 self-stretch lg:flex">
        <ul class="flex items-stretch">
          <li v-for="item in links" :key="item.to" class="flex">
            <RouterLink
              :to="item.to"
              class="nav-link"
              :class="isNavActive(item.to, route.path) ? 'is-active' : ''"
              :aria-current="isNavActive(item.to, route.path) ? 'page' : undefined"
            >
              {{ item.label }}
            </RouterLink>
          </li>
          <NavMenu
            v-for="group in navGroups"
            :key="group.label"
            :group="group"
            :open="openMenu === group.label"
            @update:open="(v) => (openMenu = v ? group.label : openMenu === group.label ? null : openMenu)"
          />
        </ul>
      </nav>
      <div class="flex-1 lg:hidden" />

      <div class="flex shrink-0 items-center gap-2">
        <!-- Signed-out phones have no room beside "Join the league": it's in the More sheet there. -->
        <span :class="auth.isSignedIn ? 'contents' : 'hidden sm:contents'"><PlayoffsButton /></span>
        <SiteSearch />
        <template v-if="!auth.isSignedIn">
          <span class="hidden sm:block">
            <UiButton variant="ghost" size="sm" @click="login">Sign in</UiButton>
          </span>
          <UiButton :href="site.discordInviteUrl" size="sm">Join the league</UiButton>
        </template>
        <template v-else>
          <NotificationBell />
          <UserMenu />
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
/*
 * Dec 21, 2026 redesign (owner: look nothing like HSL): a violet-black bar, the nav left-aligned
 * beside the logo in sentence case, the active page marked by a short violet tick, and categories
 * that open a full-width panel (NavMenu). A faint violet horizon runs along the bottom edge.
 */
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
.main-nav :deep(.nav-link) {
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 100%;
  padding: 0 0.7rem;
  font-family: var(--font-display);
  font-weight: 620;
  font-stretch: 100%;
  font-size: 0.9375rem;
  letter-spacing: -0.005em;
  color: var(--color-muted);
  transition: color 150ms;
}
.main-nav :deep(.nav-link:hover),
.main-nav :deep(.nav-link.is-open) {
  color: var(--color-text);
}
.main-nav :deep(.nav-link:focus-visible) {
  outline-offset: -6px;
}
/* Active: bone text over a short violet tick on the header's bottom edge. */
.main-nav :deep(.nav-link.is-active) {
  color: var(--color-text);
}
.main-nav :deep(.nav-link.is-active::after),
.main-nav :deep(.nav-link.is-open::after) {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0.7rem;
  right: 0.7rem;
  z-index: 1;
  height: 3px;
  background: var(--color-accent);
}
.main-nav :deep(.nav-link.is-open:not(.is-active)::after) {
  background: var(--color-line-strong);
}
@media (min-width: 80rem) {
  .main-nav :deep(.nav-link) {
    padding: 0 0.95rem;
  }
  .main-nav :deep(.nav-link.is-active::after),
  .main-nav :deep(.nav-link.is-open::after) {
    left: 0.95rem;
    right: 0.95rem;
  }
}
</style>

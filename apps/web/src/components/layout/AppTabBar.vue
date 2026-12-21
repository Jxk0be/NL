<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Crosshair, Menu } from 'lucide-vue-next'
import { tabBarNav } from '@/config/site'
import { useMyNextMatch } from '@/composables/useMatches'
import { useAuthStore } from '@/stores/auth'
import { isNavActive, navIcons } from './navIcons'

/**
 * Phone and tablet tab bar (below lg): Home, Matches, a raised "My match" button (your team's next
 * match, else the schedule), Rosters, More.
 */
defineEmits<{ more: [] }>()
defineProps<{ moreOpen: boolean }>()

const route = useRoute()
const auth = useAuthStore()
const { matchId } = useMyNextMatch()

const left = tabBarNav.slice(0, 2)
const right = tabBarNav.slice(2)
const myMatchTo = computed(() => (auth.isSignedIn && matchId.value ? `/matches/${matchId.value}` : '/matches'))
const myMatchActive = computed(() => Boolean(matchId.value) && route.path === `/matches/${matchId.value}`)
const moreActive = computed(
  () => !myMatchActive.value && !tabBarNav.some((i) => isNavActive(i.to, route.path)),
)
</script>

<template>
  <nav
    aria-label="Main"
    class="tab-bar fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
  >
    <ul class="mx-auto grid max-w-xl grid-cols-5">
      <li v-for="item in left" :key="item.to">
        <RouterLink
          :to="item.to"
          class="tab-link"
          :class="isNavActive(item.to, route.path) && !myMatchActive ? 'is-active' : ''"
          :aria-current="isNavActive(item.to, route.path) && !myMatchActive ? 'page' : undefined"
        >
          <component :is="navIcons[item.icon]" class="size-5" aria-hidden="true" />
          {{ item.label }}
        </RouterLink>
      </li>
      <li>
        <RouterLink
          :to="myMatchTo"
          class="tab-link my-match"
          :class="myMatchActive ? 'is-active' : ''"
          :aria-current="myMatchActive ? 'page' : undefined"
        >
          <span class="grid size-8 place-items-center bg-accent text-on-accent"><Crosshair class="size-5" aria-hidden="true" /></span>
          <span class="whitespace-nowrap">My match</span>
        </RouterLink>
      </li>
      <li v-for="item in right" :key="item.to">
        <RouterLink
          :to="item.to"
          class="tab-link"
          :class="isNavActive(item.to, route.path) ? 'is-active' : ''"
          :aria-current="isNavActive(item.to, route.path) ? 'page' : undefined"
        >
          <component :is="navIcons[item.icon]" class="size-5" aria-hidden="true" />
          {{ item.label }}
        </RouterLink>
      </li>
      <li>
        <button
          type="button"
          class="tab-link w-full"
          :class="moreActive || moreOpen ? 'is-active' : ''"
          aria-haspopup="dialog"
          :aria-expanded="moreOpen"
          @click="$emit('more')"
        >
          <Menu class="size-5" aria-hidden="true" />
          More
        </button>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
/* Dec 21, 2026: violet-black bar, a violet tick over the active tab, "My match" sits in line. */
.tab-bar {
  background: linear-gradient(180deg, rgb(16 11 23 / 0.97), rgb(10 8 13 / 0.98));
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--color-line);
}
.tab-link {
  position: relative;
  display: flex;
  height: var(--spacing-tabbar);
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  font-family: var(--font-display);
  font-size: 0.6875rem;
  font-weight: 620;
  font-stretch: 100%;
  color: var(--color-faint);
}
.tab-link:hover {
  color: var(--color-text);
}
.tab-link:focus-visible {
  outline-offset: -4px;
}
.tab-link.is-active {
  color: var(--color-text);
}
.tab-link.is-active::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 50%;
  width: 1.25rem;
  height: 3px;
  transform: translateX(-50%);
  background: var(--color-accent);
}
.my-match {
  gap: 0.2rem;
  color: var(--color-accent-strong);
}
.my-match > span:first-child {
  clip-path: polygon(0 0, calc(100% - 7px) 0, 100% 7px, 100% 100%, 0 100%);
}
</style>

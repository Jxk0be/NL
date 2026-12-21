<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, useId, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { onClickOutside, onKeyStroke } from '@vueuse/core'
import { ChevronDown } from 'lucide-vue-next'
import type { NavGroup } from '@/config/site'
import { isItemActive, navIcons } from './navIcons'

/**
 * One category in the desktop header: a button that opens a full-width panel under the header (the
 * category's name and one line about it, then its pages in a grid). A mouse opens it by
 * hovering (it closes again on leaving); a click, tap or key press opens it until it's dismissed.
 * The header owns `open`, so only one category is ever open.
 */
const props = defineProps<{ group: NavGroup }>()
const open = defineModel<boolean>('open', { required: true })
const route = useRoute()
const id = useId()
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const panel = useTemplateRef<HTMLElement>('panel')

const active = computed(() => props.group.items.some((i) => isItemActive(i, route.path)))

const OPEN_DELAY_MS = 80
const CLOSE_DELAY_MS = 200
let timer: ReturnType<typeof setTimeout> | undefined
/** Opened by hovering, so leaving closes it. A click pins it. */
let hovering = false

function links(): HTMLElement[] {
  return Array.from(panel.value?.querySelectorAll<HTMLElement>('a') ?? [])
}
async function focusFirst() {
  await nextTick()
  links()[0]?.focus()
}
function close(refocus = false) {
  clearTimeout(timer)
  open.value = false
  if (refocus) trigger.value?.focus()
}

function onEnter(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  clearTimeout(timer)
  if (open.value) return
  timer = setTimeout(() => {
    hovering = true
    open.value = true
  }, OPEN_DELAY_MS)
}
function onLeave(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  clearTimeout(timer)
  if (hovering) timer = setTimeout(() => close(), CLOSE_DELAY_MS)
}
function onClick(e: MouseEvent) {
  clearTimeout(timer)
  // Clicking a menu that hovering just opened keeps it open instead of closing it again.
  if (open.value && !hovering) return close()
  hovering = false
  open.value = true
  // `detail` is 0 for a key press: move on to the links.
  if (e.detail === 0) void focusFirst()
}
function onTriggerDown() {
  clearTimeout(timer)
  hovering = false
  open.value = true
  void focusFirst()
}
function onPanelKey(e: KeyboardEvent) {
  const items = links()
  const i = items.indexOf(document.activeElement as HTMLElement)
  if (e.key === 'ArrowDown') items[(i + 1) % items.length]?.focus()
  else if (e.key === 'ArrowUp') items[(i - 1 + items.length) % items.length]?.focus()
  else if (e.key === 'Home') items[0]?.focus()
  else if (e.key === 'End') items[items.length - 1]?.focus()
  else return
  e.preventDefault()
}
/** Tabbing out of the category closes it. */
function onFocusOut(e: FocusEvent) {
  const to = e.relatedTarget as Node | null
  if (open.value && to && !root.value?.contains(to)) close()
}

watch(open, (v) => {
  if (!v) hovering = false
})
onClickOutside(root, () => open.value && close())
onKeyStroke('Escape', () => open.value && close(root.value?.contains(document.activeElement)))
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <li ref="root" class="flex" @pointerenter="onEnter" @pointerleave="onLeave" @focusout="onFocusOut">
    <button
      ref="trigger"
      type="button"
      class="nav-link gap-1"
      :class="[active ? 'is-active' : '', open ? 'is-open' : '']"
      :aria-expanded="open"
      :aria-controls="`${id}-panel`"
      @click="onClick"
      @keydown.down.prevent="onTriggerDown"
    >
      {{ group.label }}
      <ChevronDown class="size-3.5 opacity-70 transition-transform" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
    </button>
    <!-- Positioned against the sticky header, so it spans the whole width. -->
    <div
      v-show="open"
      :id="`${id}-panel`"
      ref="panel"
      class="nav-panel absolute inset-x-0 top-full z-40 border-b border-line-strong shadow-pop"
      @keydown="onPanelKey"
    >
      <div class="mx-auto grid max-w-[90rem] grid-cols-[16rem_1fr] gap-10 px-6 py-7">
        <div class="border-r border-line pr-8">
          <p class="font-heading text-3xl text-text">{{ group.label }}</p>
          <p class="mt-2 text-sm leading-relaxed text-muted">{{ group.blurb }}</p>
        </div>
        <ul :aria-label="group.label" class="grid max-w-[60rem] content-start grid-cols-3 gap-x-4 gap-y-1">
          <li v-for="item in group.items" :key="item.to">
            <RouterLink
              :to="item.to"
              class="nav-item group relative flex items-start gap-3 px-3 py-3 focus-visible:outline-offset-[-2px]"
              :class="isItemActive(item, route.path) ? 'is-current' : ''"
              :aria-current="isItemActive(item, route.path) ? 'page' : undefined"
              @click="close()"
            >
              <span class="grid size-9 shrink-0 place-items-center border border-line bg-surface-2 transition-colors group-hover:border-accent-dim group-hover:text-accent-strong" :class="isItemActive(item, route.path) ? 'border-accent-dim text-accent-strong' : 'text-muted'">
                <component :is="navIcons[item.icon]" class="size-4" aria-hidden="true" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block font-heading text-[0.9375rem] text-text">{{ item.label }}</span>
                <span class="mt-0.5 block text-xs leading-snug text-muted">{{ item.hint }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </div>
  </li>
</template>

<style scoped>
.nav-panel {
  background: linear-gradient(180deg, #120d19, #0e0b13);
}
.nav-item:hover,
.nav-item:focus-visible {
  background: var(--color-surface-2);
}
/* The page you're on: a violet bar down its left edge. */
.nav-item.is-current::before {
  content: '';
  position: absolute;
  inset: 0.75rem auto 0.75rem 0;
  width: 2px;
  background: var(--color-accent);
}
</style>

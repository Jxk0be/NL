import type { Embed } from './discord.ts'

// The RL violet (--color-accent on the site).
export const BRAND_COLOR = 0xb26bff
export const HAL_WIN = 0x4fb07c
export const HAL_LOSS = 0xf2785c

const FOOTER = { text: 'Rift League' }

/** A league-styled embed: violet color bar, league footer, timestamp. */
export function halEmbed(e: Omit<Embed, 'footer' | 'color'> & { color?: number }, now = new Date()): Embed {
  return {
    color: BRAND_COLOR,
    timestamp: now.toISOString(),
    footer: FOOTER,
    ...e,
  }
}

/** Short ephemeral notice as an embed (used for errors and confirmations). */
export function noticeEmbed(description: string, tone: 'info' | 'success' | 'error' = 'info'): Embed {
  return halEmbed({
    description,
    color: tone === 'error' ? HAL_LOSS : tone === 'success' ? HAL_WIN : BRAND_COLOR,
  })
}

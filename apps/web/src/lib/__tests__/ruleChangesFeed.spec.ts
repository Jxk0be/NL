import { describe, expect, it } from 'vitest'
import bundled from '../../../../../rules/rulebook.md?raw'
import { parseRulebook } from '../rulebook'
import { ruleChangeLines, ruleChangesFeed } from '../ruleChangesFeed'

const sample = `# RL Rulebook

Effective: November 20, 2026

Recent changes:

- **Dec 3, 2026** Rule 4.2 is new.
- **Dec 1, 2026** A long entry that
  wraps onto a second line (3.13).
- <!-- TODO(owner): a private note -->

## 1. General

- **1.1** Not a change.
`

describe('ruleChangeLines', () => {
  it('takes only the bullets under Recent changes, joining wrapped lines', () => {
    expect(ruleChangeLines(sample)).toEqual([
      '**Dec 3, 2026** Rule 4.2 is new.',
      '**Dec 1, 2026** A long entry that wraps onto a second line (3.13).',
    ])
  })

  it('is empty without a Recent changes list', () => {
    expect(ruleChangeLines('# Title\n\n## 1. General\n\n- **1.1** x')).toEqual([])
  })

  it('matches the Rules page for the real rulebook', () => {
    const feed = ruleChangesFeed(bundled)
    expect(feed.version).toBe(1)
    expect(feed.changes.length).toBe(parseRulebook(bundled).changes.length)
    expect(feed.changes.length).toBeGreaterThan(0)
  })
})

import { assertEquals } from 'jsr:@std/assert@1'
import { lfgModal, lfgPostMessage, modalValues } from './lfg_messages.ts'
import { COMMANDS } from './commands.ts'

const post = {
  userId: 'u1',
  discordId: '42',
  activisionId: 'Kairo#1234567',
  discordUsername: 'kairo',
  platform: 'playstation',
  role: 'SMG',
  availability: 'Weeknights',
  note: 'Ex-Challengers',
}

Deno.test('lfg post shows the player, never pings, and has the invite button', () => {
  const msg = lfgPostMessage(post, 'https://hsl.example')
  assertEquals(msg.allowed_mentions, { parse: [] })
  // The plain name comes first: a non-pinging mention can show as @unknown-user.
  assertEquals(msg.content, '**kairo** (<@42>) is looking for a team')
  assertEquals(msg.embeds![0]!.title, 'Kairo#1234567')
  assertEquals(msg.embeds![0]!.fields![0], { name: 'Platform', value: 'PlayStation', inline: true })
  // deno-lint-ignore no-explicit-any
  assertEquals((msg.components![0] as any).components[0].custom_id, 'lfg:invite:u1')
})

Deno.test('the modal has at most 5 fields, a role dropdown, and prefills when editing', () => {
  const m = lfgModal({ role: 'AR', availability: null, note: 'hi' })
  assertEquals(m.components.length <= 5, true)
  // deno-lint-ignore no-explicit-any
  const role = m.components[0]!.component as any
  assertEquals(role.type, 3)
  assertEquals(role.options.map((o: { value: string }) => o.value), ['any', 'AR', 'SMG', 'Flex'])
  assertEquals(role.options.find((o: { default: boolean }) => o.default).value, 'AR')
  // deno-lint-ignore no-explicit-any
  assertEquals('value' in (m.components[1]!.component as any), false)
  // deno-lint-ignore no-explicit-any
  assertEquals((m.components[2]!.component as any).value, 'hi')
})

Deno.test('a new post defaults the dropdown to Any role', () => {
  // deno-lint-ignore no-explicit-any
  const role = lfgModal(null).components[0]!.component as any
  assertEquals(role.options.find((o: { default: boolean }) => o.default).value, 'any')
})

Deno.test('modal values are read from labels and older action rows', () => {
  assertEquals(
    modalValues([
      { type: 18, component: { type: 3, custom_id: 'role', values: ['Flex'] } },
      { type: 18, component: { type: 4, custom_id: 'availability', value: 'Weeknights' } },
      { type: 1, components: [{ type: 4, custom_id: 'note', value: '' }] },
    ]),
    { role: 'Flex', availability: 'Weeknights', note: '' },
  )
  assertEquals(modalValues([{ type: 18, component: { type: 3, custom_id: 'role', values: ['any'] } }]), { role: '' })
  assertEquals(modalValues([{ type: 18, component: { type: 3, custom_id: 'role', values: [] } }]), { role: '' })
})

Deno.test('/lfg is registered with post and remove', () => {
  const lfg = COMMANDS.find((c) => c.name === 'lfg')
  // deno-lint-ignore no-explicit-any
  assertEquals((lfg?.options as any[]).map((o) => o.name), ['post', 'remove'])
})

Deno.test('lfg post shows the division only when there is one', () => {
  const plain = lfgPostMessage(post, 'https://hsl.example')
  // deno-lint-ignore no-explicit-any
  const names = (m: any) => m.embeds[0].fields.map((f: { name: string }) => f.name)
  assertEquals(names(plain).includes('Division'), false)
  const tagged = lfgPostMessage({ ...post, division: 'RL Genesis' }, 'https://hsl.example')
  assertEquals(names(tagged).includes('Division'), true)
  // deno-lint-ignore no-explicit-any
  assertEquals((tagged as any).embeds[0].fields.find((f: { name: string }) => f.name === 'Division').value, 'RL Genesis')
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withHandoffPhoneAsk } from '@/lib/messaging/partner-ai-handoff-phone'

const HANDOFF = 'Dạ mẫu này chưa ghi số đo đó ạ. Chị nhắn Zalo shop số 0900000009 để nhân viên đo giúp chị ạ.'
const run = (over: Partial<Parameters<typeof withHandoffPhoneAsk>[0]> = {}, history = { asked: false, inboundWithDigits: [] as string[] }, industry = 'fashion') =>
  withHandoffPhoneAsk({
    partnerId: 'p',
    conversationId: 'c',
    body: HANDOFF,
    rawPayload: { source: 'x', zalo_personal_open: { href: 'https://zalo.me/84900000009' } },
    guidance: 'Zalo 0900000009',
    email: async () => null,
    deps: { history: async () => history, industry: async () => industry },
    ...over,
  })

test('chuyển nhân viên mà chưa có số lẫn email thì xin số ngay', async () => {
  const out = await run()
  assert.match(out.body, /đo giúp chị ạ\.\n\nChị để lại số điện thoại ở đây giúp em, em báo nhân viên gọi lại ạ\.$/)
  assert.equal((out.rawPayload as { order_phone_asked?: boolean }).order_phone_asked, true)
})

test('đã có số, có email, đã xin rồi, có mã đơn, shop khác ngành: giữ nguyên câu', async () => {
  const same = async (out: ReturnType<typeof run>) => assert.equal((await out).body.includes('để lại số điện thoại'), false)
  await same(run({}, { asked: false, inboundWithDigits: ['sđt em 0900000001'.replace('0900', '0912')] }))
  await same(run({ email: async () => 'a@example.com' }))
  await same(run({}, { asked: true, inboundWithDigits: [] }))
  await same(run({}, undefined, 'it'))
  await same(run({ body: 'Dạ em đã báo nhân viên shop về đơn DH9001 ạ.', rawPayload: { source: 'x' } }))
  await same(run({ body: 'Dạ áo có size M và L ạ.', rawPayload: { source: 'x' } }))
  assert.equal((await run({ body: 'Chị cho em xin số điện thoại, nhân viên gọi lại ạ.' })).body, 'Chị cho em xin số điện thoại, nhân viên gọi lại ạ.')
})

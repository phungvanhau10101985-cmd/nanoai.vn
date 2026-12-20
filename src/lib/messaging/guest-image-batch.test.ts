import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildImageBatchReplyBody,
  planGuestImageBatchOutcome,
  type GuestImageBatchCandidate,
  type GuestImageBatchItemForPlan,
} from './guest-image-batch'

const E0425_CANDIDATE: GuestImageBatchCandidate = {
  inventoryId: '0dcc5f72-cb1a-4895-bee4-a4de3e982060',
  name: 'Áo Vest Nam Dệt Kim Co Giãn Phong Cách Hàn Quốc Màu Xanh, Xám',
  sku: 'E0425',
  image_url: 'https://cdn.188.com.vn/13266759587_823790914_4777.jpg',
  product_url: 'https://188.com.vn/products/ao-vest-nam-e0425',
  price_hint: '1.350.000đ',
  score: 1,
}

const OTHER_BAG_CANDIDATE: GuestImageBatchCandidate = {
  inventoryId: '70365aed-1111-4444-8888-111111111111',
  name: 'Túi bucket nữ da mềm đeo chéo — Rượu vang đỏ',
  sku: 'N9756',
  image_url: 'https://cdn.188.com.vn/n9756.jpg',
  product_url: 'https://188.com.vn/products/tui-n9756',
  price_hint: '1.240.000đ',
  score: 1,
}

const NEAR_BAG_CANDIDATE: GuestImageBatchCandidate = {
  inventoryId: 'aaaaaaaa-1111-4444-8888-222222222222',
  name: 'Túi bucket nữ da thật họa tiết cá sấu',
  sku: 'Y5073',
  image_url: 'https://cdn.188.com.vn/y5073.jpg',
  product_url: 'https://188.com.vn/products/tui-y5073',
  price_hint: '1.190.000đ',
  score: 0.78,
}

test('two screenshots matching the same SKU (E0425) trigger direct AI consult instead of empty near_matches', () => {
  const items: GuestImageBatchItemForPlan[] = [
    {
      messageId: 'msg-1',
      productPickCandidates: [],
      autoSelectedTopCandidate: E0425_CANDIDATE,
      paymentVerificationHandled: false,
      aiEnabled: true,
      matchedSource: 'image_sku_match',
      inboundForAi: 'tư vấn\n[Customer product SKU: E0425]',
      imageCaption: 'tư vấn',
    },
    {
      messageId: 'msg-2',
      productPickCandidates: [],
      autoSelectedTopCandidate: E0425_CANDIDATE,
      paymentVerificationHandled: false,
      aiEnabled: true,
      matchedSource: 'image_sku_match',
      inboundForAi: 'tư vấn\n[Customer product SKU: E0425]',
      imageCaption: 'tư vấn',
    },
  ]

  const plan = planGuestImageBatchOutcome(items)
  assert.equal(plan.action, 'direct_ai_consult')
  assert.equal(plan.triggerItem.messageId, 'msg-2')
  assert.equal(plan.matchedCard?.sku, 'E0425')
  assert.equal(plan.totalImages, 2)
  assert.equal(plan.matchedImageCount, 2)
})

test('one SKU-matched image + one angle whose top candidates include the same item also triggers direct AI consult', () => {
  const items: GuestImageBatchItemForPlan[] = [
    {
      messageId: 'msg-1',
      productPickCandidates: [NEAR_BAG_CANDIDATE, E0425_CANDIDATE],
      autoSelectedTopCandidate: null,
      paymentVerificationHandled: false,
      aiEnabled: true,
      matchedSource: null,
    },
    {
      messageId: 'msg-2',
      productPickCandidates: [],
      autoSelectedTopCandidate: E0425_CANDIDATE,
      paymentVerificationHandled: false,
      aiEnabled: true,
      matchedSource: 'image_sku_match',
      inboundForAi: 'tư vấn\n[Customer product SKU: E0425]',
      imageCaption: 'tư vấn',
    },
  ]

  const plan = planGuestImageBatchOutcome(items)
  assert.equal(plan.action, 'direct_ai_consult')
  assert.equal(plan.triggerItem.messageId, 'msg-2')
  assert.equal(plan.matchedCard?.sku, 'E0425')
})

test('one SKU-matched image + one unrelated unmatched image keeps the exact SKU match instead of throwing it away', () => {
  const items: GuestImageBatchItemForPlan[] = [
    {
      messageId: 'msg-1',
      productPickCandidates: [],
      autoSelectedTopCandidate: OTHER_BAG_CANDIDATE,
      paymentVerificationHandled: false,
      aiEnabled: true,
      matchedSource: 'image_sku_match',
    },
    {
      messageId: 'msg-2',
      productPickCandidates: [NEAR_BAG_CANDIDATE],
      autoSelectedTopCandidate: null,
      paymentVerificationHandled: false,
      aiEnabled: true,
      matchedSource: null,
    },
  ]

  const plan = planGuestImageBatchOutcome(items)
  assert.equal(plan.action, 'batch_summary')
  assert.equal(plan.usingNearMatches, false)
  assert.equal(plan.matchedImageCount, 1)
  assert.equal(plan.unmatchedImageCount, 1)
  assert.equal(plan.cards.length, 1)
  assert.equal(plan.cards[0]?.sku, 'N9756')
})

test('two different matched products return matched_products summary with both cards', () => {
  const items: GuestImageBatchItemForPlan[] = [
    {
      messageId: 'msg-1',
      productPickCandidates: [],
      autoSelectedTopCandidate: E0425_CANDIDATE,
      paymentVerificationHandled: false,
      aiEnabled: true,
      matchedSource: 'image_sku_match',
    },
    {
      messageId: 'msg-2',
      productPickCandidates: [],
      autoSelectedTopCandidate: OTHER_BAG_CANDIDATE,
      paymentVerificationHandled: false,
      aiEnabled: true,
      matchedSource: 'image_sku_match',
    },
  ]

  const plan = planGuestImageBatchOutcome(items)
  assert.equal(plan.action, 'batch_summary')
  assert.equal(plan.usingNearMatches, false)
  assert.equal(plan.cards.length, 2)
  assert.deepEqual(
    plan.cards.map((c) => c.sku),
    ['E0425', 'N9756']
  )
})

test('zero matches with zero near-match cards does not claim it is sending closest items', () => {
  const body = buildImageBatchReplyBody({
    uiLocale: 'vi',
    totalImages: 2,
    matchedImageCount: 0,
    cards: [],
    usingNearMatches: true,
  })
  assert.doesNotMatch(body, /gửi các mẫu gần giống nhất/i)
  assert.match(body, /mã sản phẩm/i)
})

test('does not emit automated batch reply when partner AI is disabled', () => {
  const plan = planGuestImageBatchOutcome([
    {
      messageId: 'msg-1',
      productPickCandidates: [],
      autoSelectedTopCandidate: null,
      paymentVerificationHandled: false,
      aiEnabled: false,
    },
    {
      messageId: 'msg-2',
      productPickCandidates: [],
      autoSelectedTopCandidate: null,
      paymentVerificationHandled: false,
      aiEnabled: false,
    },
  ])
  assert.equal(plan.action, 'none')
})

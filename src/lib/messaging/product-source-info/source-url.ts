import { extractPandamallDetail, extractVipomallOfferId, extractVipomallPlatformType } from '@/lib/messaging/listing-import/listing-import-urls'
import { canonical1688OfferPcUrl, listingSourceProductIdKey } from '@/lib/messaging/listing-import/import-source-ids'
import {
  coerceUrlForSourceStock,
  linkEligibleForSourceStockCheck,
} from '@/lib/messaging/source-stock-check/source-stock-urls'

export type ProductSourceLink = { link_default?: string | null; product_url?: string | null; remarketing_id?: string | null }

const VIPOMALL_TAOBAO = 21

/** Mã nguồn đọc từ link: «A…» là 1688, «T…» là Taobao/Tmall. Link không có mã số thì null. */
export function sourceKeyFromUrl(raw: string | null | undefined): string | null {
  const url = String(raw || '').trim()
  if (!url) return null
  const panda = extractPandamallDetail(url)
  if (panda) return /^[1-9]\d{4,}$/.test(panda.itemId) ? `${panda.platform === 'taobao' ? 'T' : 'A'}${panda.itemId}` : null
  if (!linkEligibleForSourceStockCheck(url)) return null
  const vipomall = coerceUrlForSourceStock(url, 'vipomall')
  if (vipomall.error) return null
  const id = extractVipomallOfferId(vipomall.url) || ''
  if (!/^[1-9]\d{4,}$/.test(id)) return null
  return `${extractVipomallPlatformType(vipomall.url) === VIPOMALL_TAOBAO ? 'T' : 'A'}${id}`
}

/** Mã nguồn của sản phẩm trong kho: theo link trước, rồi tới mã sản phẩm «A…», «T…». */
export function productSourceKey(row: ProductSourceLink): string | null {
  const fromLink = sourceKeyFromUrl(row.link_default) ?? sourceKeyFromUrl(row.product_url)
  if (fromLink) return fromLink
  const key = listingSourceProductIdKey(row.remarketing_id)
  // Mã tự đặt kiểu «A123» không phải mã 1688.
  return key && /^[AT][1-9]\d{8,}$/.test(key) ? key : null
}

/**
 * Link trang nguồn của sản phẩm, hoặc null khi sản phẩm không có mã 1688 hay mã Taobao/Tmall:
 * hàng đó không mở Vipomall, PandaMall để đọc thêm.
 */
export function resolveProductSourceUrl(row: ProductSourceLink): string | null {
  const key = productSourceKey(row)
  if (!key) return null
  return key.startsWith('T') ? `https://item.taobao.com/item.htm?id=${key.slice(1)}` : canonical1688OfferPcUrl(key.slice(1))
}

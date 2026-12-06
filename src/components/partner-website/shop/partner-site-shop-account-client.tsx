'use client'

import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, Download, MessageCircle } from 'lucide-react'
import type { WebLocale } from '@/lib/i18n/config'
import { usePartnerSiteGuestSession } from '@/hooks/use-partner-site-guest-session'
import { getPartnerSiteShopCopy, shopPromoErrorMessage } from '@/lib/partner-website/shop/partner-site-shop-copy'
import { shouldRenderPartnerSiteAccountShell } from '@/lib/partner-website/shop/partner-site-account-nav'
import { rememberPartnerSiteMetaCustomer } from '@/lib/partner-website/shop/partner-site-meta-attribution'
import { shouldPartnerSiteShopSkipAuthSync } from '@/lib/partner-website/shop/partner-site-shop-auth-skip-sync'
import { hasPendingPartnerSiteGoogleAuthHandoff } from '@/lib/partner-website/shop/partner-site-google-auth-handoff-client'
import {
  isPartnerSiteAccountTab,
  partnerSiteAccountTabPath,
  partnerSiteNotificationsApiPath,
  partnerSitePersonalizationApiPath,
  type PartnerSiteAccountTab,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import { PartnerSiteAccountHub } from '@/components/partner-website/shop/partner-site-account-hub'
import { PartnerSiteAccountSessionActions } from '@/components/partner-website/shop/partner-site-account-session-actions'
import { PartnerSiteShopAuthPanel } from '@/components/partner-website/shop/partner-site-shop-auth-panel'
import { PartnerSiteShopAddressesClient } from '@/components/partner-website/shop/partner-site-shop-addresses-client'
import { PartnerSiteShopCartClient } from '@/components/partner-website/shop/partner-site-shop-cart-client'
import { PartnerSiteShopOrdersClient } from '@/components/partner-website/shop/partner-site-shop-orders-client'
import type { SiteOrderRow } from '@/lib/partner-website/shop/load-site-orders-for-request'
import type { PartnerSiteLoyaltyStatusView } from '@/lib/partner-website/shop/partner-site-loyalty'
import {
  buildPartnerShopLoginHref,
  getPartnerShopBrowserReturnLocation,
} from '@/lib/partner-website/shop/partner-site-shop-auth-redirect'
import {
  markPartnerShopLoginBounce,
  profileReadNeedsAuth,
} from '@/lib/partner-website/shop/partner-site-shop-auth-loop'
import { PartnerSitePushEnableCard } from '@/components/partner-website/shop/partner-site-push-enable-card'
import { PartnerSiteShopSavedProductsClient } from '@/components/partner-website/shop/partner-site-shop-saved-products-client'
import { PartnerSiteShopLoyaltyClient } from '@/components/partner-website/shop/partner-site-shop-loyalty-client'
import { PartnerSiteShopAffiliateClient } from '@/components/partner-website/shop/partner-site-shop-affiliate-client'
import { usePartnerSiteChatWidget } from '@/components/partner-website/shop/partner-site-chat-widget-provider'
import { usePartnerSiteCustomDomain } from '@/lib/partner-website/shop/partner-site-custom-domain-context'
import { usePartnerPwaInstall } from '@/lib/partner-website/shop/partner-site-pwa-install'
import type {
  PartnerSitePersonalizationProduct,
  PartnerSiteVisitorProfile,
} from '@/lib/partner-website/shop/partner-site-personalization'
import {
  composeDobWithYear,
  parseDobParts,
  parsePartnerShopGender,
  partnerShopBirthYearOptions,
  type PartnerShopGender,
} from '@/lib/partner-website/shop/partner-site-profile-demographics'
import {
  clearPartnerSiteAccountBrowserCache,
  readPartnerSiteAccountBrowserCache,
  writePartnerSiteAccountBrowserCache,
  type PartnerSiteCachedAccountProfile,
  type PartnerSiteCachedWalletVoucher,
} from '@/lib/partner-website/shop/partner-site-account-browser-cache'
import { PW_EL, PW_REGION } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import {
  PartnerSiteShopEmptyState,
  PartnerSiteShopSkeleton,
} from '@/components/partner-website/shop/partner-site-shop-empty-state'

function visitorProfileFromCache(p: PartnerSiteCachedAccountProfile): PartnerSiteVisitorProfile {
  return {
    email: p.email,
    greeting_name: p.greeting_name,
    customer_name: p.customer_name,
    customer_phone: p.customer_phone,
    shipping_address: p.shipping_address,
    gender: p.gender,
    date_of_birth: p.date_of_birth,
    avatar_url: p.avatar_url,
    auth_mode: p.auth_mode,
    utm: {},
  }
}

function walletFromCache(rows: PartnerSiteCachedWalletVoucher[]): WalletVoucher[] {
  return rows.map((v) => ({
    code: v.code,
    name: v.name || v.code,
    description: v.description || '',
    discountType: v.discountType === 'percent' ? 'percent' : 'fixed_amount',
    discountPercent: v.discountPercent ?? null,
    discountAmount: v.discountAmount ?? null,
    maxDiscountAmount: v.maxDiscountAmount ?? null,
    minSubtotal: v.minSubtotal ?? 0,
    expiresAt: v.expiresAt ?? null,
    eligible: v.eligible,
    ineligibleReason: v.ineligibleReason,
  }))
}

type AccountTab = PartnerSiteAccountTab

type WalletVoucher = {
  code: string
  name: string
  description: string
  discountType: 'percent' | 'fixed_amount'
  discountPercent: number | null
  discountAmount: number | null
  maxDiscountAmount: number | null
  minSubtotal: number
  expiresAt: string | null
  eligible?: boolean
  ineligibleReason?: string | null
}

type NotificationItem = {
  id: string
  type: string
  title: string
  body: string
  href: string
  readAt: string | null
  createdAt: string
}

function applyProfileFields(
  next: PartnerSiteVisitorProfile | null,
  setters: {
    setCustomerName: (v: string) => void
    setCustomerPhone: (v: string) => void
    setGender: (v: PartnerShopGender | '') => void
    setDob: (v: string) => void
    setBirthYear: (v: string) => void
    setSavedDobIso: (v: string) => void
    setContactAddress: (v: string) => void
  }
) {
  setters.setCustomerName(next?.customer_name ?? '')
  setters.setCustomerPhone(next?.customer_phone ?? '')
  setters.setGender(parsePartnerShopGender(next?.gender) ?? '')
  const iso = (next?.date_of_birth ?? '').trim().slice(0, 10)
  setters.setDob(iso)
  setters.setSavedDobIso(iso)
  setters.setBirthYear(parseDobParts(iso)?.year ?? '')
  setters.setContactAddress(next?.shipping_address ?? '')
}

type Props = {
  siteSlug: string
  partnerSlug: string
  shopTitle?: string
  locale: WebLocale
  initialTab?: AccountTab
  initialOrdersFilter?: string | null
  initialSavedProducts?: PartnerSitePersonalizationProduct[]
  initialProfile?: PartnerSiteVisitorProfile | null
  initialOrders?: SiteOrderRow[] | null
  initialLoyalty?: PartnerSiteLoyaltyStatusView | null
}

export function PartnerSiteShopAccountClient({
  siteSlug,
  partnerSlug,
  shopTitle,
  locale,
  initialTab = 'overview',
  initialSavedProducts,
  initialOrdersFilter = null,
  initialProfile = null,
  initialOrders = null,
  initialLoyalty = null,
}: Props) {
  const t = getPartnerSiteShopCopy(locale)
  const router = useRouter()
  const customDomain = usePartnerSiteCustomDomain()
  const { ready, authResolved, isAuthenticated, authHeaders, captureFromResponse, clearSession } =
    usePartnerSiteGuestSession(siteSlug)
  const initialDob = (initialProfile?.date_of_birth ?? '').trim().slice(0, 10)
  const [profile, setProfile] = useState<PartnerSiteVisitorProfile | null>(initialProfile)
  const [shopAdminHref, setShopAdminHref] = useState<string | null>(null)
  const [shopInboxHref, setShopInboxHref] = useState<string | null>(null)
  const [customerName, setCustomerName] = useState(initialProfile?.customer_name ?? '')
  const [customerPhone, setCustomerPhone] = useState(initialProfile?.customer_phone ?? '')
  const [gender, setGender] = useState<PartnerShopGender | ''>(
    parsePartnerShopGender(initialProfile?.gender) ?? ''
  )
  const [dob, setDob] = useState(initialDob)
  const [birthYear, setBirthYear] = useState(parseDobParts(initialDob)?.year ?? '')
  const [savedDobIso, setSavedDobIso] = useState(initialDob)
  const [contactAddress, setContactAddress] = useState(initialProfile?.shipping_address ?? '')
  const [loading, setLoading] = useState(!initialProfile?.email)
  const [saving, setSaving] = useState(false)
  const [needsAuth, setNeedsAuth] = useState(false)
  const [status, setStatus] = useState('')
  const [activeTab, setActiveTab] = useState<AccountTab>(
    isPartnerSiteAccountTab(initialTab) ? initialTab : 'overview'
  )
  const [ordersFilter, setOrdersFilter] = useState<string | null>(initialOrdersFilter)
  const [wallet, setWallet] = useState<WalletVoucher[]>([])
  const [walletLoading, setWalletLoading] = useState(false)
  const [copiedCode, setCopiedCode] = useState('')
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [unreadFromApi, setUnreadFromApi] = useState(0)
  const [showReAuth, setShowReAuth] = useState(false)
  const { deferredInstall, isStandalone, isIos, promptInstall } = usePartnerPwaInstall()
  const [installAppError, setInstallAppError] = useState(false)
  const { openChat } = usePartnerSiteChatWidget()

  const loadProfile = useCallback(async () => {
    if (shouldPartnerSiteShopSkipAuthSync(siteSlug)) {
      setProfile(null)
      setShopAdminHref(null)
      setShopInboxHref(null)
      setCustomerName('')
      setCustomerPhone('')
      setGender('')
      setDob('')
      setBirthYear('')
      setSavedDobIso('')
      setContactAddress('')
      setNeedsAuth(true)
      clearPartnerSiteAccountBrowserCache(siteSlug)
      return null
    }
    const res = await fetch(partnerSitePersonalizationApiPath(siteSlug, 'profile'), {
      credentials: 'same-origin',
      headers: authHeaders(),
    })
    captureFromResponse(res)
    const json = (await res.json().catch(() => ({}))) as {
      profile?: PartnerSiteVisitorProfile
      requireAuth?: boolean
      shopAdmin?: { href?: string; inboxHref?: string } | null
    }
    const needsAuthNext = profileReadNeedsAuth({
      status: res.status,
      email: json.profile?.email,
      requireAuth: json.requireAuth,
    })
    if (needsAuthNext == null) return null
    const next = json.profile ?? null
    setProfile(next)
    setShopAdminHref(json.shopAdmin?.href?.trim() || null)
    setShopInboxHref(json.shopAdmin?.inboxHref?.trim() || null)
    applyProfileFields(next, {
      setCustomerName,
      setCustomerPhone,
      setGender,
      setDob,
      setBirthYear,
      setSavedDobIso,
      setContactAddress,
    })
    setNeedsAuth(needsAuthNext)
    if (next) {
      writePartnerSiteAccountBrowserCache(siteSlug, {
        profile: next,
        shopAdminHref: json.shopAdmin?.href?.trim() || null,
        shopInboxHref: json.shopAdmin?.inboxHref?.trim() || null,
      })
    }
    return next
  }, [authHeaders, captureFromResponse, siteSlug])

  useLayoutEffect(() => {
    if (shouldPartnerSiteShopSkipAuthSync(siteSlug)) return
    const cached = readPartnerSiteAccountBrowserCache(siteSlug)
    if (!cached) return
    if (cached.profile) {
      const next = visitorProfileFromCache(cached.profile)
      setProfile(next)
      setShopAdminHref(cached.shopAdminHref)
      setShopInboxHref(cached.shopInboxHref)
      applyProfileFields(next, {
        setCustomerName,
        setCustomerPhone,
        setGender,
        setDob,
        setBirthYear,
        setSavedDobIso,
        setContactAddress,
      })
      if (next.email) {
        setNeedsAuth(false)
        setLoading(false)
      }
    } else if (cached.shopAdminHref || cached.shopInboxHref) {
      setShopAdminHref(cached.shopAdminHref)
      setShopInboxHref(cached.shopInboxHref)
    }
    if (cached.wallet.length) setWallet(walletFromCache(cached.wallet))
    if (cached.notifications.length) {
      setNotifications(
        cached.notifications.map((item) => ({
          id: item.id,
          type: item.type || '',
          title: item.title,
          body: item.body || '',
          href: item.href || '',
          readAt: item.readAt ?? null,
          createdAt: item.createdAt || '',
        }))
      )
    }
    if (cached.unreadNotifications > 0) setUnreadFromApi(cached.unreadNotifications)
  }, [siteSlug])

  useEffect(() => {
    if (!authResolved) return
    if (hasPendingPartnerSiteGoogleAuthHandoff()) return
    if (!isAuthenticated) {
      window.location.replace(
        buildPartnerShopLoginHref(siteSlug, getPartnerShopBrowserReturnLocation(siteSlug, { customDomain }), {
          customDomain,
        })
      )
      return
    }
    void loadProfile().finally(() => setLoading(false))
  }, [authResolved, customDomain, isAuthenticated, loadProfile, siteSlug])

  useEffect(() => {
    if (!authResolved || loading || !needsAuth || !isAuthenticated) return
    markPartnerShopLoginBounce(window.sessionStorage)
    window.location.replace(
      buildPartnerShopLoginHref(siteSlug, getPartnerShopBrowserReturnLocation(siteSlug, { customDomain }), {
        customDomain,
      })
    )
  }, [authResolved, customDomain, isAuthenticated, loading, needsAuth, siteSlug])

  // W5.6 — legacy hash deep links → real account routes
  useEffect(() => {
    if (typeof window === 'undefined') return
    const rawHash = window.location.hash
    if (!rawHash) return
    const hashPath = rawHash.split('?')[0]
    const hashQuery = rawHash.includes('?') ? rawHash.slice(rawHash.indexOf('?') + 1) : ''
    const tabFromHash: Partial<Record<string, AccountTab>> = {
      '#edit-profile': 'edit-profile',
      '#cart': 'cart',
      '#orders': 'orders',
      '#wallet': 'wallet',
      '#loyalty': 'loyalty',
      '#thanh-vien': 'loyalty',
      '#membership': 'loyalty',
      '#affiliate': 'affiliate',
      '#vi-dien-tu': 'affiliate',
      '#ctv': 'affiliate',
      '#affiliate-bank': 'affiliate-bank',
      '#tai-khoan-ngan-hang': 'affiliate-bank',
      '#wishlist': 'wishlist',
      '#recently-viewed': 'recently-viewed',
      '#addresses': 'addresses',
      '#contact': 'contact',
      '#security': 'security',
      '#notifications': 'notifications',
      '#install-app': 'install-app',
    }
    const tab = tabFromHash[hashPath]
    if (!tab) return
    let href = partnerSiteAccountTabPath(siteSlug, tab, { customDomain })
    if (tab === 'orders' && hashQuery) {
      const params = new URLSearchParams(hashQuery)
      const filter = params.get('tab')
      if (filter) {
        setOrdersFilter(filter)
        href = `${href}?tab=${encodeURIComponent(filter)}`
      }
    }
    router.replace(href)
  }, [customDomain, router, siteSlug])

  useEffect(() => {
    if (isPartnerSiteAccountTab(initialTab)) setActiveTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    setOrdersFilter(initialOrdersFilter)
  }, [initialOrdersFilter])

  useEffect(() => {
    if (activeTab !== 'wallet' || !ready) return
    if (!wallet.length) setWalletLoading(true)
    void fetch(`/api/site/${encodeURIComponent(siteSlug)}/promotions/wallet`, {
      credentials: 'same-origin',
      headers: authHeaders(),
    })
      .then((res) => {
        captureFromResponse(res)
        return res.json()
      })
      .then((json: { vouchers?: WalletVoucher[] }) => {
        const vouchers = json.vouchers ?? []
        setWallet(vouchers)
        writePartnerSiteAccountBrowserCache(siteSlug, { wallet: vouchers })
      })
      .finally(() => setWalletLoading(false))
  }, [activeTab, authHeaders, captureFromResponse, ready, siteSlug])

  useEffect(() => {
    if (activeTab !== 'notifications' || !ready || needsAuth) return
    if (!notifications.length) setNotificationsLoading(true)
    void fetch(partnerSiteNotificationsApiPath(siteSlug), {
      credentials: 'same-origin',
      headers: authHeaders(),
    })
      .then((res) => {
        captureFromResponse(res)
        return res.json()
      })
      .then((json: { notifications?: NotificationItem[]; unreadCount?: number }) => {
        const items = json.notifications ?? []
        setNotifications(items)
        const unread =
          typeof json.unreadCount === 'number'
            ? json.unreadCount
            : items.filter((item) => !item.readAt).length
        setUnreadFromApi(unread)
        writePartnerSiteAccountBrowserCache(siteSlug, {
          notifications: items,
          unreadNotifications: unread,
        })
      })
      .finally(() => setNotificationsLoading(false))
  }, [activeTab, authHeaders, captureFromResponse, needsAuth, ready, siteSlug])

  useEffect(() => {
    if (!ready || needsAuth || activeTab === 'notifications') return
    void fetch(partnerSiteNotificationsApiPath(siteSlug, { unread: true }), {
      credentials: 'same-origin',
      headers: authHeaders(),
    })
      .then((res) => {
        captureFromResponse(res)
        return res.json()
      })
      .then((json: { unreadCount?: number }) => {
        const unread = Math.max(0, Number(json.unreadCount ?? 0) || 0)
        setUnreadFromApi(unread)
        writePartnerSiteAccountBrowserCache(siteSlug, { unreadNotifications: unread })
      })
  }, [activeTab, authHeaders, captureFromResponse, needsAuth, ready, siteSlug])

  function copyVoucherCode(code: string) {
    void navigator.clipboard?.writeText(code)
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(''), 2000)
  }

  async function saveProfile() {
    if (saving) return
    setSaving(true)
    setStatus('')
    try {
      const lockedParts = parseDobParts(savedDobIso)
      let dobToSave = ''
      if (lockedParts && birthYear) {
        dobToSave = composeDobWithYear(savedDobIso, birthYear) ?? ''
      } else if (dob) {
        dobToSave = dob
      }
      const body: Record<string, unknown> = {
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        shipping_address: contactAddress.trim(),
      }
      if (gender) body.gender = gender
      if (dobToSave) body.date_of_birth = dobToSave
      const res = await fetch(partnerSitePersonalizationApiPath(siteSlug, 'profile'), {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(body),
      })
      captureFromResponse(res)
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        requireAuth?: boolean
        profile?: PartnerSiteVisitorProfile
        error?: string
      }
      if (!res.ok || !json.ok) {
        if (json.requireAuth) {
          setNeedsAuth(true)
          setStatus(t.checkoutAuthRequired)
        } else if (json.error === 'DOB_DAY_LOCKED') {
          setStatus(t.accountDobDayLocked)
        } else if (json.error === 'DOB_INVALID') {
          setStatus(t.accountDobInvalid)
        } else {
          setStatus(t.accountSaveFailed)
        }
        return
      }
      rememberPartnerSiteMetaCustomer(
        {
          email: json.profile?.email || profile?.email,
          phone: customerPhone.trim(),
          fullName: customerName.trim(),
          gender,
          dateOfBirth: dobToSave,
          shippingAddress: contactAddress.trim(),
        },
        siteSlug
      )
      if (json.profile) {
        setProfile(json.profile)
        applyProfileFields(json.profile, {
          setCustomerName,
          setCustomerPhone,
          setGender,
          setDob,
          setBirthYear,
          setSavedDobIso,
          setContactAddress,
        })
        setNeedsAuth(false)
        writePartnerSiteAccountBrowserCache(siteSlug, { profile: json.profile, shopAdminHref, shopInboxHref })
      }
      setStatus(t.accountSaved)
    } finally {
      setSaving(false)
    }
  }

  async function markAllNotificationsRead() {
    const res = await fetch(partnerSiteNotificationsApiPath(siteSlug), {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ markAllRead: true }),
    })
    captureFromResponse(res)
    if (!res.ok) return
    setUnreadFromApi(0)
    setNotifications((prev) => {
      const next = prev.map((nItem) => ({ ...nItem, readAt: nItem.readAt ?? new Date().toISOString() }))
      writePartnerSiteAccountBrowserCache(siteSlug, { notifications: next, unreadNotifications: 0 })
      return next
    })
  }

  async function markNotificationRead(id: string) {
    const res = await fetch(partnerSiteNotificationsApiPath(siteSlug), {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ notificationId: id }),
    })
    captureFromResponse(res)
    if (!res.ok) return
    setUnreadFromApi((n) => {
      const unread = Math.max(0, n - 1)
      setNotifications((prev) => {
        const next = prev.map((nItem) =>
          nItem.id === id ? { ...nItem, readAt: nItem.readAt ?? new Date().toISOString() } : nItem
        )
        writePartnerSiteAccountBrowserCache(siteSlug, { notifications: next, unreadNotifications: unread })
        return next
      })
      return unread
    })
  }

  async function handleInstallApp() {
    setInstallAppError(false)
    const outcome = await promptInstall()
    if (outcome === 'failed') setInstallAppError(true)
  }

  const displayName =
    profile?.customer_name?.trim() ||
    profile?.greeting_name?.trim() ||
    profile?.email?.split('@')[0] ||
    ''

  const unreadCount =
    activeTab === 'notifications'
      ? notifications.filter((nItem) => !nItem.readAt).length
      : unreadFromApi

  const showAccountShell = shouldRenderPartnerSiteAccountShell({
    authResolved,
    isAuthenticated,
    needsAuth,
  })

  const savedDobParts = parseDobParts(savedDobIso)
  const hasLockedDob = Boolean(savedDobParts)
  const birthYearOptions = partnerShopBirthYearOptions()

  return (
    <div>
      {!showAccountShell ? <PartnerSiteShopSkeleton variant="account" /> : null}

      {showAccountShell ? (
        <>
            {activeTab === 'overview' ? (
              <PartnerSiteAccountHub
                siteSlug={siteSlug}
                partnerSlug={partnerSlug}
                locale={locale}
                profile={profile}
                shopAdminHref={shopAdminHref}
                shopInboxHref={shopInboxHref}
                displayName={displayName}
                unreadNotifications={unreadCount}
                initialLoyalty={initialLoyalty}
              />
            ) : null}

            {activeTab === 'cart' ? (
              <PartnerSiteShopCartClient
                siteSlug={siteSlug}
                partnerSlug={partnerSlug}
                shopTitle={shopTitle}
                locale={locale}
                chatPath=""
              />
            ) : null}

            {activeTab === 'orders' ? (
              <PartnerSiteShopOrdersClient
                siteSlug={siteSlug}
                partnerSlug={partnerSlug}
                locale={locale}
                chatPath=""
                initialFilter={ordersFilter}
                initialOrders={initialOrders}
              />
            ) : null}

            {activeTab === 'loyalty' ? (
              <PartnerSiteShopLoyaltyClient
                siteSlug={siteSlug}
                locale={locale}
                displayName={displayName}
                initialLoyalty={initialLoyalty}
              />
            ) : null}

            {activeTab === 'affiliate' || activeTab === 'affiliate-bank' ? (
              <PartnerSiteShopAffiliateClient
                siteSlug={siteSlug}
                locale={locale}
                mode={activeTab === 'affiliate-bank' ? 'affiliate-bank' : 'affiliate'}
              />
            ) : null}

            {activeTab === 'wallet' ? (
              <section>
                <h2 data-pw-el={PW_EL.heading}>{t.walletTitle}</h2>
                <p className="pw-shop-muted pw-shop-wallet-hint">
                  {t.walletHint}
                </p>
                {walletLoading ? <PartnerSiteShopSkeleton variant="list" label={t.walletTitle} /> : null}
                {!walletLoading && wallet.length === 0 ? (
                  <PartnerSiteShopEmptyState kind="wallet" title={t.walletEmpty} emptyEl={PW_EL.empty} />
                ) : null}
                <div className="pw-shop-wallet-list">
                  {wallet.map((v) => (
                    <div
                      key={v.code}
                      data-pw-el={PW_EL.card}
                      className={`pw-shop-wallet-card${v.eligible === false ? ' is-ineligible' : ''}`}
                    >
                      <div className="pw-shop-wallet-card-head">
                        <strong>{v.name}</strong>
                        <span className="pw-shop-price">
                          {v.discountType === 'percent' ? `${v.discountPercent}%` : `${(v.discountAmount ?? 0).toLocaleString('vi-VN')}đ`}
                        </span>
                      </div>
                      {v.description ? <p className="pw-shop-muted" style={{ margin: 0 }}>{v.description}</p> : null}
                      {v.minSubtotal > 0 ? (
                        <p className="pw-shop-muted" style={{ margin: 0, fontSize: 13 }}>
                          {t.walletMinSubtotalNote} {v.minSubtotal.toLocaleString('vi-VN')}đ
                        </p>
                      ) : null}
                      {v.eligible === false && v.ineligibleReason ? (
                        <p className="pw-shop-cart-promo-msg is-error" style={{ margin: 0, fontSize: 13 }}>
                          {shopPromoErrorMessage(t, v.ineligibleReason)}
                        </p>
                      ) : null}
                      {v.expiresAt ? (
                        <p className="pw-shop-muted" style={{ margin: 0, fontSize: 13 }}>
                          {t.walletExpiresLabel}: {new Date(v.expiresAt).toLocaleDateString(locale)}
                        </p>
                      ) : null}
                      <div className="pw-shop-wallet-actions">
                        <code className="pw-shop-wallet-code">{v.code}</code>
                        <button
                          type="button"
                          className="pw-shop-btn pw-shop-btn-outline pw-shop-btn-sm"
                          onClick={() => copyVoucherCode(v.code)}
                        >
                          <Copy className="pw-shop-account-link-icon" aria-hidden="true" strokeWidth={2} style={{ width: 16, height: 16, marginRight: 4 }} />
                          {copiedCode === v.code ? t.walletCodeCopied : t.walletCopyCode}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {activeTab === 'wishlist' ? (
              <PartnerSiteShopSavedProductsClient
                siteSlug={siteSlug}
                locale={locale}
                mode="favorites"
                initialProducts={initialSavedProducts}
              />
            ) : null}

            {activeTab === 'recently-viewed' ? (
              <PartnerSiteShopSavedProductsClient
                siteSlug={siteSlug}
                locale={locale}
                mode="recently-viewed"
                initialProducts={initialSavedProducts}
              />
            ) : null}

            {activeTab === 'addresses' ? (
              <PartnerSiteShopAddressesClient
                siteSlug={siteSlug}
                partnerSlug={partnerSlug}
                shopTitle={shopTitle}
                locale={locale}
              />
            ) : null}

            {activeTab === 'edit-profile' ? (
              <section className="pw-shop-account-edit">
                <h2 data-pw-el={PW_EL.heading}>{t.accountSectionEditProfile}</h2>
                <p className="pw-shop-muted pw-shop-profile-lead">{t.accountProfileLead}</p>
                <div className="pw-shop-form" data-pw-region={PW_REGION.form} style={{ marginTop: 16 }}>
                  {profile?.email ? (
                    <label data-pw-el={PW_EL.label}>
                      {t.accountEmailLabel}
                      <input
                        value={profile.email}
                        readOnly
                        type="email"
                        name="email"
                        autoComplete="email"
                        data-pw-el={PW_EL.field}
                      />
                    </label>
                  ) : null}
                  <label data-pw-el={PW_EL.label}>
                    {t.checkoutPhone}
                    <input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      type="tel"
                      name="tel"
                      autoComplete="tel"
                      data-pw-el={PW_EL.field}
                    />
                  </label>
                  <label data-pw-el={PW_EL.label}>
                    {t.accountFullName}
                    <input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      name="name"
                      autoComplete="name"
                      data-pw-el={PW_EL.field}
                    />
                  </label>
                  <label data-pw-el={PW_EL.label}>
                    {t.accountGender}
                    <select
                      value={gender}
                      onChange={(e) => setGender(parsePartnerShopGender(e.target.value) ?? '')}
                      name="sex"
                      autoComplete="sex"
                      data-pw-el={PW_EL.field}
                    >
                      <option value="">{t.accountGenderPlaceholder}</option>
                      <option value="male">{t.accountGenderMale}</option>
                      <option value="female">{t.accountGenderFemale}</option>
                    </select>
                  </label>
                  <div className="pw-shop-profile-dob">
                    <span className="pw-shop-form-label">{t.accountDob}</span>
                    {hasLockedDob && savedDobParts ? (
                      <div className="pw-shop-dob-row">
                        <label className="pw-shop-dob-md" data-pw-el={PW_EL.label}>
                          {t.accountDobLockedDayMonth}
                          <input
                            value={`${savedDobParts.day}/${savedDobParts.month}`}
                            readOnly
                            data-pw-el={PW_EL.field}
                          />
                        </label>
                        <label className="pw-shop-dob-year" data-pw-el={PW_EL.label}>
                          {t.accountDobYear}
                          <select
                            value={birthYear}
                            onChange={(e) => setBirthYear(e.target.value)}
                            data-pw-el={PW_EL.field}
                          >
                            <option value="">{t.accountDobYearPlaceholder}</option>
                            {birthYearOptions.map((year) => (
                              <option key={year} value={String(year)}>
                                {year}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    ) : (
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        name="bday"
                        autoComplete="bday"
                        data-pw-el={PW_EL.field}
                      />
                    )}
                    <p className="pw-shop-form-help">
                      {hasLockedDob ? t.accountDobHelpLocked : t.accountDobHelpFirst}
                    </p>
                  </div>
                  <label data-pw-el={PW_EL.label}>
                    {t.accountContactAddress}
                    <textarea
                      rows={3}
                      value={contactAddress}
                      onChange={(e) => setContactAddress(e.target.value)}
                      placeholder={t.accountContactAddressPh}
                      name="street-address"
                      autoComplete="street-address"
                      data-pw-el={PW_EL.field}
                    />
                  </label>
                  <div className="pw-shop-form-actions">
                    <button type="button" className="pw-shop-btn" disabled={saving} onClick={() => void saveProfile()} data-pw-el={PW_EL.submit}>
                      {saving ? '…' : t.accountSave}
                    </button>
                    <button
                      type="button"
                      className="pw-shop-btn pw-shop-btn-outline"
                      disabled={saving}
                      onClick={() => router.push(partnerSiteAccountTabPath(siteSlug, 'overview', { customDomain }))}
                    >
                      {t.accountCancel}
                    </button>
                  </div>
                  {status ? <p className="pw-shop-muted">{status}</p> : null}
                </div>
                <div className="pw-shop-account-session">
                  <PartnerSiteAccountSessionActions siteSlug={siteSlug} locale={locale} />
                </div>
              </section>
            ) : null}

            {activeTab === 'security' ? (
              <section className="pw-shop-account-edit">
                <h2 data-pw-el={PW_EL.heading}>{t.accountSecurityTitle}</h2>
                {profile?.email ? (
                  <p className="pw-shop-muted" style={{ marginTop: 12 }}>
                    {t.accountEmailLabel}: {profile.email}
                  </p>
                ) : null}
                <p className="pw-shop-muted" style={{ marginTop: 8, marginBottom: 16 }}>
                  {t.accountSecurityLoginNote}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    type="button"
                    className="pw-shop-btn pw-shop-btn-outline"
                    onClick={() => void clearSession()}
                  >
                    {t.accountSignOutDevice}
                  </button>
                  <button
                    type="button"
                    className="pw-shop-btn"
                    onClick={() => setShowReAuth((v) => !v)}
                  >
                    {t.accountSecurityReAuth}
                  </button>
                </div>
                {showReAuth ? (
                  <div style={{ marginTop: 20 }}>
                    <PartnerSiteShopAuthPanel
                      partnerSlug={partnerSlug}
                      siteSlug={siteSlug}
                      shopTitle={shopTitle}
                      locale={locale}
                      onAuthed={() => {
                        setShowReAuth(false)
                        void loadProfile()
                      }}
                    />
                  </div>
                ) : null}
              </section>
            ) : null}

            {activeTab === 'notifications' ? (
              <section className="pw-shop-account-edit">
                {needsAuth ? (
                  <div className="pw-shop-notif-login">
                    <p className="pw-shop-muted">{t.accountNotificationsLogin}</p>
                    <button
                      type="button"
                      className="pw-shop-btn"
                      onClick={() => setShowReAuth(true)}
                    >
                      {t.accountNotificationsSignIn}
                    </button>
                  </div>
                ) : (
                  <>
                    <PartnerSitePushEnableCard siteSlug={siteSlug} locale={locale} />
                    <div className="pw-shop-notif-head">
                      <h2>{t.accountNotificationsTitle}</h2>
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          className="pw-shop-btn pw-shop-btn-outline"
                          onClick={() => void markAllNotificationsRead()}
                        >
                          {t.accountNotificationsMarkAllRead}
                        </button>
                      ) : null}
                    </div>
                    {notificationsLoading ? (
                      <PartnerSiteShopSkeleton variant="list" label={t.accountNotificationsLoading} />
                    ) : null}
                    {!notificationsLoading && notifications.length === 0 ? (
                      <PartnerSiteShopEmptyState
                        kind="notifications"
                        title={t.accountNotificationsEmpty}
                        emptyEl={PW_EL.empty}
                      />
                    ) : null}
                    <ul className="pw-shop-notif-list">
                      {notifications.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={`pw-shop-notif-card${item.readAt ? '' : ' is-unread'}`}
                            onClick={() => {
                              if (!item.readAt) void markNotificationRead(item.id)
                              if (item.href) router.push(item.href)
                            }}
                          >
                            <span className="pw-shop-notif-top">
                              <span className="pw-shop-notif-title-row">
                                {!item.readAt ? <span className="pw-shop-notif-dot" aria-hidden /> : null}
                                <strong className="pw-shop-notif-title">{item.title}</strong>
                              </span>
                              <span className="pw-shop-muted pw-shop-notif-time">
                                {item.createdAt
                                  ? new Date(item.createdAt).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                                  : ''}
                              </span>
                            </span>
                            {item.body ? (
                              <span className="pw-shop-muted pw-shop-notif-body">{item.body}</span>
                            ) : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            ) : null}

            {activeTab === 'install-app' ? (
              <section className="pw-shop-account-edit">
                <h2 data-pw-el={PW_EL.heading}>{t.accountInstallAppTitle}</h2>
                <p className="pw-shop-muted" style={{ marginTop: 8, marginBottom: 16 }}>
                  {t.accountInstallAppHint}
                </p>
                {isStandalone ? (
                  <p className="pw-shop-muted">{t.accountInstallAppInstalled}</p>
                ) : null}
                {!isStandalone && deferredInstall ? (
                  <button type="button" className="pw-shop-btn" onClick={() => void handleInstallApp()}>
                    <Download className="pw-shop-account-link-icon" aria-hidden="true" strokeWidth={2} style={{ marginRight: 6 }} />
                    {t.accountInstallAppButton}
                  </button>
                ) : null}
                {!isStandalone && installAppError ? (
                  <p className="pw-shop-muted" style={{ marginTop: 12 }}>{t.accountInstallAppFailed}</p>
                ) : null}
                {!isStandalone && isIos ? (
                  <p className="pw-shop-muted" style={{ marginTop: 12 }}>{t.accountInstallAppIosTip}</p>
                ) : null}
                {!isStandalone && !isIos && !deferredInstall && !installAppError ? (
                  <p className="pw-shop-muted" style={{ marginTop: 12 }}>{t.accountInstallAppManualTip}</p>
                ) : null}
              </section>
            ) : null}

            {activeTab === 'contact' ? (
              <section className="pw-shop-account-edit">
                <h2 data-pw-el={PW_EL.heading}>{t.chatOpenLabel}</h2>
                <p className="pw-shop-muted" style={{ marginBottom: 16 }}>
                  {t.chatOpenLabel}
                </p>
                <button type="button" className="pw-shop-btn" onClick={openChat}>
                  <MessageCircle className="pw-shop-account-link-icon" aria-hidden="true" strokeWidth={2} style={{ marginRight: 6 }} />
                  {t.chatOpenLabel}
                </button>
              </section>
            ) : null}
        </>
      ) : null}
    </div>
  )
}

'use client'

import Link from 'next/link'
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import type { WebLocale } from '@/lib/i18n/config'
import { usePartnerSiteGuestSession } from '@/hooks/use-partner-site-guest-session'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import {
  partnerSiteAccountPath,
  partnerSiteAddressesApiPath,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import {
  buildPartnerShopLoginHref,
  getPartnerShopBrowserReturnLocation,
} from '@/lib/partner-website/shop/partner-site-shop-auth-redirect'
import {
  addressReadNeedsAuth,
  markPartnerShopLoginBounce,
} from '@/lib/partner-website/shop/partner-site-shop-auth-loop'
import { usePartnerSiteCustomDomain } from '@/lib/partner-website/shop/partner-site-custom-domain-context'
import {
  emptyPartnerSiteAddressInput,
  formatPartnerSiteAddressLine,
  type PartnerSiteCustomerAddress,
  type PartnerSiteCustomerAddressInput,
} from '@/lib/partner-website/shop/partner-site-customer-address'
import { PartnerSiteAddressFormFields } from '@/components/partner-website/shop/partner-site-address-form'
import { PartnerSiteShopDialog } from '@/components/partner-website/shop/partner-site-shop-dialog'
import {
  readPartnerSiteAccountBrowserCache,
  writePartnerSiteAccountBrowserCache,
} from '@/lib/partner-website/shop/partner-site-account-browser-cache'
import { hasPendingPartnerSiteGoogleAuthHandoff } from '@/lib/partner-website/shop/partner-site-google-auth-handoff-client'
import { PW_EL, PW_REGION } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import {
  PartnerSiteShopEmptyState,
  PartnerSiteShopSkeleton,
} from '@/components/partner-website/shop/partner-site-shop-empty-state'

type Props = {
  siteSlug: string
  partnerSlug: string
  shopTitle?: string
  locale: WebLocale
}

export function PartnerSiteShopAddressesClient({ siteSlug, locale }: Props) {
  const t = getPartnerSiteShopCopy(locale)
  const customDomain = usePartnerSiteCustomDomain()
  const { authResolved, isAuthenticated, authHeaders, captureFromResponse } = usePartnerSiteGuestSession(siteSlug)
  const [addresses, setAddresses] = useState<PartnerSiteCustomerAddress[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [needsAuth, setNeedsAuth] = useState(false)
  const [status, setStatus] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<PartnerSiteCustomerAddressInput>(emptyPartnerSiteAddressInput())
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)

  const loadAddresses = useCallback(async () => {
    const res = await fetch(partnerSiteAddressesApiPath(siteSlug), {
      credentials: 'same-origin',
      headers: authHeaders(),
    })
    captureFromResponse(res)
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean
      requireAuth?: boolean
      addresses?: PartnerSiteCustomerAddress[]
    }
    const needsAuthNext = addressReadNeedsAuth(res.status, json.requireAuth)
    if (needsAuthNext == null) return
    if (needsAuthNext) {
      setNeedsAuth(true)
      setAddresses([])
      return
    }
    setNeedsAuth(false)
    const next = Array.isArray(json.addresses) ? json.addresses : []
    setAddresses(next)
    writePartnerSiteAccountBrowserCache(siteSlug, { addresses: next })
  }, [authHeaders, captureFromResponse, siteSlug])

  useLayoutEffect(() => {
    const cached = readPartnerSiteAccountBrowserCache(siteSlug)
    if (!cached?.addresses.length) return
    setAddresses(cached.addresses)
    setLoading(false)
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
    setLoading(!addresses.length)
    void loadAddresses().finally(() => setLoading(false))
  }, [authResolved, customDomain, isAuthenticated, loadAddresses, siteSlug])

  useEffect(() => {
    if (!authResolved || loading || !needsAuth || !isAuthenticated) return
    markPartnerShopLoginBounce(window.sessionStorage)
    window.location.replace(
      buildPartnerShopLoginHref(siteSlug, getPartnerShopBrowserReturnLocation(siteSlug, { customDomain }), {
        customDomain,
      })
    )
  }, [authResolved, customDomain, isAuthenticated, loading, needsAuth, siteSlug])

  const closeForm = useCallback(() => {
    setShowForm(false)
    setEditingId(null)
  }, [])

  const closeDelete = useCallback(() => setPendingDeleteId(null), [])

  function openAdd() {
    setEditingId(null)
    setForm(emptyPartnerSiteAddressInput({ is_default: addresses.length === 0 }))
    setShowForm(true)
    setStatus('')
  }

  function openEdit(addr: PartnerSiteCustomerAddress) {
    setEditingId(addr.id)
    setForm({
      full_name: addr.full_name,
      phone: addr.phone,
      province: addr.province,
      district: addr.district,
      ward: addr.ward,
      street_address: addr.street_address,
      is_default: addr.is_default,
    })
    setShowForm(true)
    setStatus('')
  }

  async function saveAddress() {
    if (saving) return
    setSaving(true)
    setStatus('')
    try {
      const url = editingId
        ? partnerSiteAddressesApiPath(siteSlug, editingId)
        : partnerSiteAddressesApiPath(siteSlug)
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(form),
      })
      captureFromResponse(res)
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; requireAuth?: boolean }
      if (!res.ok || !json.ok) {
        if (json.requireAuth) {
          setNeedsAuth(true)
          setStatus(t.checkoutAuthRequired)
        } else {
          setStatus(t.accountSaveFailed)
        }
        return
      }
      await loadAddresses()
      setShowForm(false)
      setEditingId(null)
      setStatus(t.accountSaved)
    } finally {
      setSaving(false)
    }
  }

  async function setDefault(id: string) {
    const res = await fetch(partnerSiteAddressesApiPath(siteSlug, id, 'default'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: authHeaders(),
    })
    captureFromResponse(res)
    if (!res.ok) {
      setStatus(t.accountSaveFailed)
      return
    }
    await loadAddresses()
  }

  async function confirmDelete() {
    if (!pendingDeleteId) return
    const res = await fetch(partnerSiteAddressesApiPath(siteSlug, pendingDeleteId), {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: authHeaders(),
    })
    captureFromResponse(res)
    setPendingDeleteId(null)
    if (!res.ok) {
      setStatus(t.accountSaveFailed)
      return
    }
    await loadAddresses()
    setStatus(t.addressDeleted)
  }

  return (
    <div data-pw-region={PW_REGION.accountMain}>
      <div className="pw-shop-address-head">
        <div>
          <h1 data-pw-el={PW_EL.heading}>{t.accountAddressBook}</h1>
          <p className="pw-shop-muted" data-pw-el={PW_EL.body}>{t.addressesHint}</p>
        </div>
        {!loading && !needsAuth ? (
          <button type="button" className="pw-shop-btn pw-shop-btn-buy" onClick={openAdd} data-pw-el={PW_EL.submit}>
            {t.addressAdd}
          </button>
        ) : null}
      </div>
      {loading ? <PartnerSiteShopSkeleton variant="list" label={t.accountAddressBook} /> : null}
      {!loading && needsAuth ? <PartnerSiteShopSkeleton variant="list" /> : null}
      {!loading && !needsAuth && addresses.length === 0 && !showForm ? (
        <PartnerSiteShopEmptyState kind="addresses" title={t.addressesEmptyHint} emptyEl={PW_EL.empty} />
      ) : null}
      {!loading && !needsAuth && addresses.length > 0 ? (
        <ul className="pw-shop-address-list">
          {addresses.map((addr) => (
            <li key={addr.id} className="pw-shop-address-card">
              <div>
                <div className="pw-shop-address-card-meta">
                  <strong>{addr.full_name}</strong>
                  <span className="pw-shop-muted">{addr.phone}</span>
                  {addr.is_default ? (
                    <span className="pw-shop-address-default">{t.addressDefaultBadge}</span>
                  ) : null}
                </div>
                <p>{formatPartnerSiteAddressLine(addr)}</p>
              </div>
              <div className="pw-shop-address-actions">
                {!addr.is_default ? (
                  <button type="button" className="pw-shop-address-set-default" onClick={() => void setDefault(addr.id)}>
                    {t.addressSetDefault}
                  </button>
                ) : null}
                <button type="button" onClick={() => openEdit(addr)}>
                  {t.addressEdit}
                </button>
                <button type="button" className="pw-shop-address-delete" onClick={() => setPendingDeleteId(addr.id)}>
                  {t.addressDelete}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {showForm ? (
        <PartnerSiteShopDialog
          open={showForm}
          title={editingId ? t.addressFormTitleEdit : t.addressFormTitleAdd}
          closeLabel={t.addressCancel}
          onClose={closeForm}
        >
          <form
            data-pw-region={PW_REGION.form}
            onSubmit={(e) => {
              e.preventDefault()
              void saveAddress()
            }}
          >
            <PartnerSiteAddressFormFields value={form} onChange={setForm} t={t} idPrefix="book" autoFocus />
            <div className="pw-shop-address-form-actions">
              <button type="submit" className="pw-shop-btn pw-shop-btn-buy" disabled={saving} data-pw-el={PW_EL.submit}>
                {saving ? '…' : t.addressSave}
              </button>
              <button type="button" className="pw-shop-btn pw-shop-btn-outline" onClick={closeForm}>
                {t.addressCancel}
              </button>
            </div>
          </form>
        </PartnerSiteShopDialog>
      ) : null}
      {status ? <p className="pw-shop-muted">{status}</p> : null}
      <p className="pw-shop-address-foot">
        <Link href={partnerSiteAccountPath(siteSlug)} className="pw-shop-btn pw-shop-btn-outline">
          {t.navAccount}
        </Link>
      </p>
      {pendingDeleteId ? (
        <PartnerSiteShopDialog
          open
          title={t.addressDeleteConfirm}
          closeLabel={t.addressCancel}
          onClose={closeDelete}
        >
          <p className="pw-shop-muted">{t.addressDeleteConfirmBody}</p>
          <div className="pw-shop-address-form-actions">
            <button type="button" className="pw-shop-btn pw-shop-btn-outline" onClick={closeDelete}>
              {t.addressCancel}
            </button>
            <button type="button" className="pw-shop-btn pw-shop-address-delete-btn" onClick={() => void confirmDelete()}>
              {t.addressDelete}
            </button>
          </div>
        </PartnerSiteShopDialog>
      ) : null}
    </div>
  )
}

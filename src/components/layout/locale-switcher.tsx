'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { WEB_LOCALES, type WebLocale } from '@/lib/i18n/config'
import { ensureClientDictionary } from '@/lib/i18n/ensure-client-dictionary'
import { readWebLocaleFromDocumentCookie, writeWebLocaleCookie } from '@/lib/i18n/read-web-locale-cookie'

type LocaleSwitcherProps = {
  currentLocale: WebLocale
}

const LABELS: Record<WebLocale, string> = {
  vi: 'VI',
  en: 'EN',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
}

export function LocaleSwitcher({ currentLocale }: LocaleSwitcherProps) {
  const [pending, setPending] = useState(false)
  const [shown, setShown] = useState(currentLocale)

  useEffect(() => {
    setShown(readWebLocaleFromDocumentCookie())
  }, [currentLocale])

  const setLocale = (locale: WebLocale) => {
    const live = readWebLocaleFromDocumentCookie()
    if (locale === live && locale === shown) return
    setPending(true)
    setShown(locale)
    writeWebLocaleCookie(locale)
    void ensureClientDictionary(locale).then(() => {
      window.location.reload()
    })
  }

  return (
    <>
      <div className="shrink-0 md:hidden">
        <Select
          value={shown}
          onValueChange={(v) => setLocale(v as WebLocale)}
          disabled={pending}
        >
          <SelectTrigger
            aria-label="Language"
            title="Language"
            className="h-7 w-fit min-w-0 max-w-[100%] gap-1 border-indigo-300 bg-indigo-100 px-2 py-0 text-[10px] text-indigo-950 shadow-none [&>svg]:h-3 [&>svg]:w-3 [&>svg]:opacity-60"
          >
            <SelectValue aria-label={LABELS[shown]} />
          </SelectTrigger>
          <SelectContent align="start" className="min-w-[var(--radix-select-trigger-width)]">
            {WEB_LOCALES.map((locale) => (
              <SelectItem key={locale} value={locale} className="text-xs">
                {LABELS[locale]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="hidden shrink-0 items-center gap-1 overflow-x-auto rounded-md border border-border/70 bg-card/80 p-1 [scrollbar-width:none] md:flex [&::-webkit-scrollbar]:hidden">
        {WEB_LOCALES.map((locale) => (
          <Button
            key={locale}
            type="button"
            variant={locale === shown ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setLocale(locale)}
            disabled={pending}
            className="h-11 min-w-11 shrink-0 px-3 text-sm"
          >
            {LABELS[locale]}
          </Button>
        ))}
      </div>
    </>
  )
}

'use client'

import { safeJsonForInlineScript } from '@/lib/security/safe-html'

interface JsonLdProps {
  data: object
}

export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonForInlineScript(data) }}
    />
  )
}

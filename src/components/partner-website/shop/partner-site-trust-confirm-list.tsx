/** Dòng cam kết có dấu xác nhận — không phải nút. Dùng chung popup giỏ và trang cọc. */
export function PartnerSiteTrustConfirmList({
  items,
  label,
}: {
  items: readonly string[]
  label: string
}) {
  return (
    <ul data-pw-trust-list aria-label={label}>
      {items.map((text) => (
        <li key={text}>
          <span data-pw-trust-mark aria-hidden>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
            </svg>
          </span>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  )
}

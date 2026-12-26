import type { ReactNode } from 'react'

const S = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

function Glyph({ children, tint }: { children: ReactNode; tint: string }) {
  return (
    <svg viewBox="0 0 24 24" className="mt-px h-5 w-5 shrink-0" style={{ color: tint }} aria-hidden>
      {children}
    </svg>
  )
}

function dot(cx: number, cy: number, r: number, fill: string) {
  return <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={fill} stroke="none" />
}

export function FigureMenuIcon({ id }: { id: string }) {
  switch (id) {
    case 'spatial':
      return (
        <Glyph tint="#0369a1">
          <path d="M4 18 L12 21 L20 18 L12 15 Z" {...S} fill="#e0f2fe" />
          <path d="M12 15 V8 M4 18 L12 11 L20 18" {...S} />
          <path d="M8 13.5 Q12 8 16 13.5" {...S} />
        </Glyph>
      )
    case 'math-trig':
      return (
        <Glyph tint="#1d4ed8">
          <circle cx="12" cy="12" r="7" {...S} />
          <path d="M12 12 L17.2 8.2 M5 12 H19 M12 5 V19" {...S} />
          {dot(17.2, 8.2, 1.3, '#1d4ed8')}
        </Glyph>
      )
    case 'math-formula':
      return (
        <Glyph tint="#1e3a8a">
          <rect x="3.5" y="4" width="17" height="16" rx="2" {...S} fill="#eff6ff" />
          <path d="M7 15 L9.2 9 H11 L13.2 15 M8 13 H12.2" {...S} />
          <path d="M15 9.5 H18.2 M15 12.5 H18.2" {...S} />
        </Glyph>
      )
    case 'force':
      return (
        <Glyph tint="#b45309">
          <rect x="7" y="11" width="10" height="7" rx="1" {...S} fill="#ffedd5" />
          <path d="M4 18 H20 M12 11 V5 M12 5 L9.5 7.5 M12 5 L14.5 7.5 M17 14.5 H21 M21 14.5 L18.8 12.6 M21 14.5 L18.8 16.4" {...S} />
        </Glyph>
      )
    case 'circuit':
      return (
        <Glyph tint="#0369a1">
          <path d="M4 8 H8 V16 H4 M9 8 H15 L13 11 H17 L15 14 H9 M16 8 H20 V16 H16" {...S} />
          <path d="M5 10.5 V13.5 M6.4 12 H3.6" {...S} />
        </Glyph>
      )
    case 'ray':
      return (
        <Glyph tint="#7c3aed">
          <path d="M12 4 Q16 12 12 20 Q8 12 12 4" {...S} fill="#ede9fe" />
          <path d="M3 8 H9 M3 16 H9 M15 9.5 L21 7 M15 14.5 L21 17" {...S} />
        </Glyph>
      )
    case 'mirror':
      return (
        <Glyph tint="#0369a1">
          <path d="M15 4 C18.6 8 18.6 16 15 20" {...S} />
          <path d="M15.5 6.2 L18.2 8.2 M15.7 10 L18.4 12 M15.7 14 L18.4 16 M15.5 17.8 L18.2 19.8" {...S} />
          <path d="M3.5 8 H12.2 M3.5 16 H11" {...S} />
          <path d="M12.2 12.2 L6.5 16.4" {...S} />
          {dot(12.3, 12.2, 1.15, '#0369a1')}
        </Glyph>
      )
    case 'refraction':
      return (
        <Glyph tint="#0369a1">
          <path d="M3 14 H21" {...S} />
          <path d="M5 6 L12 14 L18 20" {...S} />
          {dot(12, 14, 1.4, '#0369a1')}
          <path d="M4 16 H20" {...S} stroke="#bae6fd" />
        </Glyph>
      )
    case 'tir':
      return (
        <Glyph tint="#7c3aed">
          <path d="M3 12 H21" {...S} />
          <path d="M6 18 L12 12 L18 18" {...S} />
          <path d="M14 8 H20" {...S} stroke="#c4b5fd" />
        </Glyph>
      )
    case 'slab':
      return (
        <Glyph tint="#0284c7">
          <path d="M9 4 V20 M15 4 V20" {...S} />
          <path d="M3 8 L9 11 L15 13 L21 16" {...S} />
          <path d="M3 8 L21 14" {...S} stroke="#bae6fd" />
        </Glyph>
      )
    case 'eye':
      return (
        <Glyph tint="#0369a1">
          <path d="M3 12 Q12 6 21 12 Q12 18 3 12" {...S} />
          <circle cx="12" cy="12" r="2.2" {...S} fill="#dbeafe" />
          <path d="M16 7 L19 5" {...S} />
        </Glyph>
      )
    case 'diffract':
      return (
        <Glyph tint="#4f46e5">
          <path d="M11 4 V20" {...S} />
          <path d="M4 12 H11" {...S} />
          <path d="M11 12 L20 7 M11 12 L20 12 M11 12 L20 17" {...S} />
        </Glyph>
      )
    case 'spectrum':
      return (
        <Glyph tint="#dc2626">
          <path d="M4 16 H20" {...S} />
          <path d="M6 14 V8 M9 14 V7 M12 14 V6 M15 14 V7 M18 14 V8" {...S} />
          {dot(6, 8, 1.1, '#7c3aed')}
          {dot(12, 6, 1.1, '#16a34a')}
          {dot(18, 8, 1.1, '#dc2626')}
        </Glyph>
      )
    case 'field':
      return (
        <Glyph tint="#b91c1c">
          <rect x="4" y="8" width="7" height="8" rx="1" {...S} fill="#fee2e2" />
          <rect x="13" y="8" width="7" height="8" rx="1" {...S} fill="#dbeafe" />
          <path d="M6 6 Q12 3 18 6 M6 18 Q12 21 18 18" {...S} />
        </Glyph>
      )
    case 'phys-graph':
      return (
        <Glyph tint="#1d4ed8">
          <path d="M5 18 V5 M5 18 H20" {...S} />
          <path d="M6 15 L10 12 L14 13 L19 7" {...S} />
        </Glyph>
      )
    case 'wave':
      return (
        <Glyph tint="#0369a1">
          <path d="M3 12 Q6 6 9 12 T15 12 T21 12" {...S} />
          <path d="M3 17 H21" {...S} stroke="#bae6fd" />
        </Glyph>
      )
    case 'law-graph':
      return (
        <Glyph tint="#b45309">
          <path d="M5 18 V5 M5 18 H20" {...S} />
          <path d="M6 7 C10 7 11 16 19 17" {...S} />
        </Glyph>
      )
    case 'young':
      return (
        <Glyph tint="#6d28d9">
          <path d="M9 4 V9 M9 12 V15 M9 18 V20" {...S} />
          <path d="M4 8 L9 10.2 M4 16 L9 13.8" {...S} />
          <path d="M16 5 V19" {...S} strokeWidth={3} />
          <path d="M9.8 10.5 L16 7 M9.8 13.5 L16 17 M9.8 12 L16 12" {...S} />
        </Glyph>
      )
    case 'interfere':
      return (
        <Glyph tint="#0284c7">
          <path d="M3 16 Q8 13 12 16 T21 16" {...S} stroke="#7dd3fc" />
          {dot(8, 13, 1.5, '#0284c7')}
          {dot(16, 13, 1.5, '#0284c7')}
          <path d="M8 13 m-3.2 0 a3.2 2 0 1 0 6.4 0 M8 13 m-5.4 0 a5.4 3 0 1 0 10.8 0" {...S} />
          <path d="M16 13 m-3.2 0 a3.2 2 0 1 0 6.4 0" {...S} />
        </Glyph>
      )
    case 'experiment-phys':
      return (
        <Glyph tint="#c2410c">
          <path d="M4 18 H20 M5 18 C6 10 10 7 18 6" {...S} />
          {dot(18, 6, 1.7, '#c2410c')}
        </Glyph>
      )
    case 'formula-physics':
      return (
        <Glyph tint="#1e3a8a">
          <rect x="3.5" y="4" width="17" height="16" rx="2" {...S} fill="#eff6ff" />
          <path d="M7 15 V9 H10.2 M7 12 H9.6 M13 15 L15.2 9 H17.4" {...S} />
        </Glyph>
      )
    case 'constants':
      return (
        <Glyph tint="#334155">
          <rect x="4" y="4" width="16" height="16" rx="2" {...S} fill="#f8fafc" />
          <path d="M8 9 H16 M8 12 H16 M8 15 H13" {...S} />
        </Glyph>
      )
    case 'equation':
      return (
        <Glyph tint="#047857">
          <path d="M3 12 H8 M10 9 L14 12 L10 15 M16 12 H21" {...S} />
          {dot(6, 8.5, 1.2, '#047857')}
          {dot(18.5, 8.5, 1.2, '#059669')}
        </Glyph>
      )
    case 'structure':
      return (
        <Glyph tint="#0f766e">
          <path d="M8 15 L12 8 L16 15 M12 8 L12 16" {...S} />
          {dot(12, 8, 2.1, '#0f766e')}
          {dot(8, 15, 1.7, '#64748b')}
          {dot(16, 15, 1.7, '#64748b')}
          {dot(12, 17.2, 1.5, '#64748b')}
        </Glyph>
      )
    case 'atom':
      return (
        <Glyph tint="#b45309">
          <ellipse cx="12" cy="12" rx="8" ry="3.2" {...S} />
          <ellipse cx="12" cy="12" rx="3.2" ry="8" {...S} />
          {dot(12, 12, 2, '#b45309')}
          {dot(19.2, 12, 1.2, '#2563eb')}
        </Glyph>
      )
    case 'glass':
      return (
        <Glyph tint="#0369a1">
          <path d="M8 4 H16 L15 18 a3 3 0 0 1-6 0 Z" {...S} fill="#e0f2fe" />
          <path d="M9 12 H15" {...S} stroke="#38bdf8" />
        </Glyph>
      )
    case 'titration':
      return (
        <Glyph tint="#7c3aed">
          <path d="M9 3 H15 V8 L13 20 H11 L9 8 Z" {...S} fill="#f5f3ff" />
          <rect x="10.2" y="9" width="3.6" height="8" rx="0.4" fill="#a78bfa" stroke="none" />
          <path d="M10.2 13 H13.8" {...S} stroke="#ef4444" />
        </Glyph>
      )
    case 'chem-experiment':
      return (
        <Glyph tint="#047857">
          <path d="M7 9 H17 V16 a5 5 0 0 1-10 0 Z" {...S} fill="#ecfdf5" />
          <path d="M10 6 V11 M14 6 V11" {...S} />
          {dot(10, 14, 1, '#34d399')}
          {dot(14, 15.5, 1, '#34d399')}
        </Glyph>
      )
    case 'chem-scheme':
      return (
        <Glyph tint="#be123c">
          <path d="M4 14 H20" {...S} />
          <rect x="4" y="8" width="4" height="4" fill="#ef4444" stroke="none" />
          <rect x="8" y="8" width="4" height="4" fill="#facc15" stroke="none" />
          <rect x="12" y="8" width="4" height="4" fill="#4ade80" stroke="none" />
          <rect x="16" y="8" width="4" height="4" fill="#3b82f6" stroke="none" />
        </Glyph>
      )
    case 'periodic':
      return (
        <Glyph tint="#334155">
          <rect x="3" y="4" width="4" height="4" {...S} fill="#fee2e2" />
          <rect x="17" y="4" width="4" height="4" {...S} fill="#dbeafe" />
          <rect x="3" y="10" width="4" height="4" {...S} fill="#ffedd5" />
          <rect x="8" y="10" width="4" height="4" {...S} />
          <rect x="13" y="10" width="4" height="4" {...S} fill="#dcfce7" />
          <rect x="17" y="10" width="4" height="4" {...S} fill="#ede9fe" />
          <rect x="3" y="16" width="18" height="4" {...S} fill="#f1f5f9" />
        </Glyph>
      )
    case 'formula-chem':
      return (
        <Glyph tint="#047857">
          <rect x="3.5" y="4" width="17" height="16" rx="2" {...S} fill="#ecfdf5" />
          <path d="M8 10 H12 M7 15 H13 M10 8.5 V16.5 M16 10 V15" {...S} />
        </Glyph>
      )
    case 'cell':
      return (
        <Glyph tint="#15803d">
          <ellipse cx="12" cy="12" rx="8" ry="6.5" {...S} fill="#f0fdf4" />
          {dot(12, 12, 2.4, '#86efac')}
          <circle cx="12" cy="12" r="2.4" {...S} />
        </Glyph>
      )
    case 'division':
      return (
        <Glyph tint="#15803d">
          <circle cx="8" cy="12" r="4.2" {...S} fill="#f0fdf4" />
          <circle cx="16" cy="12" r="4.2" {...S} fill="#f0fdf4" />
          <path d="M11.2 12 H12.8" {...S} />
        </Glyph>
      )
    case 'genetic':
      return (
        <Glyph tint="#7c3aed">
          <path d="M9 4 C9 8 15 8 15 12 C15 16 9 16 9 20" {...S} />
          <path d="M15 4 C15 8 9 8 9 12 C9 16 15 16 15 20" {...S} />
          <path d="M9.4 8 H14.6 M9.4 12 H14.6 M9.4 16 H14.6" {...S} />
        </Glyph>
      )
    case 'pedigree':
      return (
        <Glyph tint="#334155">
          <rect x="4" y="4" width="5" height="5" {...S} />
          <circle cx="17" cy="6.5" r="2.5" {...S} />
          <path d="M6.5 9 V12 H17 V9 M11.5 12 V15" {...S} />
          <circle cx="8" cy="18" r="2.2" {...S} fill="#e2e8f0" />
          <rect x="14" y="15.8" width="4.4" height="4.4" {...S} fill="#334155" />
        </Glyph>
      )
    case 'punnett':
      return (
        <Glyph tint="#1d4ed8">
          <path d="M7 5 V19 M13 5 V19 M17 5 V19 M7 9 H17 M7 14 H17" {...S} />
        </Glyph>
      )
    case 'ecology':
      return (
        <Glyph tint="#15803d">
          {dot(12, 6, 2, '#86efac')}
          {dot(6, 16, 2, '#fdba74')}
          {dot(18, 16, 2, '#93c5fd')}
          <path d="M12 8 L7 14 M12 8 L17 14 M8 16 H16" {...S} />
        </Glyph>
      )
    case 'bio-graph':
      return (
        <Glyph tint="#15803d">
          <path d="M5 18 V5 M5 18 H20" {...S} />
          <path d="M6 16 C9 16 10 8 13 8 C16 8 17 7 19 6.5" {...S} />
        </Glyph>
      )
    case 'standing':
      return (
        <Glyph tint="#2563eb">
          <path d="M4 16 C7 8 10 8 12 16 C14 24 17 24 20 16" {...S} />
          <path d="M4 6 V18 M20 6 V18" {...S} />
        </Glyph>
      )
    case 'meters':
      return (
        <Glyph tint="#0369a1">
          <circle cx="8" cy="12" r="4" {...S} />
          <circle cx="16" cy="12" r="4" {...S} />
          <path d="M8 12 L11 9 M16 12 L18 9" {...S} />
        </Glyph>
      )
    case 'radiation':
      return (
        <Glyph tint="#dc2626">
          <path d="M5 8 H9 V16 H5" {...S} />
          <path d="M9 12 H14" {...S} />
          <path d="M14 12 Q18 6 20 6" {...S} />
          <path d="M14 12 H20" {...S} />
          <path d="M14 12 Q18 18 20 18" {...S} />
        </Glyph>
      )
    case 'transformer':
      return (
        <Glyph tint="#b45309">
          <path d="M8 5 V19 M16 5 V19" {...S} />
          <path d="M8 7 H5 M8 12 H5 M8 17 H5 M16 7 H19 M16 12 H19 M16 17 H19" {...S} />
        </Glyph>
      )
    case 'photoelectric':
      return (
        <Glyph tint="#7c3aed">
          <path d="M3 12 H8" {...S} />
          <path d="M5 10 L8 12 L5 14" {...S} />
          <path d="M10 7 H15 Q20 7 20 12 Q20 17 15 17 H10" {...S} />
          <path d="M12 9 V15" {...S} />
          <path d="M16 10 V14" {...S} />
        </Glyph>
      )
    case 'buoyancy':
      return (
        <Glyph tint="#0284c7">
          <path d="M5 14 H19" {...S} />
          <rect x="9" y="8" width="6" height="8" {...S} />
          <path d="M12 4 V8" {...S} />
        </Glyph>
      )
    case 'distill':
      return (
        <Glyph tint="#0369a1">
          <path d="M6 16 C6 12 10 12 10 8 H14 L18 16" {...S} />
          <path d="M8 18 Q10 15 12 18" {...S} />
        </Glyph>
      )
    case 'gaslab':
      return (
        <Glyph tint="#059669">
          <path d="M5 16 H10 V8 H14 V16 H19" {...S} />
          <path d="M12 8 V5" {...S} />
        </Glyph>
      )
    case 'filter':
      return (
        <Glyph tint="#a16207">
          <path d="M7 5 H17 L12 12 Z" {...S} />
          <path d="M12 12 V19" {...S} />
          <path d="M8 19 H16" {...S} />
        </Glyph>
      )
    case 'galvanic':
      return (
        <Glyph tint="#c2410c">
          <rect x="4" y="8" width="6" height="10" {...S} />
          <rect x="14" y="8" width="6" height="10" {...S} />
          <path d="M7 8 V5 H17 V8" {...S} />
        </Glyph>
      )
    case 'rate':
      return (
        <Glyph tint="#dc2626">
          <path d="M6 16 H18 L16 8 H8 Z" {...S} />
          <path d="M10 8 Q10 5 12 5 Q14 5 14 8" {...S} />
        </Glyph>
      )
    case 'osmosis':
      return (
        <Glyph tint="#166534">
          <rect x="6" y="5" width="12" height="14" {...S} />
          <rect x="8" y="8" width="8" height="8" {...S} />
        </Glyph>
      )
    case 'photo':
      return (
        <Glyph tint="#15803d">
          <path d="M12 19 V10" {...S} />
          <path d="M12 12 C8 12 7 8 9 6 C11 8 12 8 12 8 C12 8 13 8 15 6 C17 8 16 12 12 12" {...S} />
        </Glyph>
      )
    case 'slide':
      return (
        <Glyph tint="#0f172a">
          <circle cx="12" cy="12" r="7" {...S} />
          <circle cx="12" cy="12" r="2" {...S} />
        </Glyph>
      )
    case 'blood':
      return (
        <Glyph tint="#b91c1c">
          <circle cx="8" cy="12" r="4" {...S} />
          <circle cx="16" cy="12" r="4" {...S} />
          {dot(8, 12, 1.4, '#7f1d1d')}
        </Glyph>
      )
    case 'reflex':
      return (
        <Glyph tint="#7c3aed">
          <circle cx="16" cy="12" r="4" {...S} />
          <path d="M4 16 C8 16 8 8 12 8" {...S} />
          <path d="M4 16 C8 16 8 16 12 16" {...S} />
        </Glyph>
      )
    case 'formula-bio':
      return (
        <Glyph tint="#166534">
          <rect x="3.5" y="4" width="17" height="16" rx="2" {...S} fill="#f0fdf4" />
          <path d="M7 15 V10 H10 M13 15 C15 15 16 13.5 16 12 C16 10.5 15 9 13 9" {...S} />
        </Glyph>
      )
    case 'abacus-place-value':
      return (
        <Glyph tint="#0284c7">
          <rect x="3.5" y="5" width="17" height="14" rx="2" {...S} fill="#e0f2fe" />
          <path d="M8 5 V19 M12 5 V19 M16 5 V19" {...S} />
          {dot(8, 9, 1.5, '#dc2626')}
          {dot(12, 13, 1.5, '#0284c7')}
          {dot(16, 15, 1.5, '#059669')}
        </Glyph>
      )
    case 'ten-frame-grid100':
      return (
        <Glyph tint="#0369a1">
          <rect x="3" y="7" width="18" height="10" rx="1.5" {...S} fill="#f0f9ff" />
          <path d="M3 12 H21 M6.6 7 V17 M10.2 7 V17 M13.8 7 V17 M17.4 7 V17" {...S} />
          {dot(4.8, 9.5, 1.1, '#0284c7')}
          {dot(8.4, 9.5, 1.1, '#0284c7')}
          {dot(12, 9.5, 1.1, '#f59e0b')}
        </Glyph>
      )
    case 'balance-mass-money':
      return (
        <Glyph tint="#b45309">
          <path d="M12 5 V19 M8 19 H16 M5 9 L19 7" {...S} />
          <path d="M5 9 L3 14 H7 Z M19 7 L17 12 H21 Z" {...S} fill="#fef3c7" />
        </Glyph>
      )
    case 'tangram-area-grid':
      return (
        <Glyph tint="#7c3aed">
          <rect x="4" y="4" width="16" height="16" rx="1.5" {...S} fill="#ede9fe" />
          <path d="M4 4 L20 20 M20 4 L12 12 M12 12 V20" {...S} />
        </Glyph>
      )
    case 'motion-word-lab':
      return (
        <Glyph tint="#0284c7">
          <path d="M3 17 H21 M5 12 H10 M19 12 H14" {...S} />
          <path d="M8 10 L10 12 L8 14 M16 10 L14 12 L16 14" {...S} />
          {dot(5, 12, 1.4, '#0284c7')}
          {dot(19, 12, 1.4, '#dc2626')}
        </Glyph>
      )
    case 'pie-pictogram-primary':
      return (
        <Glyph tint="#0284c7">
          <circle cx="12" cy="12" r="8" {...S} fill="#e0f2fe" />
          <path d="M12 12 V4 M12 12 L19 15.5" {...S} />
        </Glyph>
      )
    case 'compass-sun-shadow':
      return (
        <Glyph tint="#d97706">
          <circle cx="12" cy="12" r="8" {...S} fill="#fef3c7" />
          <path d="M12 6 L14 12 L12 18 L10 12 Z" {...S} fill="#dc2626" />
        </Glyph>
      )
    case 'heat-sound-primary':
      return (
        <Glyph tint="#dc2626">
          <path d="M10 14 V6 A2 2 0 0 1 14 6 V14" {...S} />
          <circle cx="12" cy="16.5" r="3" {...S} fill="#fecaca" />
        </Glyph>
      )
    case 'conductor-insulator-primary':
      return (
        <Glyph tint="#d97706">
          <path d="M4 12 H9 M15 12 H20 M12 7 V4 M12 17 V20" {...S} />
          <circle cx="12" cy="12" r="3.2" {...S} fill="#fef08a" />
        </Glyph>
      )
    case 'water-cycle-2d':
      return (
        <Glyph tint="#0284c7">
          <path d="M6 12 A4 3.5 0 0 1 14 10 A3.5 3 0 0 1 19 13 H6 Z" {...S} fill="#dbeafe" />
          <path d="M8 16 L7 19 M12 16 L11 19 M16 16 L15 19" {...S} />
        </Glyph>
      )
    case 'soil-erosion-green-energy':
      return (
        <Glyph tint="#059669">
          <path d="M3 19 L10 11 L15 15 L21 19 Z" {...S} fill="#dcfce7" />
          <path d="M17 12 V6 M17 6 L20 8 M17 6 L14 8" {...S} />
        </Glyph>
      )
    case 'lifecycle-plant-animal':
      return (
        <Glyph tint="#16a34a">
          <path d="M12 4 A8 8 0 1 1 5.5 16.5" {...S} />
          <path d="M4.5 13.5 L5.5 16.5 L8.5 16" {...S} />
          {dot(12, 4, 1.5, '#16a34a')}
        </Glyph>
      )
    case 'plant-metabolism-chain':
      return (
        <Glyph tint="#15803d">
          <path d="M12 20 V9" {...S} />
          <path d="M12 14 C7 13 6 9 10 7 C11 9 12 11 12 14 Z M12 12 C16 11 18 8 15 6 C13 8 12 10 12 12 Z" {...S} fill="#bbf7d0" />
        </Glyph>
      )
    case 'nutrition-teeth-organs':
      return (
        <Glyph tint="#7c3aed">
          <path d="M12 4 L20 19 H4 Z" {...S} fill="#f3e8ff" />
          <path d="M8.8 10 H15.2 M6.5 14.5 H17.5" {...S} />
        </Glyph>
      )
    case 'prime-sieve-gcd':
    case 'triangle-concurrency-lab':
    case 'inscribed-quad-tangent':
      return (
        <Glyph tint="#0369a1">
          <polygon points="12,4 20,18 4,18" {...S} fill="#e0f2fe" />
          <circle cx="12" cy="13.5" r="2.2" {...S} />
        </Glyph>
      )
    case 'conic-sections-lab':
      return (
        <Glyph tint="#c2410c">
          <ellipse cx="12" cy="12" rx="8.5" ry="5" {...S} fill="#ffedd5" />
          {dot(8, 12, 1.4, '#c2410c')}
          {dot(16, 12, 1.4, '#c2410c')}
        </Glyph>
      )
    case 'linear-prog-feasible':
    case 'cubic-oblique-survey':
    case 'riemann-integral-sum':
      return (
        <Glyph tint="#2563eb">
          <path d="M4 19 H20 M4 19 V5" {...S} />
          <path d="M6 19 V14 H10 V10 H14 V7 H18 V19" {...S} fill="#dbeafe" />
        </Glyph>
      )
    case 'bayes-tree-prob':
      return (
        <Glyph tint="#4f46e5">
          <path d="M4 12 L11 7 L19 5 M11 7 L19 10 M4 12 L11 17 L19 14 M11 17 L19 19" {...S} />
          {dot(4, 12, 1.4, '#4f46e5')}
          {dot(11, 7, 1.4, '#4f46e5')}
          {dot(11, 17, 1.4, '#4f46e5')}
        </Glyph>
      )
    case 'pascal-hydraulic-pressure':
      return (
        <Glyph tint="#0284c7">
          <path d="M5 7 V18 H19 V10 M5 12 H9 V18 M12 12 H19" {...S} />
          <path d="M5 10 H9 M12 14 H19" {...S} strokeWidth="2.2" />
        </Glyph>
      )
    case 'gear-belt-drive':
      return (
        <Glyph tint="#475569">
          <circle cx="9.5" cy="12" r="4.5" {...S} fill="#e2e8f0" />
          <circle cx="17" cy="14" r="3" {...S} fill="#cbd5e1" />
          {dot(9.5, 12, 1.2, '#475569')}
        </Glyph>
      )
    case 'transition-complex-ligand':
    case 'orbital-boxes-hund':
      return (
        <Glyph tint="#059669">
          <path d="M12 4 L19 8 V16 L12 20 L5 16 V8 Z" {...S} fill="#d1fae5" />
          {dot(12, 12, 2, '#0284c7')}
        </Glyph>
      )
    case 'lac-operon-crispr':
    case 'action-potential-synapse':
    case 'membrane-pump-cellcycle':
      return (
        <Glyph tint="#7c3aed">
          <path d="M3 15 H7 L9 5 L12 19 L15 13 H21" {...S} />
        </Glyph>
      )
    case 'climatograph-logic-algo':
      return (
        <Glyph tint="#0f172a">
          <path d="M3 9 H7 M3 15 H7 M7 6 H12 A6 6 0 0 1 12 18 H7 Z M18 12 H21" {...S} fill="#f1f5f9" />
        </Glyph>
      )
    case 'vertical-arithmetic-primary':
      return (
        <Glyph tint="#0369a1">
          <rect x="4" y="4" width="16" height="16" rx="2" {...S} fill="#e0f2fe" />
          <path d="M8 9 H16 M8 13 H16 M7 16 H17" {...S} />
        </Glyph>
      )
    case 'liter-capacity-pour':
      return (
        <Glyph tint="#0284c7">
          <path d="M6 5 H18 L16.5 20 H7.5 Z" {...S} fill="#e0f2fe" />
          <path d="M7 13 H17 M8 16.5 H12 M8 9.5 H11" {...S} />
        </Glyph>
      )
    case 'roll-slide-solids-primary':
    case 'cylinder-cone-sphere-ratio':
      return (
        <Glyph tint="#2563eb">
          <path d="M3 19 H21 L18 12 Z" {...S} fill="#f1f5f9" />
          <circle cx="10.5" cy="11.5" r="3.5" {...S} fill="#dbeafe" />
          {dot(12, 10, 1.1, '#dc2626')}
        </Glyph>
      )
    case 'candle-oxygen-jar-primary':
      return (
        <Glyph tint="#ea580c">
          <path d="M6 20 V9 A6 6 0 0 1 18 9 V20 Z" {...S} fill="#f8fafc" />
          <path d="M10.5 18 V14 H13.5 V18" {...S} fill="#fef3c7" />
          <path d="M12 10 Q13.5 12 12 13.5 Q10.5 12 12 10 Z" {...S} fill="#f97316" />
          <path d="M6 17.5 H18" {...S} stroke="#0284c7" />
        </Glyph>
      )
    case 'lungs-diaphragm-primary':
    case 'cardiac-cycle-c3-c4-cam':
      return (
        <Glyph tint="#e11d48">
          <path d="M12 4 V9 M12 9 C9 9 6 11.5 6 15.5 C6 18.5 8 19.5 10 18.5 C11 18 11.5 16.5 11.5 14 M12 9 C15 9 18 11.5 18 15.5 C18 18.5 16 19.5 14 18.5 C13 18 12.5 16.5 12.5 14" {...S} fill="#ffe4e6" />
        </Glyph>
      )
    case 'phototropism-germination':
      return (
        <Glyph tint="#16a34a">
          <path d="M12 20 Q12 13 16 8" {...S} />
          <path d="M16 8 C19 8 20 10.5 17 11.5 M16 8 C14.5 6 12 6.5 12.5 9" {...S} fill="#bbf7d0" />
          {dot(5, 6, 2.2, '#facc15')}
        </Glyph>
      )
    case 'irrational-sqrt-spiral':
    case 'pascal-newton-binomial':
      return (
        <Glyph tint="#4f46e5">
          <polygon points="12,4 20,19 4,19" {...S} fill="#eef2ff" />
          <path d="M9 13 H15 M6.5 16 H17.5" {...S} />
        </Glyph>
      )
    case 'submarine-archimedes-lab':
      return (
        <Glyph tint="#0284c7">
          <path d="M3 8 H21" {...S} stroke="#7dd3fc" />
          <ellipse cx="12" cy="14.5" rx="7.5" ry="3.2" {...S} fill="#cbd5e1" />
          <path d="M10 11.5 V9.5 H14 V11.5" {...S} />
        </Glyph>
      )
    case 'pitch-loudness-oscilloscope':
      return (
        <Glyph tint="#0d9488">
          <rect x="3" y="5" width="18" height="14" rx="2" {...S} fill="#f0fdfa" />
          <path d="M5 12 Q7.5 6 10 12 T15 12 T19 12" {...S} />
        </Glyph>
      )
    case 'ocean-tides-moon-sun':
      return (
        <Glyph tint="#1d4ed8">
          <ellipse cx="11" cy="12" rx="7" ry="4.5" {...S} fill="#dbeafe" />
          <circle cx="11" cy="12" r="3.4" {...S} fill="#3b82f6" />
          {dot(20, 12, 1.8, '#94a3b8')}
        </Glyph>
      )
    case 'breaker-short-circuit-safety':
    case 'power-grid-three-phase':
    case 'pn-junction-semiconductor':
      return (
        <Glyph tint="#d97706">
          <path d="M13 3 L6 13 H12 L11 21 L18 11 H12 Z" {...S} fill="#fef3c7" />
        </Glyph>
      )
    case 'ph-indicators-natural':
    case 'redox-titration-kmno4':
      return (
        <Glyph tint="#9333ea">
          <path d="M7 5 V17 A2.5 2.5 0 0 0 12 17 V5 M12 5 V17 A2.5 2.5 0 0 0 17 17 V5" {...S} fill="#f3e8ff" />
          <path d="M5 5 H19" {...S} />
        </Glyph>
      )
    case 'horizontal-throw-freefall':
      return (
        <Glyph tint="#0284c7">
          <path d="M5 6 V19 M5 6 Q13 6 19 19" {...S} />
          {dot(5, 11, 1.4, '#dc2626')}
          {dot(13.5, 11, 1.4, '#2563eb')}
        </Glyph>
      )
    case 'first-law-thermo-cylinder':
      return (
        <Glyph tint="#ea580c">
          <rect x="6" y="6" width="12" height="14" rx="1.5" {...S} fill="#ffedd5" />
          <path d="M6 11 H18 M12 3 V11" {...S} />
        </Glyph>
      )
    case 'fuel-cell-hall-heroult':
    case 'polymer-vulcanization':
      return (
        <Glyph tint="#059669">
          <rect x="4" y="6" width="16" height="12" rx="2" {...S} fill="#d1fae5" />
          <path d="M9 6 V18 M15 6 V18" {...S} />
        </Glyph>
      )
    case 'oxy-line-normal-director':
    case 'limit-continuity-epsilon':
    case 'grouped-stats-quartiles':
      return (
        <Glyph tint="#2563eb">
          <path d="M4 19 V5 M4 19 H20" {...S} />
          <path d="M6 16 L18 7" {...S} />
          <path d="M12 11.5 L9.5 8" {...S} stroke="#dc2626" />
        </Glyph>
      )
    case 'stack-queue-bfs-dfs':
      return (
        <Glyph tint="#0f172a">
          <rect x="5" y="5" width="14" height="4" rx="1" {...S} fill="#dbeafe" />
          <rect x="5" y="10" width="14" height="4" rx="1" {...S} fill="#fef3c7" />
          <rect x="5" y="15" width="14" height="4" rx="1" {...S} fill="#dcfce7" />
        </Glyph>
      )
    case 'nitrogen-cycle-glucose-homeo':
    case 'sex-linked-morgan-drift':
      return (
        <Glyph tint="#7c3aed">
          <circle cx="12" cy="12" r="7" {...S} fill="#f5f3ff" />
          <path d="M8 9 H16 M8 15 H16" {...S} />
        </Glyph>
      )
    default: {
      let hash = 0
      for (let i = 0; i < id.length; i += 1) hash = (hash * 33 + id.charCodeAt(i)) >>> 0
      const palette = ['#0369a1', '#b45309', '#15803d', '#7c3aed', '#be123c']
      const tint = palette[hash % palette.length]
      const x1 = 4 + (hash % 5)
      const y1 = 5 + ((hash >> 3) % 6)
      return (
        <Glyph tint={tint}>
          <circle cx="12" cy="12" r="8" {...S} />
          <path d={`M${x1} ${y1} L${20 - x1} ${20 - y1} M${x1} ${20 - y1} L${20 - x1} ${y1}`} {...S} />
          {dot(12, 12, 1.5, tint)}
        </Glyph>
      )
    }
  }
}

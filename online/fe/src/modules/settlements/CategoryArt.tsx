export function CategoryArt({ category }: { category: string }) {
  return <svg className="fin-art" viewBox="0 0 160 122" aria-hidden="true">
    <ellipse fill="var(--fin-track)" cx="80" cy="102" rx="60" ry="9"/>
    <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" fill="none">
      {category === 'Mask' ? <>
        <path d="M63 31Q31 22 23 51L13 81Q14 89 27 82L44 71M97 31Q129 22 137 51L147 81Q146 89 133 82L116 71"/>
        <path fill="var(--fin-panel)" d="M80 12q-11 0-19 14L42 60Q30 85 53 96q27 12 54 0 23-11 11-36L99 26Q91 12 80 12Z"/>
        <path fill="var(--accent-soft)" d="M80 23q-6 0-13 13L51 64q-10 18 9 25 20 8 40 0 19-7 9-25L93 36Q86 23 80 23Z"/>
        <circle fill="var(--fin-panel)" cx="80" cy="68" r="16"/>
        <circle cx="80" cy="68" r="9"/>
        <path d="M68 47h1m5-3h1m10 0h1m5 3h1"/>
      </> : category === 'Machine' ? <>
        <path fill="var(--fin-panel)" d="M22 51Q22 44 29 40L62 21Q67 18 77 20L133 34Q140 36 140 44V69Q140 75 134 78L100 97Q96 100 88 98L28 82Q22 80 22 74Z"/>
        <path fill="var(--accent-soft)" d="M23 49L90 66Q95 67 100 64L140 42V69Q140 75 134 78L100 97Q96 100 88 98L28 82Q22 80 22 74Z"/>
        <path d="M94 67v31M44 38l68 17M122 55l11-6m-11 13 11-6m-11 13 11-6"/>
        <path fill="var(--fin-panel)" d="M34 59l29 8v14l-29-8z"/>
        <ellipse cx="79" cy="78" rx="7" ry="8" fill="var(--fin-panel)"/>
        <ellipse cx="83" cy="37" rx="8" ry="4"/>
      </> : <>
        <path fill="var(--fin-panel)" d="m30 39 50-22 50 22v49l-50 21-50-21Z"/>
        <path fill="var(--accent-soft)" d="m80 61 50-22v49l-50 21Z"/>
        <path d="M30 39l50 22v48m-21-82 51 21v17l-11 5V53L49 31M42 70l15 7m-15 1 9 4"/>
      </>}
    </g>
  </svg>
}

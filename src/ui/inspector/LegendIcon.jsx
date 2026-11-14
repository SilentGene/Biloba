// The Legend section's icon: a square, a circle and a triangle, each with a line beside it, like
// a legend's entries. Filled in the current color, as the other icons of the right-hand rail.
// The shapes are 1 unit apart; the triangle's line sits at its visual middle, a little below the
// middle of its box, because the triangle is narrow at the top.
export function LegendIcon({ size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="3" y="2.4" width="6" height="5.8" rx="0.9" />
      <circle cx="6" cy="12.3" r="3.1" />
      <path d="M6 16.9 9.4 22.1H2.6Z" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M13 5.3h8.5" />
        <path d="M13 12.3h8.5" />
        <path d="M13 19.6h8.5" />
      </g>
    </svg>
  );
}

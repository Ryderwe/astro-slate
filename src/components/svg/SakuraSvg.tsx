/**
 * Minimalist geometric diamond/compass accent mark used across section dividers,
 * year rules, and series headers. Component name kept as SakuraSVG for compatibility.
 */
export default function SakuraSVG({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="12"
        y="3"
        width="12.73"
        height="12.73"
        rx="2"
        transform="rotate(45 12 3)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect x="12" y="8.2" width="5.37" height="5.37" rx="1" transform="rotate(45 12 8.2)" fill="currentColor" />
    </svg>
  );
}

/** Símbolo de Mesavia: dos mesas unidas por un camino que dibuja la M. */
export default function Brand({ size = 42, invert }: { size?: number; invert?: boolean }) {
  const [bg, fg] = invert ? ["#4b1248", "#ffc629"] : ["#ffc629", "#4b1248"];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Mesavia">
      <rect width="48" height="48" rx="13" fill={bg} />
      <path d="M12 35V17l12 11 12-11v18" fill="none" stroke={fg} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="14.5" r="4" fill={fg} />
      <circle cx="36" cy="14.5" r="4" fill={fg} />
    </svg>
  );
}

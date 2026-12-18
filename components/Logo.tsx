export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span
      className="relative inline-flex items-center justify-center rounded-[30%] text-white shadow-lg"
      style={{ width: size, height: size, background: "linear-gradient(135deg, var(--mode), var(--mode-2))", boxShadow: "0 6px 20px -6px var(--mode)" }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <circle cx="12" cy="13.5" r="7" />
        <path d="M12 13.5V9.5M9.5 3h5" />
      </svg>
    </span>
  );
}

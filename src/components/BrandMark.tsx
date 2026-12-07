interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
}

export function BrandMark({ size = "md", inverted = false }: BrandMarkProps) {
  const dims =
    size === "sm"
      ? "h-9 w-9 rounded-[10px]"
      : size === "lg"
        ? "h-11 w-11 rounded-[12px]"
        : "h-10 w-10 rounded-[11px]";

  const iconSize = size === "sm" ? 22 : size === "lg" ? 28 : 24;
  const bg = inverted
    ? "bg-white ring-1 ring-slate-200"
    : "bg-gradient-to-br from-[#0F172A] to-[#1E293B] ring-1 ring-white/15";

  return (
    <span
      className={`inline-flex ${dims} shrink-0 items-center justify-center shadow-[0_2px_8px_rgba(15,23,42,0.22)] ${bg}`}
      aria-hidden="true"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          x="3.5"
          y="3.5"
          width="25"
          height="25"
          rx="7"
          stroke={inverted ? "#CBD5E1" : "#334155"}
          strokeWidth="1.5"
        />
        <path
          d="M7 16H11.5L14.2 9.5L18.2 22.5L21 16H25"
          stroke={inverted ? "#059669" : "#34D399"}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="25"
          cy="16"
          r="2"
          fill={inverted ? "#0F172A" : "#FFFFFF"}
        />
      </svg>
    </span>
  );
}

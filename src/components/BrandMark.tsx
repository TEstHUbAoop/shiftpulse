interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
}

export function BrandMark({ size = "md", inverted = false }: BrandMarkProps) {
  const dims =
    size === "sm"
      ? "h-7 w-7 rounded-[7px]"
      : size === "lg"
        ? "h-10 w-10 rounded-[10px]"
        : "h-8 w-8 rounded-[8px]";

  const iconSize = size === "sm" ? 18 : size === "lg" ? 24 : 20;
  const bg = inverted
    ? "bg-white ring-1 ring-white/20"
    : "bg-[#101828] ring-1 ring-[#101828]/10";
  const ringStroke = inverted ? "#CBD5E1" : "#344054";
  const pulseStroke = inverted ? "#067647" : "#32D583";
  const dotFill = inverted ? "#101828" : "#FFFFFF";

  return (
    <span
      className={`inline-flex ${dims} shrink-0 items-center justify-center shadow-[0_1px_3px_rgba(16,24,40,0.16)] ${bg}`}
      aria-hidden="true"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle
          cx="14"
          cy="14"
          r="10.25"
          stroke={ringStroke}
          strokeWidth="1.5"
        />
        <path
          d="M5.5 14H9.4L11.8 8.6L15.8 19.2L18.2 14H22.5"
          stroke={pulseStroke}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22.5" cy="14" r="1.6" fill={dotFill} />
      </svg>
    </span>
  );
}

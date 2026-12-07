interface BrandMarkProps {
  size?: "sm" | "md";
  inverted?: boolean;
}

export function BrandMark({ size = "md", inverted = false }: BrandMarkProps) {
  const box = size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const bg = inverted
    ? "bg-white text-[#101828]"
    : "bg-[#101828] text-white";

  return (
    <span
      className={`inline-flex ${box} shrink-0 items-center justify-center rounded-[7px] shadow-[0_1px_2px_rgba(16,24,40,0.12)] ${bg}`}
      aria-hidden="true"
    >
      <svg
        width={size === "sm" ? 15 : 17}
        height={size === "sm" ? 15 : 17}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M3 12H7.2L9.8 6.5L14.2 17.5L16.8 12H21"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

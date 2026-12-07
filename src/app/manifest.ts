import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ShiftPulse — Async Proof-of-Work & Cross-Border Ledger",
    short_name: "ShiftPulse",
    description:
      "Trust-first shift timer without spyware, automated client standups, multi-timezone matrix, and cross-border BIR tax ledger.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#090B10",
    theme_color: "#090B10",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}

import { Polar } from "@polar-sh/sdk";

export function getPolarServer(): "sandbox" | "production" {
  return process.env.POLAR_SERVER === "production" ? "production" : "sandbox";
}

export function getPolarClient() {
  return new Polar({
    accessToken: process.env.POLAR_ACCESS_TOKEN ?? "",
    server: getPolarServer(),
  });
}

export function getProProductId(): string {
  return (
    process.env.POLAR_PRO_PRODUCT_ID ||
    process.env.NEXT_PUBLIC_POLAR_PRO_PRODUCT_ID ||
    ""
  );
}

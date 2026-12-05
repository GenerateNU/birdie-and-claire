export const STORE_URL = "https://birdieandclaire.com";

export function shoppingUrl(value: string): string {
  const url = new URL(value);
  url.searchParams.set("utm_source", "outfit_app");
  url.searchParams.set("utm_medium", "referral");

  return url.toString();
}

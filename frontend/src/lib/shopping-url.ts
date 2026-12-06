export const STORE_URL = "https://birdieandclaire.com";

export const STORE_PRODUCT_URL = `${STORE_URL}/products`;

export function shoppingUrl(value: string): string {
  const url = new URL(value);
  url.searchParams.set("utm_source", "outfit_app");
  url.searchParams.set("utm_medium", "referral");

  return url.toString();
}

import { describe, expect, test } from "bun:test";

import { shoppingUrl } from "@/lib/shopping-url";

describe("shoppingUrl", () => {
  test("adds attribution to a store URL", () => {
    expect(shoppingUrl("https://birdieandclaire.com")).toBe(
      "https://birdieandclaire.com/?utm_source=outfit_app&utm_medium=referral",
    );
  });

  test("preserves cart parameters and fragments and replaces duplicate attribution", () => {
    const result = shoppingUrl(
      "https://birdieandclaire.com/cart/123:1?discount=SAVE&utm_source=old&utm_source=other&utm_medium=old#cart",
    );

    const url = new URL(result);

    expect(url.searchParams.get("discount")).toBe("SAVE");
    expect(url.searchParams.getAll("utm_source")).toEqual(["outfit_app"]);
    expect(url.searchParams.getAll("utm_medium")).toEqual(["referral"]);
    expect(url.hash).toBe("#cart");
    expect(shoppingUrl(result)).toBe(result);
  });
});

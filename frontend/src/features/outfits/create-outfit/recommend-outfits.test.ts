import { describe, expect, test } from "bun:test";

import { isRateLimited } from "@/features/outfits/create-outfit/recommend-outfits";

describe("isRateLimited", () => {
  test("counts a 429 as rate limited", () => {
    expect(isRateLimited({ status: 429, title: "Too Many Requests" })).toBe(true);
  });

  test("does not count any other status", () => {
    expect(isRateLimited({ status: 500 })).toBe(false);
    expect(isRateLimited({ status: 422 })).toBe(false);
    expect(isRateLimited({ status: 401 })).toBe(false);
  });

  test("does not count a failure that has no status, such as a dropped connection", () => {
    expect(isRateLimited({ detail: "Failed to fetch" })).toBe(false);
    expect(isRateLimited({})).toBe(false);
    expect(isRateLimited(null)).toBe(false);
    expect(isRateLimited(undefined)).toBe(false);
  });
});

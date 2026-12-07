import { describe, expect, test } from "bun:test";

import { isNotFound, retryUnlessNotFound } from "@/lib/not-found";

describe("isNotFound", () => {
  test("is true for a 404 and for a 422, which names no valid ID", () => {
    expect(isNotFound({ status: 404 })).toBe(true);
    expect(isNotFound({ status: 422 })).toBe(true);
  });

  test("is false for other failures and for no error", () => {
    expect(isNotFound({ status: 500 })).toBe(false);
    expect(isNotFound(null)).toBe(false);
  });
});

describe("retryUnlessNotFound", () => {
  test("never retries a missing one", () => {
    expect(retryUnlessNotFound(0, { status: 404 })).toBe(false);
  });

  test("retries other failures up to three times", () => {
    expect(retryUnlessNotFound(2, { status: 500 })).toBe(true);
    expect(retryUnlessNotFound(3, { status: 500 })).toBe(false);
  });
});

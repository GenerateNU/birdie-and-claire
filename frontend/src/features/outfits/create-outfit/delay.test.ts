import { describe, expect, test } from "bun:test";

import { delay } from "@/features/outfits/create-outfit/delay";

describe("delay", () => {
  test("waits at least the given time", async () => {
    const start = performance.now();

    await delay(20, new AbortController().signal);

    expect(performance.now() - start).toBeGreaterThanOrEqual(20);
  });

  test("rejects with an AbortError when aborted while waiting", async () => {
    const controller = new AbortController();
    const waiting = delay(20, controller.signal);

    controller.abort();

    await expect(waiting).rejects.toMatchObject({ name: "AbortError" });
  });

  test("rejects at once when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(delay(20, controller.signal)).rejects.toMatchObject({ name: "AbortError" });
  });
});

import { describe, expect, test } from "bun:test";
import { defaultParseSearch } from "@tanstack/react-router";
import { z } from "zod";

import { repeatedSearchParam, stringifySearch, uuidsSearchParam } from "@/lib/search-params";

describe("stringifySearch", () => {
  test("repeats the key for each value in an array", () => {
    expect(stringifySearch({ collection: ["a", "b"] })).toBe("?collection=a&collection=b");
  });

  test("leaves out an empty array and undefined", () => {
    expect(stringifySearch({ collection: [], category: undefined })).toBe("");
  });

  test("writes other values as the default does", () => {
    expect(stringifySearch({ q: "linen shirt", page: 2, open: true })).toBe(
      "?q=linen+shirt&page=2&open=true",
    );
  });

  test("round-trips through the default parser", () => {
    const search = { collection: ["a", "b"], q: "x", page: 2 };

    expect(defaultParseSearch(stringifySearch(search))).toEqual(search);
  });

  test("leaves array values unquoted, so the parser reads a numeric one as a number", () => {
    expect(stringifySearch({ collection: ["123"] })).toBe("?collection=123");
    expect(defaultParseSearch("?collection=123&collection=a")).toEqual({
      collection: [123, "a"],
    });
  });
});

describe("repeatedSearchParam", () => {
  const collections = repeatedSearchParam(z.coerce.string());
  const categories = repeatedSearchParam(z.enum(["tops", "shoes"]));

  test("reads a missing param as an empty list", () => {
    expect(collections.parse(undefined)).toEqual([]);
  });

  test("reads one value as a list of one, as an old single-value link gives", () => {
    expect(collections.parse("a")).toEqual(["a"]);
  });

  test("keeps a number the router parsed from a numeric value as a string", () => {
    expect(collections.parse(123)).toEqual(["123"]);
    expect(collections.parse(["a", 123])).toEqual(["a", "123"]);
  });

  test("drops repeats", () => {
    expect(collections.parse(["a", "b", "a"])).toEqual(["a", "b"]);
  });

  test("drops values the item schema rejects", () => {
    expect(categories.parse(["tops", "hats", 7])).toEqual(["tops"]);
    expect(categories.parse("hats")).toEqual([]);
  });

  test("drops a number the router parsed when the item schema doesn't coerce", () => {
    const ids = repeatedSearchParam(z.uuid());
    const id = crypto.randomUUID();

    expect(ids.parse(defaultParseSearch(`?collection=${id}&collection=123`).collection)).toEqual([
      id,
    ]);
    expect(ids.parse("not-a-uuid")).toEqual([]);
  });

  test("lowercases UUIDs and drops a repeat that differs only in case", () => {
    const id = crypto.randomUUID();

    expect(uuidsSearchParam.parse([id.toUpperCase(), id])).toEqual([id]);
  });

  test("reads the URLs the router makes", () => {
    expect(collections.parse(defaultParseSearch("?collection=a&collection=b").collection)).toEqual([
      "a",
      "b",
    ]);
    expect(collections.parse(defaultParseSearch("?collection=a").collection)).toEqual(["a"]);
  });

  test("reads a missing key in a search schema as an empty list", () => {
    const search = z.object({ collection: collections });

    expect(search.parse({})).toEqual({ collection: [] });
  });
});

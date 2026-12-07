import { defaultStringifySearch, type SearchSerializer } from "@tanstack/react-router";
import { z } from "zod";

// Every route's search, whatever its validateSearch made of it.
type RouterSearch = Parameters<SearchSerializer>[0];

/**
 * The router's default stringifySearch, except that an array becomes the key repeated, as in
 * `?collection=a&collection=b`, instead of one JSON value. The default parser already reads a
 * repeated key back as an array, so links stay readable and match how the API takes lists.
 */
export function stringifySearch(search: RouterSearch): string {
  const arrays: [string, unknown[]][] = [];
  const others: RouterSearch = {};

  for (const [key, value] of Object.entries(search)) {
    if (Array.isArray(value)) {
      arrays.push([key, value]);
    } else {
      others[key] = value;
    }
  }

  const params = new URLSearchParams(defaultStringifySearch(others));

  for (const [key, values] of arrays) {
    for (const value of values) {
      // Plain, not JSON-quoted like a lone value: the default parser leaves a repeated key's values
      // unparsed, so quotes would come back as part of the value. It still reads "123" as a number,
      // so an item schema for values that can look numeric has to coerce.
      params.append(key, String(value));
    }
  }

  const query = params.toString();

  return query === "" ? "" : `?${query}`;
}

/**
 * A search param that may repeat, read as a list without duplicates. It takes one value too, so a
 * link from before the param could repeat still works, and a value `item` rejects is dropped.
 */
export function repeatedSearchParam<Item extends z.ZodType>(item: Item) {
  // No check here: the transform validates each value, so a bad one is dropped rather than failing
  // the whole search. The type only tells navigate what it may pass.
  return (
    z
      .custom<z.input<Item> | z.input<Item>[]>()
      // Optional before the transform, so navigate can leave the param out and it still reads as [].
      .optional()
      .transform((raw): z.output<Item>[] => {
        const values: unknown[] = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];

        const parsed = values.flatMap((value) => {
          const result = item.safeParse(value);

          return result.success ? [result.data] : [];
        });

        return [...new Set(parsed)];
      })
  );
}

/**
 * A repeated search param of UUIDs, lowercased so they compare equal to the IDs the API returns. A
 * hand-typed uppercase ID would otherwise filter the list but leave its menu row unchecked.
 */
export const uuidsSearchParam = repeatedSearchParam(z.uuid().transform((id) => id.toLowerCase()));

import { zUpdateOutfitInputBody } from "@/api/generated/zod.gen";

// The body's tags are optional and nullable because a PATCH can leave them out; the field here always has a list.
export const tagsSchema = zUpdateOutfitInputBody.shape.tags.unwrap().unwrap();

/** Whether two tag lists hold the same tags in the same order. */
export function sameTags(a: string[], b: string[]) {
  return a.length === b.length && a.every((tag, index) => tag === b[index]);
}

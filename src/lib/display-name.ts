import { z } from "zod";

const namePattern = /^\p{L}[\p{L}\p{M} .'-]*[\p{L}\p{M}.]$/u;
const urlPattern =
  /(?:https?:\/\/|www\.)|(?:^|[\s.])[\p{L}\p{M}\p{N}-]+\.[\p{L}]{2,}(?:\/|$)/iu;

export const normalizeDisplayName = (value: string): string =>
  value.normalize("NFC").trim().replace(/\s+/gu, " ");

export const displayNameSchema = z
  .string()
  .transform(normalizeDisplayName)
  .refine((value) => {
    const length = Array.from(value).length;
    return length >= 2 && length <= 60;
  })
  .refine((value) => namePattern.test(value))
  .refine((value) => !urlPattern.test(value));

export const validateDisplayName = (value: string) =>
  displayNameSchema.safeParse(value);

"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  localeCookieMaxAge,
  localeCookieName,
  locales,
} from "./config";
import { assertSameOrigin } from "../lib/security";

const localeSchema = z.enum(locales);

export const setLocaleAction = async (input: string): Promise<void> => {
  assertSameOrigin(await headers());
  const locale = localeSchema.safeParse(input);
  if (!locale.success) {
    throw new Error("Unsupported language choice");
  }

  const cookieStore = await cookies();
  cookieStore.set(localeCookieName, locale.data, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: localeCookieMaxAge,
  });
  revalidatePath("/");
};

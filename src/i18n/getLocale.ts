import { cookies, headers } from "next/headers";
import {
  defaultLocale,
  isLocale,
  localeCookieName,
  type Locale,
} from "./config";

export const getLocale = async (): Promise<Locale> => {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get(localeCookieName)?.value;
  if (isLocale(savedLocale)) {
    return savedLocale;
  }

  const requestHeaders = await headers();
  return requestHeaders.get("accept-language")?.toLowerCase().startsWith("hy")
    ? "hy"
    : defaultLocale;
};

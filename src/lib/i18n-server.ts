import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LANGUAGE, languageSchema } from "@/lib/language";

export async function getRequestLanguage() {
  const store = await cookies();
  return languageSchema.catch(DEFAULT_LANGUAGE).parse(store.get("valuelens_locale")?.value);
}

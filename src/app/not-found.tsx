import Link from "next/link";
import { Button } from "@/components/ui/button";
import { translate } from "@/lib/i18n";
import { getRequestLanguage } from "@/lib/i18n-server";

export default async function NotFound() {
  const language = await getRequestLanguage();
  const t = translate.bind(null, language);
  return <main id="main-content" tabIndex={-1} className="mx-auto grid min-h-[70vh] max-w-xl place-items-center px-4 text-center"><div><p className="font-mono text-sm font-semibold text-primary">404</p><h1 className="mt-3 text-3xl font-semibold">{t("notFound.title")}</h1><p className="mt-3 leading-7 text-muted-foreground">{t("notFound.description")}</p><Button asChild className="mt-6"><Link href="/">{t("notFound.home")}</Link></Button></div></main>;
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSelect } from "@/components/language-select";
import { useLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";

export function AppHeader() {
  const { t } = useLocale();
  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-background/92 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="ValueLens" className="flex min-h-11 items-center gap-2 rounded-lg font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Image src="/valuelens-icon.png" alt="" width={36} height={36} priority className="size-9 rounded-xl" />
          <span className="hidden min-[440px]:inline">ValueLens</span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageSelect />
          <ThemeToggle />
          <Button asChild size="sm">
            <Link href="/analyses/new"><Plus className="size-4" aria-hidden="true" /><span className="hidden sm:inline">{t("nav.newAnalysis")}</span><span className="sm:hidden">{t("nav.new")}</span></Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

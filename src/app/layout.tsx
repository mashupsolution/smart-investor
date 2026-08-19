import type { Metadata } from "next";
import { Fira_Code, Noto_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AppHeader } from "@/components/app-header";
import { LocaleProvider } from "@/components/locale-provider";
import { translate } from "@/lib/i18n";
import { getRequestLanguage } from "@/lib/i18n-server";

const notoSans = Noto_Sans({ subsets: ["latin", "vietnamese"], weight: "variable", style: "normal", variable: "--font-noto-sans", display: "swap" });
const firaCode = Fira_Code({ subsets: ["latin"], variable: "--font-fira-code", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  return {
    title: { default: "ValueLens", template: "%s · ValueLens" },
    description: translate(language, "app.description"),
    icons: { icon: "/valuelens-icon.png" },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = await getRequestLanguage();
  return (
    <html lang={language} suppressHydrationWarning data-scroll-behavior="smooth">
      <body className={`${notoSans.variable} ${firaCode.variable} antialiased`}>
        <LocaleProvider initialLanguage={language}>
          <a href="#main-content" className="sr-only fixed left-4 top-4 z-[100] min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:flex focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">{translate(language, "nav.skipContent")}</a>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <AppHeader />
            {children}
          </ThemeProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}

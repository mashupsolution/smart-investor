import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageSelect } from "@/components/language-select";
import { LocaleProvider, useLocale } from "@/components/locale-provider";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

function CurrentLanguage() {
  const { language } = useLocale();
  return <output>{language}</output>;
}

describe("shared locale preference", () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = "valuelens_locale=; max-age=0; path=/";
    refresh.mockClear();
  });

  it("synchronizes selectors and mirrors the preference to storage and cookie", async () => {
    render(<LocaleProvider initialLanguage="en"><LanguageSelect /><LanguageSelect showLabel /><CurrentLanguage /></LocaleProvider>);
    const selectors = screen.getAllByRole("combobox");
    fireEvent.change(selectors[0], { target: { value: "vi" } });
    expect(selectors[1]).toHaveValue("vi");
    expect(screen.getByText("vi")).toBeInTheDocument();
    expect(localStorage.getItem("valuelens.locale")).toBe("vi");
    expect(document.cookie).toContain("valuelens_locale=vi");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("restores a valid localStorage preference when the cookie fallback differs", async () => {
    localStorage.setItem("valuelens.locale", "vi");
    render(<LocaleProvider initialLanguage="en"><CurrentLanguage /></LocaleProvider>);
    await waitFor(() => expect(screen.getByText("vi")).toBeInTheDocument());
    expect(document.cookie).toContain("valuelens_locale=vi");
  });
});

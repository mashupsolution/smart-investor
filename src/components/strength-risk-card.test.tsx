import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/components/locale-provider";
import { StrengthRiskCard } from "@/components/strength-risk-card";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("strength and risk card headers", () => {
  it("keeps a long Vietnamese strength title in a constrained wrapping column", () => {
    render(
      <LocaleProvider initialLanguage="vi">
        <StrengthRiskCard
          title="Lợi thế độc quyền hạ tầng sân bay quốc gia có khả năng duy trì trong dài hạn"
          explanation="Bằng chứng hỗ trợ."
          sourceIds={[]}
        />
      </LocaleProvider>,
    );
    const title = screen.getByRole("heading", { level: 3 });
    expect(title).toHaveTextContent("Lợi thế độc quyền hạ tầng sân bay quốc gia");
    expect(title).toHaveClass("min-w-0", "break-words", "col-start-2");
    expect(screen.getByText("Xem lý do")).toBeInTheDocument();
    expect(document.querySelector("[data-severity]")).toBeNull();
  });

  it.each(["high", "medium", "low"] as const)("places a %s risk badge in its own responsive grid cell", (severity) => {
    const { unmount } = render(
      <LocaleProvider initialLanguage="en">
        <StrengthRiskCard
          title="A materially long execution and cost-overrun risk title that must never overlap its badge"
          explanation="Evidence-backed risk explanation."
          sourceIds={[]}
          severity={severity}
        />
      </LocaleProvider>,
    );
    const badge = document.querySelector("[data-severity]");
    expect(badge).toHaveClass("col-start-2", "sm:col-start-3", "sm:row-start-1");
    expect(document.querySelector("[data-card-icon]")).toHaveClass("row-span-2");
    unmount();
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ValuationRange } from "@/components/valuation-range";
import { reportFixture } from "@/test/fixture";

describe("valuation range", () => {
  it("provides a readable text alternative for every marker", () => {
    render(<ValuationRange valuation={reportFixture.valuation} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(/Bear.*Entry.*Base.*Bull.*Market/);
    expect(screen.getByText(/Market:/)).toHaveTextContent("$110.00");
  });

  it("shows an explicit empty state when a range is unavailable", () => {
    const sparse = { ...reportFixture.valuation, bearValue: null, baseValue: null, bullValue: null, currentPrice: null, preferredEntryPrice: null };
    render(<ValuationRange valuation={sparse} />);
    expect(screen.getByText(/not available/)).toBeInTheDocument();
  });
});

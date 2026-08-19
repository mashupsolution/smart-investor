import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("history and analysis intake are keyboard-reachable", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Turn CLI research/ })).toBeVisible();
  await page.getByRole("link", { name: /Analyze a company/ }).click();
  await expect(page.getByRole("heading", { name: "Analyze a company" })).toBeVisible();
  await page.getByLabel("Ticker").fill("AAPL");
  await expect(page.getByRole("button", { name: "Start analysis" })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("English and Vietnamese share one persistent preference", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: "Language" }).selectOption("vi");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("heading", { name: /Biến nghiên cứu CLI/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("valuelens.locale"))).toBe("vi");
  expect((await context.cookies()).find((cookie) => cookie.name === "valuelens_locale")?.value).toBe("vi");

  await page.reload();
  await expect(page.getByRole("combobox", { name: "Ngôn ngữ" })).toHaveValue("vi");
  await page.locator('a[href="/analyses/new"]').first().click();
  await expect(page.getByText("Ngôn ngữ báo cáo", { exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Ngôn ngữ" }).last()).toHaveValue("vi");
  await page.evaluate(() => document.fonts.ready);
  expect((await page.locator("body").evaluate((element) => getComputedStyle(element).fontFamily)).toLowerCase()).toContain("noto");
  expect((await page.locator(".font-mono").first().evaluate((element) => getComputedStyle(element).fontFamily)).toLowerCase()).toContain("fira");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("completed reports disclose evidence without overflowing", async ({ page }) => {
  const response = await page.request.get("/api/analyses?status=completed&limit=1");
  const body = await response.json() as { analyses: Array<{ id: string }> };
  test.skip(body.analyses.length === 0, "No completed local report is available");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/analyses/${body.analyses[0].id}`);
  const verdict = page.getByRole("button", { name: /Why this verdict|Vì sao có kết luận/ });
  await verdict.focus();
  await page.keyboard.press("Enter");
  await expect(verdict).toHaveAttribute("aria-expanded", "true");
  const evidenceLink = page.locator('a[href^="#source-"]').first();
  if (await evidenceLink.count()) {
    const sourceId = (await evidenceLink.getAttribute("href"))?.slice(1);
    await evidenceLink.click();
    if (sourceId) await expect(page.locator(`#${sourceId}`)).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
});

test("core layouts fit every supported breakpoint", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "One Chromium pass covers explicit viewport sizes");
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/analyses/new");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect((await page.screenshot()).byteLength).toBeGreaterThan(10_000);
  }
  await page.setViewportSize({ width: 812, height: 375 });
  await page.goto("/analyses/new");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addStyleTag({ content: "html { font-size: 20px !important; }" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: /Switch to dark theme|Chuyển sang giao diện tối/ }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  const darkAccessibility = await new AxeBuilder({ page }).analyze();
  expect(darkAccessibility.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
});

test("strength and risk card titles never overlap adjacent content", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "One Chromium pass covers explicit viewport sizes");
  const response = await page.request.get("/api/analyses?status=completed&limit=1");
  const body = await response.json() as { analyses: Array<{ id: string }> };
  test.skip(body.analyses.length === 0, "No completed local report is available");

  async function expectSeparatedCardGeometry() {
    const geometry = await page.locator("#risks").evaluate((section) => {
      const rect = (element: Element | null) => element?.getBoundingClientRect() ?? null;
      const overlaps = (first: DOMRect | null, second: DOMRect | null) => Boolean(first && second && first.left < second.right && first.right > second.left && first.top < second.bottom && first.bottom > second.top);
      const cardGeometry = (kind: "strength" | "risk") => {
        const card = section.querySelector(`[data-strength-risk-card="${kind}"]`);
        const cardRect = rect(card);
        const icon = rect(card?.querySelector("[data-card-icon]") ?? null);
        const title = rect(card?.querySelector("[data-card-title]") ?? null);
        const severity = rect(card?.querySelector("[data-severity]") ?? null);
        const disclosure = rect(card?.querySelector("button[aria-expanded]") ?? null);
        return {
          present: Boolean(cardRect && icon && title && disclosure),
          iconTitleOverlap: overlaps(icon, title),
          titleSeverityOverlap: overlaps(title, severity),
          disclosureClearsHeader: Boolean(disclosure && icon && title && disclosure.top >= Math.max(icon.bottom, title.bottom, severity?.bottom ?? 0)),
        };
      };
      const heading = rect(section.querySelector("h2"));
      const firstCard = rect(section.querySelector('[data-strength-risk-card="strength"]'));
      return {
        headingClearsCard: Boolean(heading && firstCard && firstCard.top >= heading.bottom),
        strength: cardGeometry("strength"),
        risk: cardGeometry("risk"),
      };
    });
    expect(geometry.headingClearsCard).toBe(true);
    for (const card of [geometry.strength, geometry.risk]) {
      expect(card.present).toBe(true);
      expect(card.iconTitleOverlap).toBe(false);
      expect(card.titleSeverityOverlap).toBe(false);
      expect(card.disclosureClearsHeader).toBe(true);
    }
  }

  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/analyses/${body.analyses[0].id}`);
    await expectSeparatedCardGeometry();
  }

  await page.setViewportSize({ width: 375, height: 900 });
  await page.addStyleTag({ content: "#risks [data-card-title] { font-size: 200% !important; line-height: 1.3 !important; }" });
  await expectSeparatedCardGeometry();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

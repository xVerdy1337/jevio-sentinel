import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("onboard, investigate and review", async ({ page }) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const check = async () => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
      [],
    );
  };
  const fits = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  await page.setViewportSize({ width: 1440, height: 970 });
  await page.goto("/");
  await page.getByLabel("Password").fill("test-local-only");
  await check();
  await btn("Sign in").click();
  await btn("Add host").click();
  await btn("Generate token").click();
  await expect(btn("Copy")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(btn("Add host")).toBeFocused();
  await btn("Load demo").click();
  await expect(page.getByText("High memory usage")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page
      .locator(".gridline span")
      .evaluateAll((els) => els.every((el) => el.clientHeight < 24)),
  ).toBe(true);
  await page.screenshot({ path: "test-results/overview.png", fullPage: true });
  await check();
  await page.setViewportSize({ width: 320, height: 800 });
  await fits();
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  await page.getByText("High memory usage").click();
  await expect(page.getByText("Root cause analysis")).toBeVisible();
  await fits();
  await check();
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.screenshot({ path: "test-results/report.png", fullPage: true });
  await page.setViewportSize({ width: 320, height: 800 });
  await btn("Acknowledge").click();
  await btn("Approve plan").click();
  await expect(page.getByText(/Plan approved ·/)).toBeVisible();
  await btn("Run investigation").click();
  await expect(page.getByLabel("Investigation history")).toBeVisible();
  await btn("Resolve").click();
  await btn("Confirm resolution").click();
  await expect(page.getByText("resolved", { exact: true })).toBeVisible();
  await btn("Toggle navigation").click();
  await btn("Sign out").click();
  await expect(btn("Sign in")).toBeVisible();
});

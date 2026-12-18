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
  await expect(btn("Войти")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.getByLabel("Пароль").fill("wrong");
  await btn("Войти").click();
  await expect(page.getByRole("alert")).toContainText(
    "Проверьте имя пользователя",
  );
  await btn("Язык").click();
  await expect(btn("Русский")).toHaveAttribute("aria-pressed", "true");
  await check();
  await page.keyboard.press("Escape");
  await expect(btn("Язык")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(btn("English")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(btn("Language")).toBeFocused();
  await expect(page.getByRole("alert")).toContainText("Check your username");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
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
  const database = page.locator(".machine").filter({ hasText: "db-primary" });
  await database.click();
  await expect(database).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".hostpick option:checked")).toContainText(
    "db-primary",
  );
  await page.getByLabel("Chart time range").selectOption("15");
  const selectedHost = await page.getByLabel("Chart host").inputValue();
  await btn("Language").click();
  await page.locator("h1").click();
  await expect(page.locator(".language-options")).toHaveAttribute("inert", "");
  await expect(page.locator(".language-options")).toBeHidden();
  await expect(btn("Language")).toHaveAttribute("aria-expanded", "false");
  await btn("Language").click();
  await btn("Русский").click();
  await expect(page.getByLabel("Сервер на графике")).toHaveValue(selectedHost);
  await expect(page.getByLabel("Период графика")).toHaveValue("15");
  await expect(page.locator(".legend")).toContainText(/Память.*\d,\d%/);
  await page.reload();
  await expect(btn("Добавить сервер")).toBeVisible();
  await page.screenshot({
    path: "test-results/overview-ru.png",
    fullPage: true,
  });
  await check();
  await btn("Свернуть меню").click();
  await expect(btn("Развернуть меню")).toBeVisible();
  await btn("Развернуть меню").click();
  await expect(page.locator(".main")).toHaveCSS("transform", "none");
  await btn("Свернуть меню").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("aside")).toHaveCSS("width", "68px");
  await page.reload();
  await expect(btn("Развернуть меню")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await check();
  await page.screenshot({ path: "test-results/compact.png", fullPage: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await btn("Обновить данные").hover();
  await page.mouse.down();
  await expect(btn("Обновить данные")).toHaveCSS("scale", "none");
  await page.mouse.up();
  await expect(page.locator(".refresh svg")).toHaveCSS("rotate", "none");
  await btn("Развернуть меню").click();
  await expect(page.locator("aside")).toHaveCSS("width", "224px");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("link", { name: "Инструкции" }).click();
  await page.getByText("Нехватка памяти", { exact: true }).click();
  await expect(page.getByText(/Сравните объём занятой/)).toBeVisible();
  await page.getByRole("link", { name: "Обзор" }).click();
  await page.setViewportSize({ width: 320, height: 800 });
  await fits();
  await page.getByText("Высокое потребление памяти").click();
  await expect(page.getByText("Анализ первопричины")).toBeVisible();
  await expect(page.getByText(/Рост потребления памяти/).first()).toBeVisible();
  await expect(page.getByText("api-service ERROR out of memory")).toBeVisible();
  await expect(btn("Одобрить план")).toBeVisible();
  await fits();
  await check();
  await btn("Язык").click();
  await fits();
  await btn("English").click();
  await expect(page.getByText("Root cause analysis")).toBeVisible();
  await page.getByRole("link", { name: "Incidents" }).click();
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
  await expect(page.locator("nav a").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(btn("Toggle navigation")).toBeFocused();
  await expect(page.locator("aside")).toHaveAttribute("inert", "");
  await btn("Toggle navigation").click();
  await btn("Sign out").click();
  await expect(btn("Sign in")).toBeVisible();
});

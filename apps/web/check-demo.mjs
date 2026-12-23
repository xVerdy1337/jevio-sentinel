import { chromium, expect } from "@playwright/test";
import { preview } from "vite";

const server = process.argv[2]
  ? null
  : await preview({
      build: { outDir: "demo-dist" },
      preview: { host: "127.0.0.1", port: 4191, proxy: {} },
    });
const browser = await chromium.launch({
  executablePath: process.env.PW_BROWSER,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.url().includes("/api/")) errors.push(r.url());
  });
  page.setDefaultTimeout(8000);
  await page.goto(process.argv[2] || server.resolvedUrls.local[0]);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const rows = page.locator(".active-duration");
  await expect(rows).toHaveCount(3);
  await page
    .locator(".active-list")
    .getByRole("button", { name: /Взять в работу/ })
    .first()
    .click();
  await expect(page.locator(".active-owner").first()).toContainText("admin");
  await rows.first().click();
  await button("Подтвердить инцидент").click();
  await expect(page.locator(".badge.confirmed")).toBeVisible();
  await page.locator(".plan input").first().check();
  await button("Одобрить план").click();
  await expect(page.locator(".approved")).toBeVisible();
  await button("Закрыть инцидент").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Подтвердить закрытие" })
    .click();
  await expect(page.locator(".badge.resolved")).toBeVisible();
  await button("Сбросить демо").click();
  await expect(rows).toHaveCount(3);
  await page.locator(".active-list .heading a").click();
  const open = page.locator('details[data-status="open"]');
  const assigned = page.locator('details[data-status="acknowledged"]');
  await open.locator("summary").click();
  await button("Открытые").click();
  await expect(open.locator(".incident-row:visible")).toHaveCount(3);
  await button("Все").click();
  await open.locator(".row-actions button").first().dblclick({ delay: 80 });
  await expect(assigned.locator(".incident-row")).toHaveCount(1);
  await expect(open.locator(".incident-row")).toHaveCount(2);
  await expect(assigned).toContainText("queue-worker");
  await expect(assigned).toContainText("admin");
  await button("Сбросить демо").click();
  await expect(rows).toHaveCount(3);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
  }
  await page.evaluate(() => (location.hash = "Runbooks"));
  await button("Новая инструкция").click();
  await page.locator('dialog textarea[name="title"]').fill("Пробная");
  await page.locator("dialog .step-field textarea").fill("Тест");
  await button("Создать инструкцию").click();
  await expect(page.locator(".book-steps li")).toHaveText("Тест");
  await button("Изменить").click();
  await page.locator('dialog textarea[name="title"]').fill("Обновлённая");
  await button("Сохранить изменения").click();
  await expect(button("Обновлённая")).toBeVisible();
  await button("Удалить").click();
  await button("Отмена").click();
  await button("Удалить").click();
  await page.locator("dialog .danger").click();
  await expect(button("Обновлённая")).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
  expect(errors).toEqual([]);
  console.log("Demo passed", page.url());
} finally {
  await browser.close();
  await server?.close();
}

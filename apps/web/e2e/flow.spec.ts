import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("onboard, investigate and review", async ({ page }) => {
  page.setDefaultTimeout(4500);
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const check = async () => {
    // Audit the settled state, not an intermediate opacity during entry.
    await page.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map((a) => a.finished));
    });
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
  // Fixed navigation follows the viewport, even in a full-page screenshot.
  const captureOverview = async (name: string) => {
    const viewport = page.viewportSize()!;
    const bottomGap = () =>
      page
        .locator("aside .user")
        .evaluate((el) => innerHeight - el.getBoundingClientRect().bottom);
    expect(await bottomGap()).toBe(0);
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    try {
      await page.setViewportSize({ ...viewport, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(await bottomGap()).toBe(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBe(height);
      await page.screenshot({
        path: "test-results/" + name + ".png",
        animations: "disabled",
      });
    } finally {
      await page.setViewportSize(viewport);
    }
  };
  await page.setViewportSize({ width: 1440, height: 970 });
  await page.goto("/");
  await expect(btn("Войти")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/login-ru.png" });
  await btn("Включить светлую тему").click();
  await check();
  await btn("Включить тёмную тему").click();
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
  await page.getByRole("dialog").evaluate(async (dialog) => {
    await Promise.allSettled(dialog.getAnimations().map((a) => a.finished));
  });
  await page.keyboard.press("Tab");
  await page.mouse.move(340, 310);
  expect(
    await page.getByRole("dialog").evaluate((d) => d.getAnimations().length),
  ).toBe(0);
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
  await page.evaluate(() => window.scrollTo(0, 0));
  await captureOverview("overview");
  await check();
  const database = page.locator(".machine").filter({ hasText: "db-primary" });
  await expect(database.locator(".load-track")).toHaveCount(1);
  await expect(page.locator(".normal .peak")).toHaveCount(3);
  await expect(page.locator(".machine").first()).toContainText(
    "Stopped queue-worker",
  );
  await expect(page.locator(".machine").first()).not.toContainText("%");
  await expect(page.locator(".threshold")).toHaveText("90%");
  await expect(
    page.locator(".stat .hot").filter({ hasText: "1 stopped" }),
  ).toBeVisible();
  await database.click();
  await expect(database).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".plot-host")).toContainText("db-primary");
  await expect(database.locator(".host-reason")).toContainText("CPU");
  await expect(page.locator(".machine").first()).toContainText("worker-02");
  await expect(page.locator(".alarm")).toContainText("queue-worker");
  await page.locator(".plot").hover();
  await expect(page.locator(".readout")).toContainText("Memory");
  await page.locator(".chart summary").click();
  await expect(page.locator(".samples table")).toBeVisible();
  await expect(page.locator(".samples tbody tr")).toHaveCount(8);
  await btn("Older samples").click();
  await expect(page.locator(".sample-pages")).toContainText("9–16 of 61");
  await btn("Newer samples").click();
  await expect(btn("Newer samples")).toBeDisabled();
  await page.locator(".chart summary").click();
  await expect(page.locator(".legend strong")).toHaveCount(3);
  await btn("60 min").press("ArrowLeft");
  await expect(btn("30 min")).toBeFocused();
  await expect(btn("60 min")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(btn("30 min")).toHaveAttribute("aria-pressed", "true");
  await btn("30 min").press("ArrowRight");
  await expect(btn("60 min")).toBeFocused();
  await btn("15 min").click();
  await btn("Auto-refresh").click();
  await expect(btn("Auto-refresh")).toHaveAttribute("aria-pressed", "false");
  await btn("Auto-refresh").click();
  await btn("Language").click();
  await page.locator(".chart h2").click();
  await expect(page.locator(".language-options")).toHaveAttribute("inert", "");
  await expect(page.locator(".language-options")).toBeHidden();
  await expect(btn("Language")).toHaveAttribute("aria-expanded", "false");
  await btn("Language").click();
  await btn("Русский").click();
  await expect(page.locator(".plot-host")).toContainText("db-primary");
  await expect(page.locator(".period [aria-pressed=true]")).toContainText("15");
  await expect(page.locator(".legend")).toContainText(/Память.*\d,\d%/);
  await page.reload();
  await expect(btn("Добавить сервер")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(
    page.locator('aside [aria-label="Настройки"]:visible'),
  ).toHaveCount(1);
  await expect(btn("Настройки")).toBeVisible();
  await captureOverview("overview-ru");
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("textbox").fill("queue-worker");
  await page.mouse.move(420, 350);
  expect(
    await page.getByRole("dialog").evaluate((d) => d.getAnimations().length),
  ).toBe(0);
  await page.keyboard.press("Enter");
  await expect(page.locator("h1")).toContainText("queue-worker");
  await page.getByRole("link", { name: "Обзор", exact: true }).click();
  await expect(page.locator(".server-nav a")).toHaveCount(6);

  await btn("Включить светлую тему").click();
  await page.reload();
  await expect(btn("Включить тёмную тему")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await captureOverview("overview-light");
  await check();
  await btn("Включить тёмную тему").click();
  await check();
  await page.locator(".stats").screenshot({ path: "test-results/stats.png" });
  for (const width of [320, 375, 540, 768, 801, 1031, 1201, 1366, 1440]) {
    await page.setViewportSize({ width, height: 970 });
    await fits();
    await expect(page.locator("header .demo")).toBeVisible();
    await expect(page.locator(".active-row")).toHaveCount(3);
    expect(
      await page
        .locator(".active-link")
        .evaluateAll((links) =>
          links.every((link) => link.scrollWidth <= link.clientWidth),
        ),
    ).toBe(true);
    if (width === 320 || width === 1031)
      await page.screenshot({
        path: "test-results/view-" + width + ".png",
        animations: "disabled",
        fullPage: true,
      });
  }
  await expect(page.locator("aside .collapse")).toBeVisible();
  for (const selector of ["aside", ".sidebar-top", "header"]) {
    const bounds = await page.locator(selector).boundingBox();
    expect(bounds?.y).toBe(selector === "header" ? 1 : 0);
    if (selector === "aside") expect(bounds?.x).toBe(0);
    else expect(bounds!.height + bounds!.y).toBe(44);
  }
  await expect(page.locator(".fleet-group h3")).toHaveText([
    "Требуют внимания · 3",
    "В норме · 3",
  ]);
  await expect(page.locator(".normal .peak").first()).toHaveText("Диск 60%");
  await expect(page.locator(".machine").first()).toContainText(
    "Остановлен queue-worker",
  );
  const touch = await page
    .context()
    .browser()!
    .newPage({
      storageState: await page.context().storageState(),
      hasTouch: true,
      viewport: { width: 375, height: 812 },
    });
  try {
    let scenario = "critical";
    await touch.route("**/api/v1/dashboard", async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      const source = data.agents.find(
        (host: { hostname: string }) => host.hostname === "cache-01",
      );
      for (let i = 0; i < 44; i++)
        data.agents.push({
          ...source,
          id: "extra-" + i,
          hostname: "cache-extra-" + i,
        });
      const stopped = data.incidents.find(
        (i: { kind: string }) => i.kind === "crash",
      );
      const worker = data.agents.find(
        (h: { id: string }) => h.id === stopped.agent_id,
      );
      worker.containers.find(
        (c: { name: string }) => c.name === "queue-worker",
      ).state = "running";
      const memory = data.incidents.find(
        (i: { kind: string }) => i.kind === "ram",
      );
      data.agents
        .find((h: { id: string }) => h.id === memory.agent_id)
        .history.at(-1).ram = 42;
      for (let index = 0; index < 4; index++) {
        data.incidents.push({
          ...memory,
          id: "more-" + index,
          kind: "manual",
          title: "Test " + index,
          severity: "low",
          status: index === 3 ? "resolved" : "open",
        });
      }
      if (scenario !== "critical") {
        data.incidents =
          scenario === "clear"
            ? []
            : data.incidents.filter(
                (incident: { severity: string }) =>
                  incident.severity !== "critical",
              );
        if (scenario === "clear")
          data.agents
            .find(
              (host: { hostname: string }) => host.hostname === "db-primary",
            )
            .history.at(-1).cpu = 48;
      }
      await route.fulfill({ response, json: data });
    });
    await touch.goto(page.url());
    const toggle = touch.locator(".healthy-toggle");
    await expect(toggle).toContainText("47");
    await expect(touch.locator(".active-row")).toHaveCount(6);
    await expect(touch.locator(".active-list h2")).toContainText("6");
    await expect(
      touch.locator(".active-row").filter({ hasText: "Test 3" }),
    ).toHaveCount(0);
    await expect(touch.locator(".active-value").first()).toContainText(
      "Работает",
    );
    await expect(touch.locator(".active-value").nth(2)).toContainText(
      "42% из 90%",
    );
    await expect(touch.locator(".active-value .exceeded")).toHaveCount(1);
    await expect(touch.locator(".machine")).toHaveCount(3);
    await expect(touch.locator(".host-row a").first()).toHaveCSS(
      "opacity",
      "1",
    );
    await toggle.tap();
    await expect(touch.locator(".normal .machine")).toHaveCount(47);
    await toggle.tap();
    await expect(touch.locator(".machine")).toHaveCount(3);
    await expect(touch.locator(".incident-total.urgent strong")).toHaveText(
      "6",
    );
    for (const state of ["pending", "clear"]) {
      scenario = state;
      await touch.reload();
      await expect(
        touch.locator(".incident-total." + state + " strong"),
      ).toHaveText(state === "clear" ? "0" : "5");
      await expect(touch.locator(".alarm")).toHaveCount(0);
      await expect(touch.locator(".stats")).toContainText("Все запущены");
      await expect(touch.locator(".stats")).toContainText(
        state === "clear" ? "Нет ожидающих проверки" : "Нет критических",
      );
      expect(
        await touch
          .locator(".stat")
          .evaluateAll((items) =>
            items.every((item) => item.scrollWidth <= item.clientWidth),
          ),
      ).toBe(true);
      await touch
        .locator(".stats")
        .screenshot({ path: "test-results/stats-" + state + ".png" });
    }
    await touch.locator(".incident-total").tap();
    await expect(touch.locator("h1")).toHaveText("Инциденты");
  } finally {
    await touch.close();
  }
  await btn("Все серверы").click();
  await expect(
    page.locator(".host-comparison").first().locator(".comparison-value"),
  ).toHaveCount(3);
  await page.screenshot({
    path: "test-results/infrastructure.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: "Обзор", exact: true }).click();
  await btn("Свернуть меню").click();
  await expect(btn("Развернуть меню")).toBeVisible();
  await expect(page.locator(".main")).toHaveCSS("transform", "none");
  expect(
    await page
      .locator('nav a[href="#Settings"]')
      .evaluate((e) =>
        e
          .getAnimations()
          .some(
            (a) =>
              a instanceof Animation &&
              a.effect instanceof KeyframeEffect &&
              a.effect.getKeyframes().some((frame) => frame.transform),
          ),
      ),
  ).toBe(false);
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
  await page.locator("aside").screenshot({
    path: "test-results/rail.png",
    animations: "disabled",
  });
  await expect(page.getByRole("link", { name: "Настройки" })).toBeVisible();
  await captureOverview("compact");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await btn("Обновить данные").hover();
  await page.mouse.down();
  await expect(btn("Обновить данные")).toHaveCSS("scale", "none");
  await page.mouse.up();
  await expect(page.locator(".refresh svg")).toHaveCSS("rotate", "none");
  await btn("Развернуть меню").click();
  await expect(page.locator("aside")).toHaveCSS("width", "276px");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const worker = page.locator(".active-row").filter({ hasText: "worker-02" });
  const workerLink = page
    .locator(".host-row")
    .filter({ hasText: "worker-02" })
    .getByRole("link");
  await expect(workerLink).toHaveCSS("opacity", "0");
  await workerLink.locator("..").hover();
  await expect(workerLink).toHaveCSS("opacity", "1");
  await workerLink.click();
  await expect(page.locator("h1")).toHaveText("worker-02");
  await page.getByRole("link", { name: "Обзор", exact: true }).click();
  await expect(page.locator(".active-subject strong")).toHaveText([
    "Контейнер остановлен",
    "Высокая загрузка процессора",
    "Высокое потребление памяти",
  ]);
  await expect(page.locator(".active-value")).toHaveText([
    "Сейчас Не запущен",
    "Сейчас 93,9% из 90%",
    "Сейчас 96% из 90%",
  ]);
  await worker.getByRole("button", { name: /Взять в работу/ }).click();
  await expect(worker.locator(".active-owner")).toContainText("admin");
  await expect(worker.locator(".active-owner")).toContainText("В работе");
  await expect(page.locator(".alarm-owner")).toContainText("В работе · admin");
  await expect(page.locator(".alarm-actions button")).toHaveCount(0);
  await expect(worker.getByRole("button")).toHaveCount(0);
  await page
    .locator(".active-list")
    .screenshot({ path: "test-results/assigned.png" });
  await worker.locator(".active-duration").click();
  await expect(page.locator("h1")).toContainText("queue-worker");
  await btn("Подтвердить инцидент").click();
  await expect(page.locator(".badge.confirmed")).toBeVisible();
  await page.getByRole("link", { name: "Обзор", exact: true }).click();
  await expect(worker.locator(".active-owner")).toContainText("Подтверждён");
  await page.locator(".active-list .heading a").click();
  await expect(page.locator(".status-section")).toHaveCount(2);
  await page.screenshot({ path: "test-results/incidents-ru.png" });
  await btn("Подтверждённые").click();
  await expect(page.locator(".incident-row")).toHaveCount(1);
  await page.locator(".status-section summary").click();
  await expect(page.locator(".incident-row")).toBeHidden();
  await btn("Подтверждённые").click();
  await expect(page.locator(".incident-row")).toBeVisible();
  await btn("Все").click();
  await page.getByRole("link", { name: "Обзор", exact: true }).click();
  await page.locator(".alarm a").click();
  await expect(page.locator("h1")).toContainText("queue-worker");
  await page.getByRole("link", { name: "Инструкции" }).click();
  await expect(page.locator(".book-steps ol")).toBeVisible();
  const memoryBook = btn("Нехватка памяти");
  await memoryBook.click();
  await expect(memoryBook).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Сравните объём занятой/)).toBeVisible();
  await btn("Новая инструкция").click();
  await page.locator('dialog textarea[name="title"]').fill("Проверка");
  await page.locator("dialog .step-field textarea").fill("Первый\nВторой");
  await btn("Создать инструкцию").click();
  await expect(page.locator(".book-steps li")).toHaveCount(2);
  await btn("Изменить").click();
  await btn("Переместить шаг 2 вверх").click();
  await expect(page.locator("dialog .step-field textarea").first()).toHaveValue(
    "Второй",
  );
  await btn("Удалить шаг 2").click();
  await page.locator("dialog .step-field textarea").fill("Третий");
  await btn("Сохранить изменения").click();
  await expect(page.locator(".book-steps li")).toHaveText(["Третий"]);
  await page.reload();
  await btn("Проверка").click();
  await expect(page.locator(".book-steps li")).toHaveText(["Третий"]);
  await btn("Удалить").click();
  await page.locator("dialog .danger").click();
  await expect(btn("Проверка")).toHaveCount(0);
  await page.getByRole("link", { name: "Обзор" }).click();
  await page.setViewportSize({ width: 320, height: 800 });
  await fits();
  await page
    .locator(".active-list")
    .screenshot({ path: "test-results/active-mobile.png" });
  await page.getByText("Высокое потребление памяти").click();
  await expect(page.getByText("Анализ первопричины")).toBeVisible();
  await expect(page.getByText(/Рост потребления памяти/).first()).toBeVisible();
  await expect(page.getByText("api-service ERROR out of memory")).toBeVisible();
  await expect(btn("Одобрить план")).toBeVisible();
  await expect(page.locator(".changes .hot")).toHaveText(/^9\d,\d%$/);
  await page.locator(".history > summary").click();
  await expect(page.locator(".history .plot")).toBeVisible();
  await fits();
  await page.locator(".history > summary").click();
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
  await expect(page.locator(".investigation-side")).toHaveCSS(
    "overflow-y",
    "visible",
  );
  await expect(page.locator("html")).toHaveCSS("scrollbar-width", "none");
  await page.screenshot({ path: "test-results/report.png", fullPage: true });
  await page.setViewportSize({ width: 320, height: 800 });
  await btn("Acknowledge").click();
  await btn("Confirm incident").click();
  await expect(page.locator(".badge.confirmed")).toBeVisible();
  const step = page.locator(".step input").first();
  await step.check();
  await expect(page.locator(".timeline")).toContainText("Completed step 1");
  await page.reload();
  await expect(step).toBeChecked();
  await btn("Approve plan").click();
  await expect(page.getByText(/Plan approved ·/)).toBeVisible();
  await btn("Run investigation").click();
  await expect(page.getByLabel("Investigation history")).toBeVisible();
  await expect(step).toBeVisible();
  await expect(step).not.toBeChecked();
  await page.getByLabel("Investigation history").selectOption({ index: 1 });
  await expect(step).toBeChecked();
  await btn("Resolve").click();
  await btn("Confirm resolution").click();
  await expect(page.getByText("resolved", { exact: true })).toBeVisible();
  await btn("Toggle navigation").click();
  await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  await expect(page.locator("nav a").first()).toBeFocused();
  await expect(page.locator("aside")).toBeInViewport({ ratio: 0.99 });
  await page.screenshot({
    path: "test-results/menu-mobile.png",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await expect(btn("Toggle navigation")).toBeFocused();
  await expect(page.locator("aside")).toHaveAttribute("inert", "");
  await btn("Toggle navigation").click();
  await btn("Sign out").click();
  await expect(btn("Sign in")).toBeVisible();
});

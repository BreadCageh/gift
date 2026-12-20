import { test, expect } from "@playwright/test";

test("WebGL gift, prize, dialog, secret and replay", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 980, height: 740 });
  await page.goto("./");
  await expect(page.locator("main")).toHaveClass(/active/);
  await expect(page.locator(".objects canvas")).toBeVisible();
  const byName = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page).not.toHaveTitle(/موز|🍌/);
  await expect(
    page.locator("head meta[property='og:title']"),
  ).not.toHaveAttribute("content", /موز|🍌/);
  await expect(page.locator("link[rel=icon]")).toHaveAttribute(
    "href",
    /gift.svg/,
  );
  await expect(page.locator("body")).not.toContainText(/موز|🍌/);
  await expect(page.locator('img[src*="banana"]')).toHaveCount(0);
  await byName("قطع صدا").click();
  await byName("پخش صدا").click();
  await byName("باز کردن جعبه").click();
  await expect(page.locator(".hit")).toBeDisabled();
  await expect(
    page.getByText("شما برنده یک عدد موز طلایی شدید! 🍌"),
  ).toBeVisible();
  await byName("دریافت جایزه").click();
  await expect(page.getByRole("dialog")).toContainText("کوله‌پشتی خیالی");
  await byName("دمت گرم!").click();
  await byName("اشتراک‌گذاری").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (const app of ["تلگرام", "واتساپ"]) {
    const target = new URL(
      (await dialog.getByRole("link", { name: app }).getAttribute("href"))!,
    );
    expect(target.hostname).toBe(app === "تلگرام" ? "t.me" : "wa.me");
    expect(decodeURIComponent(target.search)).toContain(page.url());
    expect(decodeURIComponent(target.search)).not.toMatch(/موز|🍌/);
  }
  await byName("کپی لینک").click();
  await expect(dialog.getByRole("status")).toContainText("کپی شد");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    page.url(),
  );
  await byName("بستن").click();
  await expect(dialog).toHaveCount(0);
  await byName("موز طلایی").click({ clickCount: 7 });
  await expect(page.getByRole("status")).toContainText("دیگه چقدر موز");
  await expect(page.locator(".rain img").first()).toBeAttached();
  await byName("دوباره امتحان کن").click();
  await expect(page.locator("main")).toHaveClass(/ready/);
  await expect(page.locator(".brand")).not.toContainText("موز");
  await byName("بازش کن!").click();
  await expect(page.getByText("جایزه افسانه‌ای")).toBeVisible();
  expect(errors).toEqual([]);
});

test("touch, reduced motion and WebGL fallback", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 360, height: 720 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type.includes("webgl")
          ? null
          : Reflect.apply(getContext, this, [type, ...args]);
      },
    });
    Object.defineProperty(navigator, "share", {
      value: (data: ShareData) => {
        document.title = data.url!;
      },
    });
  });
  await page.goto("./");
  await expect(page.locator(".backup img")).toHaveCount(2);
  await expect
    .poll(() =>
      page
        .locator(".backup img")
        .evaluateAll((images) =>
          images.every((img) => (img as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
  await page.getByLabel("راهنما").tap();
  await expect(page.getByRole("dialog")).not.toContainText(/موز|🍌/);
  await page.getByLabel("بستن").tap();
  await page.getByRole("button", { name: "بازش کن!", exact: true }).tap();
  await expect(page.getByText("جایزه افسانه‌ای")).toBeVisible();
  await expect(page.locator(".backup img")).toHaveCount(3);
  await expect
    .poll(() =>
      page
        .locator(".backup img")
        .last()
        .evaluate((i) => (i as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByText("اشتراک‌گذاری").tap();
  await page.getByText("اشتراک‌گذاری با دستگاه").tap();
  await expect(page).toHaveTitle(page.url());
  await page.getByLabel("بستن").tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await expect(page.getByText("دوباره امتحان کن")).toBeInViewport();
  }
  await page.close();
});

test("cancelled sharing and denied clipboard keep a selectable clean link", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      value: async () => {
        throw new DOMException("cancel", "AbortError");
      },
    });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.goto("./?from=test#test");
  await page.getByRole("button", { name: "بازش کن!", exact: true }).click();
  await page.getByRole("button", { name: "اشتراک‌گذاری", exact: true }).click();
  await page.getByText("اشتراک‌گذاری با دستگاه").click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("status")).toContainText("گزینه‌های دیگه");
  await panel.getByText("کپی لینک").click();
  await expect(panel.getByRole("status")).toContainText("انتخاب‌شده");
  expect(
    await panel.getByLabel("لینک هدیه").evaluate((el) => {
      const f = el as HTMLInputElement;
      return f.value.slice(f.selectionStart!, f.selectionEnd!);
    }),
  ).toBe(new URL("./", page.url()).href);
  await expect(panel.getByText("کپی لینک")).toBeInViewport();
});

import { test, expect } from "@playwright/test";

test("Focused views resize without stretching the graph or resetting the mode", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.setViewportSize({ width: 2048, height: 910 });
  await page.goto("/");
  const plot = page.locator(".plot");
  await expect(plot).toBeVisible();
  const original = await plot.boundingBox();
  await button("Expand plot").click();
  const focus = page.getByRole("dialog", { name: "Phonon dispersion" });
  await expect(focus).toBeVisible();
  await expect(button("Exit expanded view")).toBeFocused();
  await expect(page.locator(".strip")).toBeHidden();
  await expect(page.locator(".scene")).toBeHidden();
  const graph = await plot.boundingBox();
  expect(graph.height).toBeGreaterThan(original.height * 1.3);
  expect(graph.width / graph.height).toBeLessThan(2.25);
  expect(Math.abs(graph.x + graph.width / 2 - 1024)).toBeLessThan(2);
  await button("Next mode").click();
  await button("Mode 6 / 6").click();
  await expect(page.getByRole("dialog", { name: "Select mode" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(focus).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button("Expand plot")).toBeFocused();
  await expect(button("Mode 6 / 6")).toBeVisible();
  const canvas = await page.locator(".scene").elementHandle();
  const height = (await canvas.boundingBox()).height;
  await button("Expand crystal").click();
  await expect(page.locator(".strip")).toBeVisible();
  await expect(plot).toBeHidden();
  expect((await canvas.boundingBox()).height).toBeGreaterThan(height);
  await page.getByLabel("Supercell").selectOption("2 × 2 × 2");
  await page.mouse.click(8, 180);
  await expect(button("Expand crystal")).toBeFocused();
  await expect(page.getByLabel("Supercell")).toHaveValue("2 × 2 × 2");
  expect(await canvas.evaluate((el) => el.isConnected)).toBe(true);
  expect(errors).toEqual([]);
});

test("Focus mode fits portrait and landscape phones and restores scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = (name) => page.getByRole("button", { name, exact: true });
  for (const key of ["plot", "crystal"]) {
    const opener = button("Expand " + key);
    await opener.scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(() => window.scrollY);
    await opener.click();
    const exit = button("Exit expanded view");
    await expect(exit).toBeInViewport();
    await expect(page.locator(".panelbottom:visible")).toBeInViewport({
      ratio: 1,
    });
    await exit.click();
    await expect(opener).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await button("Expand plot").click();
  const mode = await page.locator(".mode").boundingBox();
  const coords = await page.locator(".coords").boundingBox();
  expect(coords.y + coords.height).toBeLessThanOrEqual(mode.y + mode.height);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(844);
  await button("Exit expanded view").click();
  await page.setViewportSize({ width: 568, height: 320 });
  await button("Expand crystal").click();
  expect((await page.locator(".scene").boundingBox()).height).toBeGreaterThan(
    140,
  );
  await expect(page.getByLabel("Rendering style")).toBeInViewport({ ratio: 1 });
});

import { test, expect } from "@playwright/test";

test("Direct lattice views survive mode changes and release on drag, reset or a different basis", async ({
  page,
}) => {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const active = page.locator('.axisButtons [aria-pressed="true"]');
  await page.goto("/");
  await expect(page.locator(".cellLine")).toContainText("Primitive cell");
  for (const axis of ["a", "b", "c"]) {
    await button("View along " + axis).click();
    await expect(active).toHaveText(axis);
  }
  await button("Next mode").click();
  await expect(active).toHaveText("c");
  const scene = page.locator(".scene");
  const { x, y, width, height } = await scene.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 40, y + height / 2 + 30);
  await page.mouse.up();
  await expect(active).toHaveCount(0);
  await button("View along a").click();
  await button("Reset camera").click();
  await expect(active).toHaveCount(0);
  await button("View along b").click();
  await button("Structure settings").click();
  await page
    .getByLabel("Display cell", { exact: true })
    .selectOption("Conventional");
  await button("Done").click();
  await expect(active).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 740 });
  await button("View along c").click();
  await expect(active).toHaveText("c");
  await button("Polyhedra").click();
  await expect(page.locator(".notice")).toBeVisible();
  const bounds = await scene.boundingBox();
  const keys = await page.locator(".axisButtons").boundingBox();
  const compass = await page.locator(".viewport .axis").boundingBox();
  const notice = await page.locator(".notice").boundingBox();
  const legend = await page.locator(".species").boundingBox();
  expect(keys.x - bounds.x).toBeLessThan(20);
  expect(keys.y - bounds.y).toBeLessThan(12);
  expect(keys.x + keys.width).toBeLessThanOrEqual(notice.x);
  expect(compass.y + compass.height).toBeCloseTo(bounds.y + bounds.height, 0);
  expect(compass.x + compass.width).toBeLessThanOrEqual(legend.x);
});

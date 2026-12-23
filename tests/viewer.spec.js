import { test, expect } from "@playwright/test";
test("Explore, search, predict and export", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().includes("GL_INVALID")) errors.push(m.text());
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await expect(page.locator("footer")).toContainText("178 q points");
  await click("Next mode");
  await expect(page.locator(".modebtn")).toHaveText("Mode 6 / 6");
  await page.getByLabel("Supercell").selectOption("30 × 30 × 30");
  await expect(page.locator("footer")).toContainText("54,000 atoms");
  await page.getByLabel("Supercell").selectOption("3 × 3 × 2");
  await click("Data library");
  await page.getByPlaceholder("Formula, element or mp-ID").fill("mp-149");
  await expect(page.locator(".record")).toHaveCount(4);
  await page.locator(".record").filter({ hasText: "PhononDB" }).first().click();
  await expect(page.locator("strong")).toHaveText("Si");
  await click("ML prediction");
  await click("Predict and visualize");
  await expect(page.locator(".pred")).toHaveText("ML estimate");
  await click("Export");
  for (const fmt of ["SVG", "PDF", "PNG"]) {
    await page.getByLabel("Format", { exact: true }).selectOption(fmt);
    const done = page.waitForEvent("download");
    await click("Download " + fmt);
    const download = await done;
    expect(await download.failure()).toBeNull();
  }
  await click("Close");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});

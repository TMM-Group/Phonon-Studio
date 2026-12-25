import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { modelUrl } from "../src/nepScan.js";

test("Export a shallow well, validate NEP inputs and invalidate a changed path", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(modelUrl, (route) =>
    route.fulfill({
      status: 503,
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  await click("ML prediction");
  await page
    .getByLabel("Potential", { exact: true })
    .selectOption({ label: "NEP89" });
  await page
    .getByLabel("Crystal", { exact: true })
    .selectOption({ label: "BaTiO3" });
  await click("Predict and visualize");
  await expect(page.locator(".title")).toContainText("NEP89");
  await click("Frozen phonon");
  await click("Lowest imaginary");
  await expect(page.locator(".fzCurve")).toContainText("Precomputed");
  await click("Zoom in near the minima");
  const wait = page.waitForEvent("download");
  await click("Save SVG");
  const svg = await readFile(await (await wait).path(), "utf8");
  expect(svg).toContain("Low-energy interval");
  expect(svg).toContain("<polyline");
  expect(svg).not.toContain("var(--");
  await click("Run NEP89");
  await expect(page.getByRole("alert")).toContainText(/NEP89 download/);
  await page
    .getByLabel("NEP89 weights")
    .setInputFiles({
      name: "invalid.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("test"),
    });
  await expect(page.getByRole("alert")).toContainText("unmodified NEP89");
  if (process.env.NEP89_FILE) {
    await page
      .getByLabel("NEP89 weights")
      .setInputFiles(process.env.NEP89_FILE);
    await expect(page.locator(".fzCurve")).toContainText(
      "Calculated in browser",
    );
    await expect(page.locator(".fzReading")).toContainText("-0.48302 meV");
  }
  await page.getByLabel("End (Å)").fill("0.117");
  await expect(page.locator(".fzCurve")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});

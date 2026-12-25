import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("Assign a Γ branch, export the corundum selection rules and analyze another structure", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  await click("IR & Raman");
  await click("Go to Γ");
  const mode = page.locator(".act-mode");
  await expect(mode).toContainText("T₂ · IR, Raman, Hyper-Raman");
  await page.getByLabel("Γ branch").selectOption("0");
  await expect(mode).toContainText("Translation-like");
  await click("Al₂O₃ example");
  const section = page.locator(".act");
  await expect(section).toContainText("2A₁u + 2A₂u + 4Eu");
  await section.getByText(/Wyckoff contributions/).click();
  await expect(section.getByText("Al · 12c")).toBeVisible();
  await expect(section.getByText("O · 18e")).toBeVisible();
  const done = page.waitForEvent("download");
  await click("Export CSV");
  const csv = await done;
  expect(csv.suggestedFilename()).toBe("gamma-activity-sg167.csv");
  const body = await readFile(await csv.path(), "utf8");
  expect(body).toContain('"Site 1 Al 12c","Site 2 O 18e"');
  expect(body).toContain('"Eu","2","5","1","4","4","0","4","0"');
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Wyckoff input");
  await expect(section).toContainText("2A₁g + 5Eg");
  await page.getByLabel("Occupied sites").fill("Al 12e");
  await expect(section.getByRole("alert")).toBeVisible();
  await expect(section.locator(".act-summary")).toHaveCount(0);
  await click("CIF or POSCAR");
  await page
    .getByLabel("Upload crystal structure")
    .setInputFiles("tests/POSCAR");
  await expect(section).toContainText("Fd-3m (227)");
  await expect(section).toContainText("T₂g");
  expect(await section.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});

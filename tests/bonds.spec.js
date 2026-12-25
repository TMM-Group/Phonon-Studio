import { test, expect } from "@playwright/test";
test("Choose element pairs, keep edits across modes, reset per material", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const choose = (name, label) =>
    page.getByLabel(name, { exact: true }).selectOption({ label });
  const count = (n) =>
    expect(page.locator(".scene")).toHaveAttribute("data-bonds", String(n));
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  await click("ML prediction");
  await choose("Potential", "NEP89");
  await choose("Crystal", "BaTiO3");
  await click("Predict and visualize");
  await count(129);
  await click("Bond pairs");
  await page.getByRole("checkbox", { name: "Ba–Ba" }).uncheck();
  await count(117);
  await click("Only Ti–O");
  await count(36);
  const min = page.getByLabel("Ti–O minimum (Å)");
  const max = page.getByLabel("Ti–O maximum (Å)");
  await max.fill("1.99");
  await count(0);
  await max.press("ArrowUp");
  await count(36);
  await max.fill("2.00");
  await count(36);
  await min.fill("2.10");
  await expect(page.getByRole("alert")).toContainText("Min ≤ Max");
  await expect(page.getByRole("button", { name: "Done" })).toBeDisabled();
  await count(36);
  await min.fill("2");
  await click("Done");
  await click("Next mode");
  await count(36);
  await click("Polyhedra");
  await count(48);
  await click("Bond pairs");
  await click("None");
  await count(0);
  await expect(page.locator(".notice")).toContainText("8 polyhedra");
  await click("Reset Ti–O");
  await count(48);
  await click("Done");
  await click("Polyhedra");
  await count(36);
  await page.setViewportSize({ width: 375, height: 812 });
  await click("Structure settings");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Bond pairs" }).click();
  expect(
    await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth),
  ).toBeTruthy();
  await click("Select all");
  await count(129);
  await click("None");
  await click("Done");
  await count(0);
  await click("ML prediction");
  await choose("Crystal", "SrTiO3");
  await click("Predict and visualize");
  await expect(page.locator(".scene")).not.toHaveAttribute("data-bonds", "0");
  await click("Bond pairs");
  await expect(page.getByRole("checkbox", { name: "Ti–O" })).toBeChecked();
  await expect(max).toHaveValue("");
  expect(errors).toEqual([]);
});

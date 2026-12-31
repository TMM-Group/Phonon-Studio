import { test, expect } from "@playwright/test";

test("Crystal boundary, element schemes and lattice angles", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.text().includes("GL_INVALID")) errors.push(e.text());
  });
  await page.goto("/");
  const scene = page.locator(".scene");
  await expect(scene).toHaveAttribute("data-atoms", "36");
  await expect(page.locator(".cellAngles")).toContainText("α");
  await expect(page.locator(".cellAngles")).toContainText("γ");
  expect(
    await page
      .locator(".viewport")
      .evaluate((el) => getComputedStyle(el).backgroundImage),
  ).not.toContain("0.78px");
  await page
    .getByRole("button", { name: "Structure settings", exact: true })
    .click();
  for (const scheme of [
    "VESTA",
    "Jmol",
    "CPK",
    "Alloy",
    "MOLCAS GV",
    "Okabe–Ito",
    "Studio",
  ]) {
    await page
      .getByLabel("Element color scheme", { exact: true })
      .selectOption(scheme);
    await expect(scene).toHaveAttribute("data-color-scheme", scheme);
  }
  await page
    .getByLabel("Element color scheme", { exact: true })
    .selectOption("VESTA");
  for (const a of ["x", "y", "z"]) {
    await page
      .getByLabel(a + " minimum", { exact: true })
      .fill(a === "x" ? "-0.5" : "0.5");
    await page
      .getByLabel(a + " maximum", { exact: true })
      .fill(a === "x" ? "0.5" : "1.5");
  }
  await page.getByLabel("Include upper faces (periodic atoms)").check();
  await page.getByRole("button", { name: "Apply range", exact: true }).click();
  await expect(scene).toHaveAttribute("data-atoms", "9");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("footer")).toContainText("9 atoms");
  await page.getByRole("button", { name: "Polyhedra", exact: true }).click();
  await expect(scene).toBeVisible();
  await page.getByLabel("Supercell", { exact: true }).selectOption("2 × 2 × 2");
  await expect(scene).toHaveAttribute("data-atoms", "16");
  await expect(scene).toHaveAttribute("data-color-scheme", "VESTA");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});

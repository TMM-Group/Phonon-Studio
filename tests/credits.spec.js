import { test, expect } from "@playwright/test";

test("Credits link, filters, contact and return preserve the selected mode", async ({
  page,
  context,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/");
  const visualizer = page.getByRole("button", {
    name: "Visualizer",
    exact: true,
  });
  const tab = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Sources & Credits" });
  await page.getByRole("button", { name: "Next mode" }).click();
  await expect(page.locator(".modebtn")).toContainText("Mode 6");
  await tab.click();
  await expect(page).toHaveURL(/#sources$/);
  await expect(
    page.getByRole("heading", { name: "Sources & Credits", exact: true }),
  ).toBeVisible();
  await expect(tab).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".plot")).toBeHidden();
  await expect(page.locator(".credit-data .methodTag.dft")).toHaveCount(4);
  await expect(page.locator(".credit-data .methodTag.mlp")).toHaveCount(1);
  const search = page.getByRole("searchbox");
  await search.fill("10.57760/sciencedb.38735");
  await expect(page.locator(".creditEntry")).toHaveCount(1);
  await expect(page.locator(".creditEntry")).toContainText("PhononBench-MP40");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page
    .getByRole("button", { name: "Copy citation for PhononBench-MP40" })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("10.57760/sciencedb.38735");
  await search.fill("spglib");
  await expect(page.locator(".credit-python")).toContainText(/spglib/i);
  await page.getByRole("link", { name: "Design & colors" }).click();
  await expect(page.locator(".credit-design")).toContainText("MatterViz");
  await expect(page.locator(".credit-design")).toContainText("VESTA");
  await page.getByRole("link", { name: "Contact", exact: true }).click();
  await expect(page.locator(".creditContact")).toBeInViewport();
  await expect(page.locator(".creditContact")).toContainText(
    "Tang Materials Modeling Group",
  );
  await expect(page.locator(".creditContact")).toContainText(
    "Beijing Institute of Technology",
  );
  for (const url of [
    "mailto:gtang@bit.edu.cn",
    "https://tmm-group.github.io/",
    "https://github.com/TMM-Group/Phonon-Studio",
    "https://github.com/TMM-Group/Ferroelectric-Atlas",
  ])
    await expect(
      page.locator('.creditContact a[href="' + url + '"]'),
    ).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await visualizer.click();
  await expect(page.locator(".plot")).toBeVisible();
  await expect(page.locator(".modebtn")).toContainText("Mode 6");
  await page.goBack();
  await expect(page.locator(".creditContact")).toBeInViewport();
  expect(errors).toEqual([]);
});

test("Direct credit anchors and responsive navigation", async ({ page }) => {
  await page.goto("/#sources-python");
  await expect(page.locator("#sources-python")).toBeInViewport();
  const tab = page.locator(".creditsTab");
  for (const width of [
    1440, 1261, 1200, 1121, 1024, 991, 896, 821, 820, 650, 561, 521, 510, 390,
    320,
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(tab).toBeVisible();
    await expect
      .poll(
        () =>
          page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
        { message: "page overflow at " + width + "px", timeout: 1000 },
      )
      .toBeLessThanOrEqual(1);
    const boxes = await page
      .locator(".navwrap nav > *")
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getBoundingClientRect().toJSON()),
      );
    for (let i = 1; i < boxes.length; i++)
      expect(boxes[i].x).toBeGreaterThanOrEqual(boxes[i - 1].right - 1);
  }
  await page.getByRole("button", { name: "Data library", exact: true }).click();
  await page.locator(".search input").fill("mp-149");
  await page.locator(".record").filter({ hasText: "PhononDB" }).first().click();
  await expect(page.locator(".plot")).toBeVisible();
  await expect(page.locator(".creditsPage")).toHaveCount(0);
  await expect(page).not.toHaveURL(/#sources/);
});

test("The README figure opens its GaAs optical mode and displacement vectors", async ({
  page,
}) => {
  await page.goto("/?example=gaas-gamma");
  await expect(page.locator(".ident")).toHaveText("mp-2534");
  await expect(page.locator(".modebtn")).toContainText("Mode 6");
  await expect(page.locator(".coords")).toHaveText("q = (0.00, 0.00, 0.00)");
  await expect(page.locator(".plot")).toContainText("8.08 THz");
  await expect(page.getByRole("switch", { name: "Vectors" })).toBeChecked();
  // The two adjacent Γ rows have equal frequency but different LO directions.
  await page.locator(".modebtn").click();
  await expect(page.locator('input[name="q"]')).toHaveValue("98");
  await expect(page.locator('input[name="b"]')).toHaveValue("6");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await page.getByRole("button", { name: "Data library", exact: true }).click();
  await page.locator(".record").filter({ hasText: "PhononDB" }).first().click();
  await expect(page.locator(".ident")).toHaveText("mp-149");
  await expect(page).not.toHaveURL(/example=gaas-gamma/);
  await expect(page.getByRole("switch", { name: "Vectors" })).not.toBeChecked();
});

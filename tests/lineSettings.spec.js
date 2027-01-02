import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("Line settings follow the cell basis, preview, toolbar and reset independently", async ({
  page,
}) => {
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const field = (name) => page.getByLabel(name, { exact: true });
  const scene = page.locator(".scene");
  await page.goto("/");
  await expect(page.locator(".cellLine")).toContainText("F-43m (216)");
  await expect(scene).toHaveAttribute("data-atoms", "36");
  await click("Structure settings");
  await expect(field("Display cell").locator("option:checked")).toHaveText(
    "Primitive cell",
  );
  await field("Display cell").selectOption("Conventional");
  await expect(page.locator(".cellLine")).toContainText("Conventional cell");
  await expect(page.locator(".cellAngles")).toHaveText(
    "α = 90° · β = 90° · γ = 90°",
  );
  await field("Bond line style").selectOption({ label: "Bicolor cylinder" });
  await expect(field("Color bonds by atom")).toBeChecked();
  await expect(page.locator(".strokeSample linearGradient")).toHaveCount(2);
  await field("Color bonds by atom").uncheck();
  await expect(field("Bond line style")).toHaveValue("Cylinder");
  await field("Color bonds by atom").check();
  await expect(field("Bond line style")).toHaveValue("Bicolor cylinder");
  await field("Bond line style").selectOption({ label: "Unicolor cylinder" });
  await expect(field("Color bonds by atom")).not.toBeChecked();
  await expect(scene).toHaveAttribute("data-cell", "Conventional");
  await expect(scene).toHaveAttribute("data-atoms", "144");
  await expect(page.locator(".cellLine")).toContainText("5.6559 Å");
  await expect(scene).toHaveAttribute("data-edges", "12");
  await field("Internal cell edges").check();
  await expect(scene).toHaveAttribute("data-edges", "40");
  await field("Cell line style").selectOption("Dashed");
  await field("Cell line width").press("End");
  await field("Bond diameter").press("Home");
  await field("Bond line style").selectOption("Dotted");
  await field("Color bonds by atom").check();
  await expect(page.locator(".strokeValue")).toHaveText(["5.0 px", "0.03 Å"]);
  await expect(page.locator(".strokeSample linearGradient")).toHaveCount(1);
  await field("Show cell lines").uncheck();
  await field("Show bond lines").uncheck();
  await expect(scene).toHaveAttribute("data-bonds", "0");
  await expect(scene).toHaveAttribute("data-edges", "0");
  await click("Done");
  const toggle = page.getByRole("switch", { name: "Unit cell", exact: true });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(scene).toHaveAttribute("data-edges", "40");
  await page.setViewportSize({ width: 320, height: 800 });
  await click("Structure settings");
  const headings = page.locator(".settingsHead h3");
  await expect(headings).toHaveCount(6);
  const styles = await headings.evaluateAll((els) =>
    els.map((el) => {
      const { fontSize, fontWeight, color } = getComputedStyle(el);
      return [fontSize, fontWeight, color].join("/");
    }),
  );
  expect(new Set(styles).size).toBe(1);
  await expect(field("Cell line style")).toHaveValue("Dashed");
  await expect(field("Bond line style")).toHaveValue("Dotted");
  expect(
    await page
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  await click("Reset line styles");
  await expect(field("Show bond lines")).not.toBeChecked();
  await expect(field("Color bonds by atom")).not.toBeChecked();
  await expect(field("Bond line style")).toHaveValue("Cylinder");
  await expect(field("Cell line style")).toHaveValue("Solid");
  await expect(scene).toHaveAttribute("data-edges", "12");
  await field("Display cell").selectOption("Input");
  await expect(scene).toHaveAttribute("data-atoms", "36");
});

test("Exported crystal PNG and GIF retain two custom line colors", async ({
  page,
}) => {
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const field = (name) => page.getByLabel(name, { exact: true });
  const color = (label, value) =>
    field(label).evaluate((el, v) => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  await click("Structure settings");
  await color("Cell line color", "#ff00ff");
  await color("Bond line color", "#00ff00");
  await field("Cell line width").press("End");
  await field("Bond diameter").press("End");
  await field("Cell line style").selectOption("Dashed");
  await field("Bond line style").selectOption("Line");
  await expect(page.locator(".strokeColor")).toHaveText(["#FF00FF", "#00FF00"]);
  await click("Done");
  await click("Export");
  for (const fmt of ["PNG", "GIF"]) {
    await field("Content").selectOption({
      label: fmt === "PNG" ? "Crystal image" : "Mode GIF",
    });
    if (fmt === "GIF") {
      await field("GIF width").selectOption({ label: "800 px" });
      await field("Frames per cycle").selectOption({ label: "16" });
    }
    const download = page.waitForEvent("download");
    await click("Download " + fmt);
    const bytes = await readFile(await (await download).path());
    const counts = await page.evaluate(
      async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let cells = 0,
          bonds = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i],
            g = data[i + 1],
            b = data[i + 2];
          if (r > 225 && g < 30 && b > 225) cells++;
          if (r < 30 && g > 225 && b < 30) bonds++;
        }
        return [cells, bonds];
      },
      "data:image/" + fmt.toLowerCase() + ";base64," + bytes.toString("base64"),
    );
    for (const pixels of counts)
      expect(pixels, fmt + " pixels per line color").toBeGreaterThan(100);
  }
});

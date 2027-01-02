import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";

function controls(page) {
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const choose = (name, label) =>
    page.getByLabel(name, { exact: true }).selectOption({ label });
  const download = async (name) => {
    const result = page.waitForEvent("download");
    await click(name);
    return readFile(await (await result).path());
  };
  return { click, choose, download };
}
test("Polyhedra and high-resolution PNG, editable arrows and GIF", async ({
  page,
}) => {
  const { click, choose, download } = controls(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("switch", { name: "Vectors" }).click();
  await click("Polyhedra");
  await expect(page.locator(".notice")).toContainText("18 polyhedra");
  await click("Export");
  await choose("Content", "Crystal image");
  await expect(
    page.getByRole("switch", { name: "Displacement arrows" }),
  ).toBeChecked();
  await choose("Resolution", "600 dpi");
  const png = await download("Download PNG");
  expect(png.readUInt32BE(16)).toBe(2126);
  expect(png.readUInt32BE(png.indexOf("pHYs") + 4)).toBe(
    Math.round(600 / 0.0254),
  );
  await choose("Format", "SVG");
  const svg = (await download("Download SVG")).toString();
  expect(svg).toContain('id="displacement-arrows"');
  expect(svg).toContain('mask="url(#arrow-visibility)"');
  expect(svg).toContain('id="lattice-axes"');
  expect(svg).toContain("data:image/png;base64,");
  expect(svg).toContain('<path id="site-');
  await choose("Content", "Mode GIF");
  await choose("GIF width", "800 px");
  await choose("Frames per cycle", "16");
  const gif = await download("Download GIF");
  expect(gif.subarray(0, 6).toString()).toBe("GIF89a");
  expect(gif.readUInt16LE(6)).toBe(800);
  expect(gif.readUInt16LE(8)).toBe(600);
  expect(gif.at(-1)).toBe(59);
  expect(gif.includes("NETSCAPE2.0")).toBeTruthy();
  expect(errors).toEqual([]);
});
test("Frozen phonon scan reopens its energy table on the same displacement grid", async ({
  page,
}) => {
  const { click, choose, download } = controls(page);
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  await click("ML prediction");
  await choose("Potential", "CHGNet");
  await choose("Crystal", "BaTiO3");
  await click("Predict and visualize");
  await expect(page.locator(".pred")).toBeVisible();
  await click("Frozen phonon");
  await click("Lowest imaginary");
  await expect(page.locator(".frozen")).toContainText("Sampled minimum");
  const batch = unzipSync(await download("Download ZIP"));
  expect(Object.keys(batch).filter((k) => k.endsWith("POSCAR"))).toHaveLength(
    21,
  );
  expect(JSON.parse(strFromU8(batch["mode.json"])).amplitudes_A[10]).toBe(0);
  expect(strFromU8(batch["step_010/structure.cif"])).toContain("P 1");
  const csv = await download("Save CSV");
  await page
    .locator('.frozen input[type=file][accept*="csv"]')
    .setInputFiles({ name: "energies.csv", mimeType: "text/csv", buffer: csv });
  await expect(page.locator(".frozen")).toContainText("Imported energies");
  await page.getByLabel("End (Å)").fill("0.18");
  await expect(page.locator(".frozen")).not.toContainText("Imported energies");
});

test("Crystal exports inherit Vectors on each open and keep only the orientation marker", async ({
  page,
}) => {
  const { click, choose, download } = controls(page);
  const toggle = (name) => page.getByRole("switch", { name, exact: true });
  const open = async () => {
    await click("Export");
    await choose("Content", "Crystal image");
  };
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  await click("View along c");
  await expect(toggle("Vectors")).not.toBeChecked();
  await open();
  await expect(toggle("Displacement arrows")).not.toBeChecked();
  await expect(toggle("Lattice axes")).toBeChecked();
  await choose("Resolution", "300 dpi");
  await choose("Format", "SVG");
  const plain = (await download("Download SVG")).toString();
  expect(plain).toContain('id="lattice-axes"');
  for (const key of "abc") expect(plain).toContain(">" + key + "</text>");
  expect(plain).not.toMatch(
    /axisButtons|View along|displacement-arrows|arrow-visibility|id="site-/,
  );
  await toggle("Lattice axes").click();
  expect((await download("Download SVG")).toString()).not.toContain(
    'id="lattice-axes"',
  );
  await choose("Content", "Mode GIF");
  await expect(toggle("Lattice axes")).not.toBeChecked();
  await expect(toggle("Displacement arrows")).not.toBeChecked();
  await click("Close");
  await click("Reset camera");
  await toggle("Vectors").click();
  await open();
  await expect(toggle("Displacement arrows")).toBeChecked();
  await expect(toggle("Lattice axes")).toBeChecked();
  const phase = page.getByLabel("Phase in degrees");
  await expect(phase).toHaveValue("0");
  await click("Auto phase");
  await expect(phase).not.toHaveValue("0");
  await click("Current frame");
  await expect(phase).toHaveValue("0");
  await toggle("Displacement arrows").click();
  await click("Close");
  await expect(toggle("Vectors")).toBeChecked();
});

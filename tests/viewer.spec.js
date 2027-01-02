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
  await page.getByPlaceholder("Formula, MP ID or space group").fill("mp-149");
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

test("Appearance, Phonix rows and switching between archived and interactive modes", async ({
  page,
  context,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const select = (name, label) =>
    page.getByLabel(name, { exact: true }).selectOption({ label });
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  for (const name of ["Dusk", "Paper", "Dark", "Light"]) {
    await click("Appearance");
    await click(name);
    await expect(page.locator("html")).toHaveAttribute("data-theme", name);
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "Light");
  await click("Data library");
  await select("Database", "Phonix");
  await select("Availability", "All records");
  await expect(page.locator(".pager")).toContainText("28,094 records");
  await expect(page.locator(".record b")).toHaveText([
    "GaAs",
    "S",
    "Se",
    "Te",
    "Te",
    "C",
    "N₂",
    "N₂",
  ]);
  await select("Availability", "Bands only");
  await expect(page.locator(".record b").nth(1)).toHaveText("S");
  await page.locator(".record b").nth(1).click();
  await expect(page.locator("footer")).toContainText("18 branches");
  await expect(page.locator(".scene")).toBeVisible();
  expect(context.pages()).toHaveLength(1);
  await click("ML prediction");
  await select("Potential", "NEP89");
  await select("Crystal", "KTaO3");
  await click("Strain 2%");
  await click("Predict and visualize");
  await expect(page.locator(".title")).toHaveText(
    "NEP89 · Cubic perovskite · +2% strain",
  );
  await expect(page.locator("footer")).toContainText("15 branches");
  await click("ML prediction");
  await select("Potential", "MACE-MP-0b3");
  await select("Crystal", "GaN");
  await click("Predict and visualize");
  await expect(page.locator("footer")).toContainText("12 branches");
  await expect(page.locator(".title")).toContainText("MACE-MP-0b3");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("ML prediction");
  await click("My structure");
  await select("Potential", "DPA4C");
  await expect(page.locator(".command")).toContainText(
    "--weights frozen_model.pt2",
  );
  await click("Close");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});

test("Missing upstream files keep the user in the library and distinguish DOS from bands", async ({
  page,
  context,
}) => {
  await page.route("https://raw.githubusercontent.com/**", (route) =>
    route.abort(),
  );
  await page.route("https://phonix-db.org/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Data library", exact: true }).click();
  await page.getByLabel("Database").selectOption({ label: "Phonix" });
  await page
    .getByPlaceholder("Formula, MP ID or space group")
    .fill("mp-504211");
  await page.locator(".record b").first().click();
  await expect(page.locator(".dosplot")).toBeVisible();
  await expect(page.locator(".pxdetail")).toContainText("DOS only");
  await page.getByRole("button", { name: "Check revised modes" }).click();
  await expect(page.locator(".pxdetail")).toContainText("did not return");
  await expect(page.locator(".dosplot svg")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(page.locator(".pxdetail")).not.toContainText("Embedded viewer");
  await page.getByRole("button", { name: "Results", exact: true }).click();
  await expect(page.locator(".record b").first()).toHaveText("LiSn(PO₃)₃");
  expect(context.pages()).toHaveLength(1);
});

test("Space-group search, cell details and no overlap with the 3D viewport", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const line = page.locator(".cellLine");
  await expect(line).toContainText("F-43m (216)");
  await expect(line).toContainText("Primitive cell");
  await expect(line.locator(".cellAngles")).toHaveText(
    "α = 60° · β = 60° · γ = 60°",
  );
  await expect(line).toContainText("3.9993 Å");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 845 });
    const rect = await line.boundingBox();
    const scene = await page.locator(".scene").boundingBox();
    expect(rect.y + rect.height).toBeLessThanOrEqual(scene.y + 0.1);
  }
  await click("Structure details");
  await expect(page.locator(".details")).toContainText("Conventional cell");
  await expect(page.locator(".details")).toContainText("5.6559 Å");
  await expect(page.locator(".details")).toContainText("3.9993 Å");
  await click("Close");
  await click("Data library");
  for (const [label, q, answer] of [
    ["Phonix", "#216", "F-43m (216)"],
    ["PhononDB", "Fd-3m", "Fd-3m (227)"],
    ["Materials Project", "mp-5020", "R3m (160)"],
  ]) {
    await page.getByLabel("Database", { exact: true }).selectOption({ label });
    await page.getByPlaceholder("Formula, MP ID or space group").fill(q);
    await expect(page.locator(".groupColumn").first()).toContainText(answer);
    expect(
      await page
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    ).toBeTruthy();
  }
});

test("Cached Phonix switching, independent of upstream, with verified Si settings", async ({
  page,
}) => {
  await page.route("https://phonix-db.org/**", (route) => route.abort());
  await page.route("https://raw.githubusercontent.com/**", (route) =>
    route.abort(),
  );
  const files = [];
  page.on("request", (r) => {
    if (r.url().includes(".psb")) files.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  async function choose(id, index = 0) {
    await page
      .getByRole("button", { name: "Data library", exact: true })
      .click();
    await page
      .getByLabel("Database", { exact: true })
      .selectOption({ label: "Phonix" });
    await page
      .getByPlaceholder("Formula, MP ID or space group")
      .fill("mp-" + id);
    await page.locator(".record").nth(index).click();
    await expect(page.locator(".material .ident")).toHaveText("mp-" + id);
  }
  await choose("1022");
  await expect(page.locator("footer")).toContainText(
    "353 q points · 9 branches",
  );
  await expect(page.locator(".archiveNotice")).toContainText("mp-1022");
  await choose("149");
  await expect(page.locator(".archiveNotice")).toContainText("mp-149-2");
  await choose("149", 1);
  await expect(page.locator(".title")).toContainText("Volume relaxed");
  await expect(page.locator(".archiveNotice")).not.toContainText("mp-149-2");
  await choose("1022");
  expect(files.filter((url) => url.includes("/1022.psb"))).toHaveLength(1);
  await expect(page.locator(".status.error")).toHaveCount(0);
});
test("Cancelling a slow archive keeps the current material, then permits a new pick", async ({
  page,
}) => {
  await page.route("**/1022.psb*", async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.abort().catch(() => {});
  });
  await page.goto("/");
  await expect(page.locator(".scene")).toBeVisible();
  await page.getByRole("button", { name: "Data library", exact: true }).click();
  await page
    .getByLabel("Database", { exact: true })
    .selectOption({ label: "Phonix" });
  await page.getByPlaceholder("Formula, MP ID or space group").fill("mp-1022");
  await page.locator(".record").first().click();
  await page.getByRole("button", { name: "Cancel loading" }).click();
  await expect(page.locator(".material strong")).toHaveText("GaAs");
  await page.getByRole("button", { name: "Data library", exact: true }).click();
  await page
    .getByLabel("Database", { exact: true })
    .selectOption({ label: "Phonix" });
  await page.locator(".record").nth(1).click();
  await expect(page.locator(".material strong")).toHaveText("S");
  await expect(page.locator(".status.error")).toHaveCount(0);
});

test("Starter spectrum is bundled and a repeated PhononDB choice reuses its download", async ({
  page,
}) => {
  const files = [];
  page.on("request", (r) => {
    if (/\/(si|phonix-gaas)\.json\.gz/.test(r.url())) files.push(r.url());
  });
  await page.route("**/phonix-gaas.json.gz", (route) => route.abort());
  // Vite preview sets no-cache. Reproduce the public Pages response here.
  await page.route("**/si.json.gz", (route) =>
    route.fulfill({
      path: "public/data/si.json.gz",
      contentType: "application/gzip",
      headers: { "Cache-Control": "max-age=600" },
    }),
  );
  await page.route("https://raw.githubusercontent.com/**", (route) =>
    route.abort(),
  );
  await page.goto("/");
  await expect(page.locator("footer")).toContainText("178 q points");
  for (const [db, formula, id] of [
    ["PhononDB", "Si", 149],
    ["Phonix", "GaAs", 2534],
    ["PhononDB", "Si", 149],
  ]) {
    await page.getByRole("button", { name: "Data library" }).click();
    await page
      .getByLabel("Database", { exact: true })
      .selectOption({ label: db });
    await page
      .getByPlaceholder("Formula, MP ID or space group")
      .fill("mp-" + id);
    await page.locator(".record").first().click();
    await expect(page.locator(".material strong")).toHaveText(formula);
    await expect(page.locator(".status.error")).toHaveCount(0);
  }
  expect(files).toHaveLength(1);
  expect(files[0]).toContain("/si.json.gz");
});

test("BaWO4 has local bands and a matching DOS even when external viewers are offline", async ({
  page,
  context,
}) => {
  await page.route("https://raw.githubusercontent.com/**", (r) => r.abort());
  await page.route("https://phonix-db.org/**", (r) => r.abort());
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Appearance");
  await click("Dusk");
  await click("Data library");
  await page
    .getByLabel("Database", { exact: true })
    .selectOption({ label: "Phonix" });
  await page
    .getByPlaceholder("Formula, MP ID or space group")
    .fill("mp-1300570");
  await expect(page.locator(".record b")).toHaveText("BaWO₄");
  await expect(page.locator(".record .availability")).toHaveText("Bands");
  await page.locator(".record b").click();
  await expect(page.locator(".archiveNotice")).toContainText("mp-1300570");
  await expect(page.locator("footer")).toContainText(
    "418 q points · 36 branches",
  );
  await expect(page.locator(".plot svg path").first()).toBeAttached();
  await expect(page.locator(".reportedGroup")).toContainText(
    "Catalog I4₁ (80)",
  );
  await expect(page.locator(".sglabel")).toContainText("Detected I4₁/a (88)");
  await click("Structure details");
  await expect(page.locator(".details")).toContainText("0.001 Å");
  await expect(page.locator(".details")).toContainText("I4₁ (80)");
  await click("Close");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("View DOS");
  await expect(page.locator(".pxdos")).toContainText("mp-1300570");
  await expect(page.locator(".dosplot svg")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(
    await page
      .locator("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  ).toBeTruthy();
  await click("Close");
  await expect(page.locator(".material strong")).toHaveText("BaWO₄");
  expect(context.pages()).toHaveLength(1);
});

test("A failed summary can be retried without contacting the remote viewer", async ({
  page,
}) => {
  await page.route("https://raw.githubusercontent.com/**", (r) => r.abort());
  await page.route("**/data/dos/*", (r) => r.abort(), { times: 1 });
  await page.goto("/");
  await page.getByRole("button", { name: "Data library" }).click();
  await page
    .getByLabel("Database", { exact: true })
    .selectOption({ label: "Phonix" });
  await page
    .getByPlaceholder("Formula, MP ID or space group")
    .fill("mp-504211");
  await page.locator(".record").first().click();
  await page.getByRole("button", { name: "Retry DOS" }).click();
  await expect(page.locator(".dosplot svg")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open Phonix" })).toHaveAttribute(
    "target",
    "_blank",
  );
});

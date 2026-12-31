import { test, expect } from "@playwright/test";
import { gzipSync } from "node:zlib";
test("DFT and MLP catalog badges, metadata-only detail and published bands", async ({
  page,
}) => {
  const mp40 = {
    rows: {
      1094108: [
        "Na2Zn2S3",
        14,
        null,
        "",
        "phonon-calculation-output/resume_le40_gpu3/mp-mp-1094108__Na2Zn2S3__sg-14.yaml",
        "completed-phonon unStable",
      ],
    },
  };
  const ready = {
    rows: {
      69: [
        "Sm",
        194,
        -0.01,
        "bands/69.json.gz",
        "phonon-calculation-output/resume_le40_gpu0/mp-mp-69__Sm__sg-194.yaml",
        "Stable",
      ],
    },
    local: ["69"],
  };
  const mph = {
    rows: {
      2872104: [
        "CdTe",
        152,
        -0.144,
        "bands/2872104.json.gz",
        "mp_2860001-2880000.tar",
        "",
      ],
    },
  };
  const payload = {
    cell: {
      types: ["Cd", "Te"],
      pos: [
        [0, 0, 0],
        [0.5, 0.5, 0.5],
      ],
      lattice: [
        [4, 0, 0],
        [0, 4, 0],
        [0, 0, 4],
      ],
    },
    expandedBands: {
      q: [
        [0, 0, 0],
        [0.5, 0, 0],
      ],
      segments: [2],
      labels: [
        [0, "Γ"],
        [1, "X"],
      ],
      frequencyTHz: [
        [0, 0, 0, 1, 2, 3],
        [-0.144, 1, 2, 3, 4, 5],
      ],
    },
  };
  const body = (j) => gzipSync(JSON.stringify(j));
  const mlpPayload = {
    cell: { ...payload.cell, types: ["Sm", "Sm"] },
    expandedBands: {
      ...payload.expandedBands,
      frequencyTHz: [
        [0, 0, 0, 1, 2, 3],
        [-0.01, 1, 2, 3, 4, 5],
      ],
    },
  };
  await page.route("**/data/expanded/MP40/69.json.gz", (r) =>
    r.fulfill({ status: 200, body: body(mlpPayload) }),
  );
  await page.route("**/data/expanded/*.json.gz", (r) => {
    const url = r.request().url();
    return r.fulfill({
      status: 200,
      contentType: "application/octet-stream",
      body: body(
        url.endsWith("mp40-index.json.gz")
          ? mp40
          : url.endsWith("mp40-priority.json.gz")
            ? ready
            : url.endsWith("mp-harmonic-data-1.json.gz")
              ? mph
              : { rows: {} },
      ),
    });
  });
  await page.route(
    "https://raw.githubusercontent.com/TMM-Group/Phonon-Studio/**",
    (r) => {
      const url = r.request().url();
      if (url.endsWith("/bands/2872104.json.gz"))
        return r.fulfill({
          status: 200,
          contentType: "application/octet-stream",
          body: body(payload),
        });
      return r.fulfill({ status: 404 });
    },
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Data library", exact: true }).click();
  await page.getByLabel("Calculation method").selectOption("MLP");
  await expect(page.locator(".datasetCoverage")).toHaveCount(0);
  await expect(page.getByLabel("Availability", { exact: true })).toHaveValue(
    "With spectra",
  );
  await expect(page.locator(".record")).toHaveCount(1);
  await expect(page.locator(".record")).toContainText("mp-69");
  await page.locator(".record").click();
  await expect(page.locator(".material .methodTag")).toHaveText("MLP");
  await expect(page.locator(".archiveNotice")).toContainText("MatterSim");
  await expect(page).toHaveURL(/source=MP40&id=mp-69/);
  await page.reload();
  await expect(page.locator(".material .methodTag")).toHaveText("MLP");
  await expect(page.locator(".ident")).toHaveText("mp-69");
  await page.getByRole("button", { name: "Expand plot" }).click();
  for (const size of [
    { width: 390, height: 844 },
    { width: 568, height: 320 },
  ]) {
    await page.setViewportSize(size);
    await expect(page.locator(".strip")).toBeHidden();
    await expect(page.locator(".plot")).toBeVisible();
    expect((await page.locator(".plot").boundingBox()).height).toBeGreaterThan(
      150,
    );
  }
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator(".plot")).toBeVisible();
  await expect(page.locator("footer")).toContainText("2 q points");
  await page.getByRole("button", { name: "Data library", exact: true }).click();
  await page.getByLabel("Calculation method").selectOption("MLP");
  await page
    .getByPlaceholder("Formula, MP ID or space group")
    .fill("mp-1094108");
  await expect(page.locator(".record")).toHaveCount(0);
  await page.getByRole("button", { name: "Show matching metadata" }).click();
  await expect(page.locator(".record")).toContainText("No bands");
  await expect(page.locator(".record")).toHaveCount(1);
  await expect(page.locator(".record")).toContainText("MLP");
  await page.locator(".record").click();
  await expect(page.locator(".expandedDetail")).toContainText(
    "MatterSim-v1.0.0-5M",
  );
  await expect(page.locator(".expandedDetail")).toContainText(
    "no spectrum in Studio",
  );
  await page
    .getByRole("button", { name: "Back to library", exact: false })
    .click();
  await page
    .getByLabel("Availability", { exact: true })
    .selectOption("With spectra");
  await page.getByLabel("Calculation method").selectOption("DFT");
  await page
    .getByPlaceholder("Formula, MP ID or space group")
    .fill("mp-2872104");
  await page.locator(".record").filter({ hasText: "MP Harmonic v1.1" }).click();
  await expect(page.locator(".material .methodTag")).toHaveText("DFT");
  await expect(page.locator("footer")).toContainText("2 q points");
  await expect(page.locator(".archiveNotice")).toContainText("no eigenvectors");
  await expect(page).toHaveURL(/source=MPH&id=mp-2872104/);
  await page.goto("/?source=MP40&id=mp-2872104");
  await expect(page.getByRole("alert")).toContainText("No spectrum");
  await expect(page.locator(".plot")).toHaveCount(0);
});

import {test,expect} from "@playwright/test";
import {gzipSync} from "node:zlib";
test("DFT and MLP catalog badges, metadata-only detail and published bands",async({page})=>{
  const mp40={rows:{"1094108":["Na2Zn2S3",14,null,"","phonon-calculation-output/resume_le40_gpu3/mp-mp-1094108__Na2Zn2S3__sg-14.yaml","completed-phonon unStable"]}};
  const mph={rows:{"2872104":["CdTe",152,-0.144,"bands/2872104.json.gz","mp_2860001-2880000.tar",""]}};
  const payload={cell:{types:["Cd","Te"],pos:[[0,0,0],[.5,.5,.5]],lattice:[[4,0,0],[0,4,0],[0,0,4]]},expandedBands:{q:[[0,0,0],[.5,0,0]],segments:[2],labels:[[0,"Γ"],[1,"X"]],frequencyTHz:[[0,0,0,1,2,3],[-.144,1,2,3,4,5]]}};
  const body=j=>gzipSync(JSON.stringify(j));
  await page.route("**/data/expanded/*.json.gz",r=>{
    const url=r.request().url();
    return r.fulfill({status:200,contentType:"application/octet-stream",body:body(url.endsWith("mp40-index.json.gz")?mp40:url.endsWith("mp-harmonic-data-1.json.gz")?mph:{rows:{}})});
  });
  await page.route("https://raw.githubusercontent.com/TMM-Group/Phonon-Studio/**",r=>{
    const url=r.request().url();
    if(url.endsWith("/bands/2872104.json.gz")) return r.fulfill({status:200,contentType:"application/octet-stream",body:body(payload)});
    return r.fulfill({status:404});
  });
  await page.goto("/");
  await page.getByRole("button",{name:"Data library",exact:true}).click();
  await page.getByLabel("Calculation method").selectOption("MLP");
  await page.getByPlaceholder("Formula, MP ID or space group").fill("mp-1094108");
  await expect(page.locator(".record")).toHaveCount(1);
  await expect(page.locator(".record")).toContainText("MLP");
  await page.locator(".record").click();
  await expect(page.locator(".expandedDetail")).toContainText("MatterSim-v1.0.0-5M");
  await expect(page.locator(".expandedDetail")).toContainText("not yet been mirrored");
  await page.getByRole("button",{name:"Back to library",exact:false}).click();
  await page.getByLabel("Calculation method").selectOption("DFT");
  await page.getByPlaceholder("Formula, MP ID or space group").fill("mp-2872104");
  await page.locator(".record").filter({hasText:"MP Harmonic v1.1"}).click();
  await expect(page.locator(".material .methodTag")).toHaveText("DFT");
  await expect(page.locator("footer")).toContainText("2 q points");
  await expect(page.locator(".archiveNotice")).toContainText("no eigenvectors");
});

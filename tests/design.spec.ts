import { expect, test, type Page } from "@playwright/test";

async function openDesigns(page: Page) {
  await page.getByRole("button", { name: "Your designs" }).click();
  return page.getByRole("dialog", { name: "Your designs" });
}

test("two tabs editing the starter canvas keep both versions after reload", async ({ page, context }) => {
  const other = await context.newPage();
  const tabs = [page, other];
  await Promise.all(tabs.map(async tab => {
    await tab.goto("/design");
    await expect(tab.getByLabel("Design name")).toHaveValue("Example: URL shortener");
  }));

  await Promise.all(tabs.map((tab, i) => tab.getByLabel("Design name").fill("Canvas " + i)));
  const list = await openDesigns(page);
  for (const title of [/^Canvas 0/, /^Canvas 1/]) {
    await expect(list.getByRole("button", { name: title })).toBeVisible();
  }
  await page.reload();
  const restored = await openDesigns(page);
  for (const title of [/^Canvas 0/, /^Canvas 1/]) {
    await expect(restored.getByRole("button", { name: title })).toBeVisible();
  }
});

test("design import refuses unrelated files and accepts a real export", async ({ page }) => {
  await page.goto("/design");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("button", { name: "Download JSON" }).click();
  const file = await (await download).path();
  const list = await openDesigns(page);
  for (const contents of ["{}", "[]", '{"version":2,"completed":{}}']) {
    const picker = page.waitForEvent("filechooser");
    await list.getByRole("button", { name: "Import JSON" }).click();
    await (await picker).setFiles({ name: "not-design.json", mimeType: "application/json", buffer: Buffer.from(contents) });
    await expect(list.getByRole("alert")).toBeVisible();
    await expect(list.getByRole("listitem")).toHaveCount(1);
    await list.getByRole("button", { name: "Close" }).click();
    await openDesigns(page);
  }
  const picker = page.waitForEvent("filechooser");
  await list.getByRole("button", { name: "Import JSON" }).click();
  await (await picker).setFiles(file);
  await expect(list).toBeHidden();
  await page.reload();
  const restored = await openDesigns(page);
  await expect(restored.getByRole("button", { name: /^Example: URL shortener/ })).toHaveCount(2);
});

test("mobile canvas warns about failed storage and keeps the editable draft", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/design");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  });
  const title = page.getByLabel("Design name");
  await title.fill("Keep this draft");
  await expect(page.getByRole("alert").filter({ hasText: /not saved/i })).toBeVisible();
  await expect(title).toHaveValue("Keep this draft");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.getByRole("button", { name: "Download JSON" })).toBeEnabled();
});

import { test, expect } from "@playwright/test";

test("failed reset and import leave the current plan and checklist intact", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByText("Plan settings").click();
  await page.getByLabel("Target role").fill("Platform engineer");
  await page.getByText("Save plan").click();
  const download = page.waitForEvent("download");
  await page.getByText("Export progress").click();
  const backup = await (await download).path();

  await page.getByText("Plan settings").click();
  await page.getByLabel("Target role").fill("Backend engineer");
  await page.getByText("Save plan").click();
  const goal = page.getByRole("checkbox", { name: /Daily goal .*Spot the pattern/ });
  await goal.press("Space");
  await expect(goal).toBeChecked();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  });
  page.on("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByText(/Could not reset/)).toBeVisible();
  await expect(page.getByText("Backend engineer", { exact: true })).toBeVisible();
  await expect(goal).toBeChecked();
  await page.getByLabel("Progress backup").setInputFiles(backup);
  await expect(page.getByText(/Could not import/)).toBeVisible();
  await expect(page.getByText("Backend engineer", { exact: true })).toBeVisible();
  await expect(goal).toBeChecked();
  await page.reload();
  await expect(page.getByText("Backend engineer", { exact: true })).toBeVisible();
});

test("a lesson warns if completion only exists in memory", async ({ page }) => {
  await page.goto("/dsa/arrays/two-pointer");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  });
  await page.getByLabel("Mark as complete").click();
  await expect(page.getByLabel("Undo completion")).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: /progress/i })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Mark as complete")).toBeVisible();
});

test("missing an established pattern brings its next review forward", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 1, 10, 12));
  await page.goto("/dashboard");
  const id = "pattern:two-pointers";
  const progress = {
    version: 2, activity: {}, completed: {}, currentStreak: 0, maxStreak: 0,
    lastActiveDate: null, plan: {}, recent: [], patternStats: {},
    reviews: { [id]: { id, title: "Two Pointers", interval: 20, ease: 2.5, due: "2026-02-28", reps: 4, lapses: 0 } },
  };
  page.on("dialog", dialog => dialog.accept());
  await page.getByLabel("Progress backup").setInputFiles({
    name: "progress.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(progress)),
  });
  await expect(page.getByText("Progress imported.")).toBeVisible();
  await page.goto("/patterns?focus=two-pointers");
  await page.getByRole("button", { name: "Start round" }).click();
  for (let i = 0; i < 10; i++) {
    await page.getByRole("button", { name: /^[1-4]/ }).filter({ hasNotText: "Two Pointers" }).first().click();
    if (await page.getByRole("status").getByRole("heading").innerText() === "Two Pointers") break;
    await page.getByRole("button", { name: /Next problem/ }).click();
  }
  await expect(page.getByRole("status").getByText("Incorrect", { exact: false })).toBeVisible();
  await page.goto("/start");
  const review = page.getByRole("link", { name: /Come back tomorrow/ });
  await expect(page.getByRole("link", { name: /Try the pattern trainer/ })).toContainText("Completed");
  await expect(review).not.toContainText("Completed");
  await page.clock.setFixedTime(new Date(2026, 1, 11, 12));
  await page.goto("/review");
  const title = page.getByRole("heading", { name: "Two Pointers", exact: true });
  for (let i = 0; i < 10; i++) {
    await page.getByRole("button", { name: /Reveal notes/ }).waitFor();
    if (await title.isVisible()) break;
    await page.getByRole("button", { name: /Reveal notes/ }).click();
    await page.getByRole("button", { name: /^Good/ }).click();
  }
  await expect(title).toBeVisible();
});

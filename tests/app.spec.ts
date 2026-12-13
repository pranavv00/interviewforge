import { expect, test } from "@playwright/test";

test("closing search by shortcut clears the query and restores focus", async ({ page }) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: /Search/ }).first();
  await button.click();
  const input = page.getByRole("combobox");
  await input.fill("Two Pointer Technique");
  await expect(page.getByRole("option").first()).toContainText("Two Pointer Technique");
  await input.press("Control+k");
  await expect(input).toBeHidden();
  await expect(button).toBeFocused();
  await page.keyboard.press("/");
  await expect(input).toHaveValue("");
  await input.fill("Two Pointer Technique");
  await expect(page.getByRole("option").first()).toContainText("Two Pointer Technique");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/dsa\/arrays\/two-pointer$/);
});

test("clearing storage in another tab resets completion", async ({ page, context }) => {
  await page.goto("/dsa/arrays/two-pointer");
  await page.getByLabel("Mark as complete").click();
  await expect(page.getByLabel("Undo completion")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await other.evaluate(() => localStorage.clear());
  await expect(page.getByLabel("Mark as complete")).toBeVisible();
});

test("damaged progress does not break the dashboard", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("forge-progress-v2", '{"version":2,"reviews":null}'));
  await page.goto("/dashboard");
  await expect(page.getByText("Plan settings")).toBeVisible();
});

test("saving stories in separate tabs preserves both drafts", async ({ page, context }) => {
  const other = await context.newPage();
  const stories = [
    { tab: page, name: /^First draft/, draft: "First draft\nI recovered a delayed launch." },
    { tab: other, name: /^Second draft/, draft: "Second draft\nI fixed the backlog." },
  ];
  for (const { tab, draft } of stories) {
    await tab.goto("/stories");
    await tab.getByLabel("Your story draft").fill(draft);
  }
  for (const { tab, name } of stories) {
    await tab.getByRole("button", { name: "Save to story bank" }).click();
    await expect(tab.getByRole("button", { name })).toBeVisible();
  }
  await page.reload();
  for (const { name, draft } of stories) {
    await page.getByRole("button", { name }).click();
    await expect(page.getByLabel("Your story draft")).toHaveValue(draft);
  }
});

test("dragging a canvas handle creates a connection that survives reload", async ({ page }) => {
  await page.goto("/design");
  const source = page.getByRole("button", { name: /^Client: Browsers/ });
  const target = page.getByRole("button", { name: /^Service: Redirect API/ });
  const connection = page.getByRole("button", { name: "Connection Browsers + apps to Redirect API" });
  await source.click();
  await expect(source).toHaveAttribute("aria-pressed", "true");
  await expect(connection).toHaveCount(0);
  await page.getByTitle("Drag to connect").first().dragTo(target);
  await expect(connection).toBeVisible();
  await page.reload();
  await expect(connection).toBeVisible();
});

test("failed story saves leave the draft available", async ({ page }) => {
  await page.goto("/stories");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  });
  await page.getByLabel("Your story draft").fill("This draft must survive.");
  await page.getByRole("button", { name: "Save to story bank" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /story bank/i })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save to story bank" })).toBeEnabled();
  await expect(page.getByLabel("Your story draft")).toHaveValue("This draft must survive.");
});

test("search loads topics on demand and retries a failed download", async ({ page }) => {
  let downloads = 0;
  await page.route("**/search-topics.json", route => ++downloads === 1 ? route.abort() : route.continue());
  await page.goto("/");
  const search = page.getByRole("button", { name: /Search/ }).first();
  await expect(search).toBeVisible();
  expect(downloads).toBe(0);
  await search.click();
  const input = page.getByRole("combobox");
  await input.fill("Two Pointer Technique");
  await expect(page.getByText(/Topic search unavailable/)).toBeVisible();
  await input.press("Escape");
  for (let i = 0; i < 2; i++) {
    await search.click();
    await input.fill("Two Pointer Technique");
    await expect(page.getByRole("option").first()).toContainText("Two Pointer Technique");
    await input.press("Escape");
  }
  expect(downloads).toBe(2);
});

test("AI tools return invalid_key for malformed credentials", async ({ request }) => {
  for (const tool of ["approach", "code-review", "design-review", "mock", "plan", "scorecard", "story", "tutor", "twist"]) {
    const response = await request.post("/api/ai/" + tool, { headers: { "x-forge-byok": "invalid" }, data: {} });
    expect(response.status(), tool).toBe(400);
    expect((await response.json()).error.code).toBe("invalid_key");
  }
});

test("a damaged review list preserves the study plan through the next save", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("forge-progress-v2", JSON.stringify({
    version: 2, plan: { role: "Platform engineer" }, reviews: null,
  })));
  await page.goto("/dsa/arrays/two-pointer");
  await page.getByLabel("Mark as complete").click();
  await expect(page.getByLabel("Undo completion")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("Platform engineer", { exact: true })).toBeVisible();
});

test("progress backup round trip restores completion and review", async ({ page }) => {
  await page.goto("/dsa/arrays/two-pointer");
  await page.getByLabel("Mark as complete").click();
  await expect(page.getByText("Review scheduled")).toBeVisible();
  await page.goto("/dashboard");
  const download = page.waitForEvent("download");
  await page.getByText("Export progress").click();
  const file = await (await download).path();
  page.on("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByText("Study progress reset.")).toBeVisible();
  await page.goto("/dsa/arrays/two-pointer");
  await expect(page.getByLabel("Mark as complete")).toBeVisible();
  await expect(page.getByText("Review scheduled")).toBeHidden();
  await page.goto("/dashboard");
  await page.getByLabel("Progress backup").setInputFiles(file);
  await expect(page.getByText("Progress imported.")).toBeVisible();
  await page.goto("/dsa/arrays/two-pointer");
  await expect(page.getByLabel("Undo completion")).toBeVisible();
  await expect(page.getByText("Review scheduled")).toBeVisible();
});

test("overlapping saves from two tabs keep both stories", async ({ page, context }) => {
  const other = await context.newPage();
  const tabs = [page, other];
  await Promise.all(tabs.map(async (tab, i) => {
    await tab.goto("/stories");
    await tab.getByLabel("Your story draft").fill("Overlapping draft " + i);
  }));
  await Promise.all(tabs.map(tab => tab.getByRole("button", { name: "Save to story bank" }).click()));
  for (const tab of tabs) {
    for (const title of ["Overlapping draft 0", "Overlapping draft 1"]) {
      await expect(tab.getByRole("button", { name: new RegExp("^" + title) })).toBeVisible();
    }
  }
});

test("empty verification requests report a matching HTTP status and error code", async ({ request }) => {
  const status = await request.get("/api/ai/status");
  expect(status.ok()).toBeTruthy();
  expect(await status.json()).toMatchObject({ byokAllowed: true, serverKey: expect.any(Boolean) });
  const response = await request.post("/api/ai/verify", { data: {} });
  const code = (await response.json()).error.code;
  expect([
    { status: 400, code: "invalid_token" },
    { status: 503, code: "verification_unavailable" },
  ]).toContainEqual({ status: response.status(), code });
});

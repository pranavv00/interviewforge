import { expect, test } from "@playwright/test";

test("the starter path credits practice and a saved interview date", async ({ page }) => {
  await page.goto("/start");
  const practice = page.getByRole("link", { name: /Try the pattern trainer/ });
  const interview = page.getByRole("link", { name: /Set your interview date/ });
  await expect(practice).not.toContainText("Completed");
  await practice.click();
  await page.getByLabel("Difficulty").selectOption("easy");
  await page.getByRole("button", { name: "Start round" }).click();
  for (;;) {
    await page.getByRole("button", { name: /^1/ }).click();
    const advance = page.getByRole("button", { name: /Next problem|See results/ });
    if ((await advance.innerText()).includes("See results")) break;
    await advance.click();
  }
  await page.goto("/start");
  await expect(practice).toContainText("Completed");
  await expect(interview).not.toContainText("Completed");
  await interview.click();
  await page.getByRole("button", { name: "Plan settings" }).click();
  await page.getByLabel("Interview date", { exact: true }).fill("2030-06-01");
  await page.getByRole("button", { name: "Save plan" }).click();
  await page.goto("/start");
  await expect(interview).toContainText("Completed");
});

test("a drill and a marked reading complete their own path steps", async ({ page }) => {
  await page.goto("/start");
  await page.getByRole("radio", { name: /Comfortable/ }).check();
  const drill = page.getByRole("link", { name: /Debug unfamiliar code/ });
  await drill.click();
  await page.getByRole("group", { name: "Select faulty lines" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await page.goto("/start");
  await expect(drill).toContainText("Completed");
  await page.getByRole("radio", { name: /Senior/ }).check();
  const reading = page.getByRole("link", { name: /Critique a production design/ });
  await reading.click();
  await page.getByRole("checkbox", { name: /Read Dynamo/ }).check();
  await page.goto("/start");
  await expect(reading).toContainText("Completed");
});

test("the dashboard credits finishing a roadmap today and respects undo", async ({ page }) => {
  await page.goto("/dashboard");
  const lesson = page.getByRole("checkbox", { name: /Daily goal · Read one lesson/ });
  await page.getByRole("button", { name: "Plan settings" }).click();
  await page.getByRole("checkbox", { name: "Roadmaps", exact: true }).check();
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(lesson).not.toBeChecked();
  await page.goto("/roadmaps/backend-engineer");
  const step = page.getByRole("checkbox", { name: /Mark step done/, checked: false });
  await expect(step.first()).toBeVisible();
  while (await step.count()) await step.first().check();
  await expect(page.getByText("Complete", { exact: true })).toBeVisible();
  await page.goto("/dashboard");
  await expect(lesson).toBeChecked();
  await page.goto("/roadmaps/backend-engineer");
  await expect(page.getByText("Complete", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Step 1\./ }).click();
  await page.getByRole("checkbox", { name: /Mark step done\. Step 1,/ }).uncheck();
  await page.goto("/dashboard");
  await expect(lesson).not.toBeChecked();
});

test.describe("daily reviews", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  test("a review becomes due at local midnight without reloading the queue", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-08-03T23:58:00+05:30") });
    await page.goto("/dsa/arrays/two-pointer");
    await page.getByLabel("Mark as complete").click();
    await page.goto("/review");
    await expect(page.getByText("Nothing due.")).toBeVisible();
    await page.clock.fastForward("03:00");
    await expect(page.getByRole("heading", { name: "Two Pointer Technique" })).toBeVisible();
    await page.getByRole("button", { name: /Reveal notes/ }).click();
    await page.getByRole("button", { name: /^Good/ }).click();
    await page.goto("/start");
    await expect(page.getByRole("link", { name: /Come back tomorrow/ })).toContainText("Completed");
  });
});

test("a scored coding interview earns the first and mid-level badges only", async ({ page }) => {
  await page.route("**/api/ai/status", route => route.fulfill({ json: { serverKey: true, byokAllowed: true } }));
  await page.route("**/api/ai/mock", route => route.fulfill({
    body: route.request().postDataJSON().turns.length === 1 ? "How do you find a duplicate?" : "What is the runtime?",
  }));
  await page.route("**/api/ai/scorecard", route => route.fulfill({ json: {
    verdict: "hire", insufficientEvidence: false, summary: "Good explanation", dimensions: [],
    strengths: [], fixes: [], strongAnswer: "Use a set.", nextSteps: [],
  } }));
  await page.goto("/mock?track=dsa&level=mid");
  await page.getByRole("button", { name: "Start interview" }).click();
  await expect(page.getByText("How do you find a duplicate?")).toBeVisible();
  await page.getByRole("textbox").fill("Use a set to store seen values.");
  await page.getByRole("textbox").press("Enter");
  await expect(page.getByText("What is the runtime?")).toBeVisible();
  await page.getByRole("button", { name: "End & score" }).click();
  await expect(page.getByText("Good explanation")).toBeVisible();
  await page.goto("/start");
  await expect(page.getByRole("link", { name: /Try your first mock interview/ })).toContainText("Completed");
  await page.getByRole("radio", { name: /Comfortable/ }).check();
  await expect(page.getByRole("link", { name: /Run a mid-level mock/ })).toContainText("Completed");
  await page.getByRole("radio", { name: /Senior/ }).check();
  await expect(page.getByRole("link", { name: /Lead a staff-level mock/ })).not.toContainText("Completed");
});

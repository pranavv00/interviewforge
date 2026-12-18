import { expect, test } from "@playwright/test";
import { POST as score } from "../src/app/api/ai/scorecard/route";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/ai/status", route => route.fulfill({ json: { serverKey: true, byokAllowed: true } }));
});

test("a failed answer stays editable and retrying a commented program enables scoring", async ({ page }) => {
  const answer = "// Find the maximum\nreturn Math.max(...values);";
  const attempts: string[] = [];
  await page.route("**/api/ai/mock", route => {
    const turns = route.request().postDataJSON().turns;
    if (turns.length === 1) return route.fulfill({ body: "Find the largest element." });
    attempts.push(turns.at(-1).content);
    return attempts.length === 1
      ? route.fulfill({ status: 429, json: { error: { code: "busy", message: "Unavailable" } } })
      : route.fulfill({ body: "What if the input is empty?" });
  });
  await page.goto("/mock");
  await page.getByRole("button", { name: "Start interview" }).click();
  await expect(page.getByText("Find the largest element.")).toBeVisible();
  const draft = page.getByRole("textbox");
  await draft.fill(answer);
  await draft.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Unavailable" })).toBeVisible();
  await expect(draft).toHaveValue(answer);
  await draft.press("Enter");
  await expect(page.getByText("What if the input is empty?")).toBeVisible();
  await expect(page.getByRole("button", { name: "End & score" })).toBeEnabled();
  await expect(draft).toHaveValue("");
  expect(attempts).toEqual([answer, answer]);
});

test("tutor warns about oversized answers and accepts a corrected draft", async ({ page }) => {
  await page.route("**/api/ai/tutor", route => route.fulfill({
    body: route.request().postDataJSON().turns.length === 1 ? "Give an example." : "Example received.",
  }));
  await page.goto("/dsa/arrays/two-pointer");
  await page.getByRole("button", { name: /Quiz me/ }).click();
  const dialog = page.getByRole("dialog", { name: /AI tutor/ });
  await expect(dialog.getByText("Give an example.")).toBeVisible();
  const draft = dialog.getByRole("textbox");
  await draft.fill("x".repeat(4001));
  await expect(dialog.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
  await expect(draft).toHaveValue("x".repeat(4001));
  await draft.fill("Find two numbers.");
  await draft.press("Enter");
  await expect(dialog.getByText("Example received.")).toBeVisible();
});

test("mock setup keeps usable history entries when another entry is damaged", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("forge-mock-history", JSON.stringify([
    {}, { at: 1700000000000, track: "dsa", level: "mid", verdict: "hire", avg: 3 },
  ])));
  await page.goto("/mock");
  await expect(page.getByText("Hire", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start interview" })).toBeEnabled();
});

test("a revised story cannot inherit the previous draft's grade", async ({ page }) => {
  await page.route("**/api/ai/story", route => route.fulfill({ json: {
    score: 4, summary: "Original feedback", star: { situation: "a", task: "b", action: "c", result: "d" },
    ownership: "Strong", metrics: "Clear", buzzwords: [], probes: [], outline: "Outline", fitsQuestions: [],
  } }));
  await page.goto("/stories");
  const draft = page.getByLabel("Your story draft");
  await draft.fill("I organized a support rotation after a long customer outage.");
  await page.getByRole("button", { name: "Coach my story" }).click();
  await expect(page.getByText("Original feedback")).toBeVisible();
  await draft.fill("My unrelated draft");
  await expect(page.getByText("Original feedback")).toBeHidden();
  await page.getByRole("button", { name: "Save to story bank" }).click();
  const story = page.getByRole("button", { name: /^My unrelated draft/ });
  await expect(story).toBeVisible();
  await page.reload();
  await expect(story).toBeVisible();
  await expect(story).not.toContainText("Memorable");
});

test("scorecard accepts a long transcript, grades commented code and excludes commands", async () => {
  const originalFetch = globalThis.fetch;
  const env = process.env;
  let prompt = "";
  try {
    process.env = { ...env, TURNSTILE_SECRET_KEY: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "" };
    globalThis.fetch = async (_, init) => {
      prompt = JSON.parse(String(init?.body)).messages[0].content;
      const card = {
        verdict: "hire", insufficientEvidence: false, summary: "Good solution",
        dimensions: [
          "Problem understanding & clarification", "Approach & optimization", "Correctness of code",
          "Complexity analysis", "Testing & edge cases", "Communication",
        ].map(name => ({ name, score: 3, evidence: "Returned 42", improve: "Explain the constant." })),
        strengths: ["Concise"], fixes: ["Add a test"], strongAnswer: "Return the answer.", nextSteps: [],
      };
      return Response.json({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(card) }] });
    };
    const requestScore = (answer: string) => score(new Request("http://localhost/api/ai/scorecard", {
      method: "POST", headers: { "x-forge-byok": "sk-ant-test-credentials-only" },
      body: JSON.stringify({ track: "dsa", level: "mid", turns: [
        { role: "user", content: "Ready" },
        ...Array.from({ length: 9 }, () => [
          { role: "assistant", content: "問".repeat(5500) }, { role: "user", content: "/hint" },
        ]).flat(),
        { role: "assistant", content: "Show the code." },
        { role: "user", content: answer },
        { role: "assistant", content: "A".repeat(6000) },
      ] }),
    }));
    expect((await requestScore("/end")).status).toBe(400);
    expect(prompt).toBe("");
    const response = await requestScore("/* implementation */ return 42;");
    expect(prompt).toContain("/* implementation */ return 42;");
    expect(prompt).not.toContain("/hint");
    expect(response.status).toBe(200);
    expect((await response.json()).verdict).toBe("hire");
  } finally {
    globalThis.fetch = originalFetch;
    process.env = env;
  }
});

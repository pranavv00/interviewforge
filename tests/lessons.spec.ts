import { test, expect } from "@playwright/test";
import { readLesson } from "../src/lib/ai/lessons";

test("the sitemap serves real pages and search covers every published lesson and roadmap", async ({ page, request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const paths = Array.from((await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g), m => new URL(m[1]).pathname);
  expect(paths).toEqual(expect.arrayContaining(["/", "/dashboard", "/dsa/arrays/two-pointer", "/roadmaps/backend-engineer"]));
  expect(new Set(paths).size).toBe(paths.length);

  await page.goto("/");
  const published = new Map<string, string>();
  for (let i = 0; i < paths.length; i += 8) {
    const pages = await page.evaluate(async batch => Promise.all(batch.map(async path => {
      const response = await fetch(path, { redirect: "manual" });
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const title = doc.querySelector("h1")?.textContent?.trim() ?? "";
      const lesson = !!doc.querySelector('[aria-label="Mark as complete"]');
      return { path, status: response.status, title, lesson };
    })), paths.slice(i, i + 8));
    for (const { path, status, title, lesson } of pages) {
      expect(status, path).toBe(200);
      expect(title, path).toBeTruthy();
      if (lesson || path.startsWith("/roadmaps/")) {
        published.set(path, title);
      }
    }
  }
  expect(published.get("/dsa/arrays/two-pointer")).toBe("Two Pointer Technique");

  const response = await request.get("/search-topics.json");
  expect(response.status()).toBe(200);
  const topics: { href: string; title: string }[] = await response.json();
  expect(topics).toHaveLength(published.size);
  expect(new Map(topics.map(topic => [topic.href, topic.title]))).toEqual(published);
  for (const path of published.keys()) {
    expect(readLesson(path.slice(1) + ".md")?.body.trim(), path).toBeTruthy();
  }
});

test("the tutor can read a lesson and refuses missing or out-of-section documents", () => {
  const lesson = readLesson("dsa/arrays/two-pointer.md");
  expect(lesson?.title).toBe("Two Pointer Technique");
  expect(lesson?.body).toContain("opposite ends of a bookshelf");
  expect(readLesson("README.md")).toBeNull();
  expect(readLesson("dsa/../README.md")).toBeNull();
  expect(readLesson("dsa/missing.md")).toBeNull();
});

test("lesson formulas render on small screens and prices stay literal", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/system-design/fundamentals/latency-vs-throughput");
  const article = page.getByRole("article");
  const visible = await article.innerText();
  expect(visible).not.toContain("\\lambda");
  expect(visible.normalize("NFKC").replace(/\s/g, "")).toContain("L=λ×W");
  await page.goto("/system-design/core-components/caching");
  await expect(article.locator("mfrac").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/system-design/core-components/database-basics");
  await expect(article.getByText("balance = $500", { exact: true }).first()).toBeVisible();
});

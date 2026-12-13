import { test, expect } from "@playwright/test";
import { readLesson } from "../src/lib/ai/lessons";
import { getSearchTopics } from "../src/lib/search-index";

test("the deployed search index covers readable lessons", async ({ request }) => {
  const response = await request.get("/search-topics.json");
  expect(response.ok()).toBeTruthy();
  const topics = getSearchTopics();
  expect(await response.json()).toEqual(topics);
  expect(new Set(topics.map(item => item.href)).size).toBe(topics.length);
  for (const { href } of topics) {
    expect(readLesson(href.slice(1) + ".md")?.body.trim(), href).toBeTruthy();
  }
  expect(readLesson("README.md")).toBeNull();
  expect(readLesson("dsa/../README.md")).toBeNull();
  expect(readLesson("dsa/missing.md")).toBeNull();
});

# Market research: what candidates want (Dec 2026)

Sources: Reddit (r/leetcode, r/cscareerquestions, r/ExperiencedDevs, r/csMajors), Blind, Hacker News, Hello Interview, Trustpilot / Product Hunt reviews of AI interview tools, and 2026 reporting on interview format changes. Forum posts are anecdotes. Company-policy claims come mostly from secondary sources and should be confirmed with recruiters before being relied on.

## Top pain points

1. **Subscription fatigue.** Candidates stack 3–4 paid tools while job hunting and complain about auto-renewals and refund refusals.
2. **Passive-reading illusion.** Notes and videos feel like learning ("ah, that makes sense") until a blank editor under pressure.
3. **Pattern decay.** Grinding DSA, then switching to system design, wipes out the earlier patterns.
4. **Spaced repetition misused.** Anki on full solutions turns into memorizing code. People who succeeded switched to reviewing *patterns*.
5. **Sycophantic AI feedback.** AI mock tools give inflated "Strong Hire" scores and "Great approach!" to broken designs.
6. **Generic or hallucinated AI feedback.** Boilerplate advice, invented library flags, useless hints like "use BFS".
7. **System design as memorization.** Cookie-cutter diagrams with no one pushing back on trade-offs.
8. **Mid-level scale gap.** Engineers from smaller companies lack large-scale intuition and get rejected in design rounds now asked at L4/E4.
9. **Solo prep hides communication gaps.** Hundreds of solo problems, but no practice talking, pacing, or taking hints.
10. **Unreliable peer mocks.** No-shows and level mismatches on free peer platforms.
11. **Roadmap overwhelm.** Huge skill trees cause paralysis. People want a short, ordered path tied to their interview date.
12. **Cheating-tool backlash.** Stealth copilots are getting candidates flagged, and some companies are moving rounds back onsite.

## How interviews changed in 2025–2026

- **AI-assisted coding rounds.** Some loops now include a round where an AI assistant is allowed. Graders look at decomposition, prompt precision, and verifying or debugging AI output. Meta and a Google pilot are the most-reported examples. Most loops still keep at least one AI-off algorithm round.
- **Debugging and code comprehension.** Rounds that read and fix existing code are increasingly replacing pure puzzles.
- **System design moved down to mid-level,** often including AI components (RAG, LLM rate limits, cost).
- **Behavioral as the level gate.** Interviewers probe individual ownership and distrust rehearsed, AI-polished answers.
- **AI engineering topics** (LLMs, RAG, agents, evals, guardrails) now appear in general SWE loops.

## What we built in response

| Finding | Feature |
|---|---|
| Passive reading | Lesson tutor: "Explain it back", "Quiz me", "Twist" (constraint mutation), "Interview follow-ups" |
| Pattern decay, SR misuse | Review queue with SM-2 scheduling on topics **and patterns**, not solutions. Missed drills auto-enqueue the pattern. |
| Recognition under pressure | Pattern Trainer: original problem statements → pick the pattern, with cue explanations |
| Debugging and AI-code rounds | Debug Drills, including "AI-hallucination" bugs. AI-assisted mock round where the assistant plants subtle flaws. |
| Sycophantic or generic AI | All AI prompts require transcript evidence, concrete failing inputs, hint ladders, and calibrated verdicts that are never inflated |
| System design without pushback | System design mock with a skeptical staff-engineer persona and a 10x/100x traffic perturbation |
| Behavioral as level gate | Story Builder: bar-raiser critique, "we" vs "I", metrics to measure, never invents facts, competency coverage map |
| Roadmap overwhelm | Dashboard with interview-date countdown and a deterministic "Today" plan. Role roadmaps link skills to lessons. |
| AI engineering in loops | New AI Engineering curriculum (foundations, retrieval, agents, production, interview walkthroughs) |
| Subscription fatigue | Everything free, no login, progress export and import |

## What we deliberately avoid

- Live-interview cheating overlays or any "stealth" features.
- Inflated AI scores, and AI that writes candidates' stories for them.
- Paywalls, upsells, login walls.
- Fake metrics or social proof.

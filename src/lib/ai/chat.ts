export const MOCK_TRACKS = ["dsa", "system-design", "behavioral", "ai-assisted"] as const;
export type MockTrack = (typeof MOCK_TRACKS)[number];
export const MOCK_LEVELS = ["new-grad", "mid", "senior", "staff"] as const;
export type MockLevel = (typeof MOCK_LEVELS)[number];

export const MOCK = { maxTurns: 60, maxChars: 6000, maxTotal: 60_000 };
export const TUTOR = { maxTurns: 30, maxChars: 4000, maxTotal: 60_000 };
export const SCORECARD = { ...MOCK, maxTurns: MOCK.maxTurns + 2, maxTotal: 80_000 };

// A JSON escape takes up to six bytes per UTF-16 code unit. Allow space for roles and setup fields.
export const CHAT_BODY_BYTES = SCORECARD.maxTotal * 6 + 8192;

export function isMockCommand(text: string) {
  return text === "/hint" || text === "/end";
}

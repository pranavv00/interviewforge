export type AIKind = "interactive" | "grader";

const DEFAULT_MODEL = "claude-opus-5-5";
const MODELS = [DEFAULT_MODEL, "claude-sonnet-5-5", "claude-haiku-5-5"];

function configuredModel(name: string) {
  const value = process.env[name]?.trim();
  if (!value) return DEFAULT_MODEL;
  if (MODELS.includes(value)) return value;
  console.warn(`Invalid ${name}. Using ${DEFAULT_MODEL}.`);
  return DEFAULT_MODEL;
}

export const models: Record<AIKind, string> = {
  interactive: configuredModel("AI_MODEL_INTERACTIVE"),
  grader: configuredModel("AI_MODEL_GRADER"),
};

export function modelOptions(model: string, system: string) {
  return {
    model,
    ...(model === "claude-haiku-5-5" ? {} : {
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default" as const,
    }),
    system: [{ type: "text" as const, text: system, cache_control: { type: "ephemeral" as const } }],
  };
}

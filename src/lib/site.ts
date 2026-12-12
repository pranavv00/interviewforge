/** Canonical origin. Override with NEXT_PUBLIC_SITE_URL in deployment. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://interviewforge.com").replace(/\/$/, "");

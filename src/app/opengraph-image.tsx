import { ImageResponse } from "next/og";

export const alt = "Interview Forge — Prep that sticks. Free, no login.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// ImageResponse renders independently of the page theme and stylesheet.
export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{
      display: "flex", flexDirection: "column", justifyContent: "space-between",
      width: "100%", height: "100%", padding: "78px 88px 86px",
      backgroundColor: "#0a0a0b", color: "#ededec",
    }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 46, letterSpacing: "-1.8px" }}>
        <svg width="66" height="66" viewBox="0 0 24 24" style={{ marginRight: 20 }}>
          <rect width="24" height="24" rx="6" fill="#ededec" />
          <path d="M12 4.5 13.9 10.1 19.5 12 13.9 13.9 12 19.5 10.1 13.9 4.5 12 10.1 10.1Z" fill="#ff6b3d" />
        </svg>
        Interview Forge
      </div>
      <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid rgba(255,255,255,0.14)", paddingTop: 46 }}>
        <div style={{ display: "flex", fontSize: 128, lineHeight: 1.08, letterSpacing: "-7px" }}>
          Prep that sticks<span style={{ color: "#ff6b3d" }}>.</span>
        </div>
        <div style={{ marginTop: 28, fontSize: 50, letterSpacing: "-2px", color: "#a1a19c" }}>Free, no login.</div>
      </div>
    </div>,
    size,
  );
}

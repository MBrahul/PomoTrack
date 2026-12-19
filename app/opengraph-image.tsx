import { ImageResponse } from "next/og";

export const alt = "PomoTrack: free Pomodoro timer & study tracker";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "70px 90px",
        backgroundColor: "#07070c", backgroundImage: "radial-gradient(circle at 15% 20%, #4a1325 0%, rgba(7,7,12,0) 45%), radial-gradient(circle at 90% 90%, #4a2a0c 0%, rgba(7,7,12,0) 45%)", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 640 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 64, height: 64, borderRadius: 20, background: "linear-gradient(135deg,#f43f5e,#fb923c)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="13.5" r="7" /><path d="M12 13.5V9.5M9.5 3h5" /></svg>
            </div>
            <span style={{ fontSize: 40, fontWeight: 700 }}>PomoTrack</span>
          </div>
          <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.08, marginTop: 36, letterSpacing: -2 }}>Focus better. Track every study hour.</div>
          <div style={{ fontSize: 28, color: "#a1a1aa", marginTop: 24 }}>Free Pomodoro timer · live study rooms · streaks & leaderboards</div>
        </div>
        <div style={{ width: 340, height: 340, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
          <svg width="340" height="340" viewBox="0 0 340 340" style={{ position: "absolute", top: 0, left: 0 }}>
            <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f43f5e" /><stop offset="100%" stopColor="#fb923c" /></linearGradient></defs>
            <circle cx="170" cy="170" r="150" fill="none" stroke="#27272a" strokeWidth="18" />
            <path d="M170 20 A150 150 0 1 1 20 170" fill="none" stroke="url(#g)" strokeWidth="18" strokeLinecap="round" />
          </svg>
          <span style={{ fontSize: 92, fontWeight: 700 }}>25:00</span>
        </div>
      </div>
    ),
    size,
  );
}

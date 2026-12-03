import { ImageResponse } from "next/og";
import { APP_CONFIG } from "@/lib/config";

export const runtime = "edge";
export const alt = "AudioTwin: Find Your Wrapped Audio Twin";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "radial-gradient(circle at 82% 28%, rgba(118,215,234,0.28), rgba(242,125,82,0.18) 38%, #0c0f0d 72%)",
          backgroundColor: "#0c0f0d",
          color: "#f2f4ec",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              position: "relative",
              width: "58px",
              height: "36px",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: "0px",
                width: "36px",
                height: "36px",
                borderRadius: "999px",
                border: "4.5px solid #ddf279",
              }}
            />
            <div
              style={{
                position: "absolute",
                right: "0px",
                width: "36px",
                height: "36px",
                borderRadius: "999px",
                border: "4.5px solid #76d7ea",
              }}
            />
          </div>
          <span style={{ fontSize: "34px", fontWeight: 700, color: "#f2f4ec" }}>
            {APP_CONFIG.name}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "920px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: "68px",
              fontWeight: 800,
              lineHeight: 1.06,
            }}
          >
            <span style={{ color: "#f2f4ec" }}>Spotify gave you a twin.</span>
            <span style={{ color: "#ddf279" }}>Now say hi.</span>
          </div>
          <div style={{ fontSize: "28px", color: "#a1aba2", lineHeight: 1.4 }}>
            Match your Wrapped Audio Twin card by city, age, star sign, and top artists, then
            connect safely.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#76d7ea",
          }}
        >
          <span>Wrapped {APP_CONFIG.wrappedYear} Audio Twin Finder</span>
          <span style={{ color: "#ddf279", fontWeight: 600 }}>audiotwin-spotify.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

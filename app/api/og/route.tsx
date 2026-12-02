import { ImageResponse } from "next/og";
import { APP_CONFIG } from "@/lib/config";

export const runtime = "edge";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "88px 72px",
          background:
            "radial-gradient(circle at 50% 85%, rgba(118,215,234,0.28), rgba(242,125,82,0.18) 38%, #0c0f0d 72%)",
          color: "#f2f4ec",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: "30px",
            color: "#a1aba2",
          }}
        >
          <div
            style={{
              width: "24px",
              height: "24px",
              borderRadius: "999px",
              background: "#ddf279",
            }}
          />
          <span>{APP_CONFIG.name}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
          <div
            style={{
              fontSize: "76px",
              fontWeight: 800,
              lineHeight: 1.06,
              color: "#ddf279",
            }}
          >
            Looking for my Wrapped Audio Twin.
          </div>
          <div style={{ fontSize: "34px", color: "#f2f4ec", lineHeight: 1.35 }}>
            If you got an Audio Twin card this year, add yours so we can actually find each other.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(242,244,236,0.14)",
            paddingTop: "32px",
            fontSize: "26px",
            color: "#a1aba2",
          }}
        >
          <span>Zero private details shared</span>
          <span style={{ color: "#ddf279" }}>Wrapped {APP_CONFIG.wrappedYear}</span>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
    }
  );
}

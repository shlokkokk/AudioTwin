import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "16px",
          background:
            "radial-gradient(circle at 50% 50%, rgba(221,242,121,0.22), rgba(118,215,234,0.16) 50%, #0c0f0d 80%)",
          backgroundColor: "#0c0f0d",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            width: "46px",
            height: "30px",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: "0px",
              width: "28px",
              height: "28px",
              borderRadius: "999px",
              border: "3.5px solid #ddf279",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: "0px",
              width: "28px",
              height: "28px",
              borderRadius: "999px",
              border: "3.5px solid #76d7ea",
            }}
          />
        </div>
      </div>
    ),
    { ...size }
  );
}

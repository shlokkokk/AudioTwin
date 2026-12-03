import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "radial-gradient(circle at 50% 50%, rgba(221,242,121,0.24), rgba(118,215,234,0.18) 52%, #0c0f0d 82%)",
          backgroundColor: "#0c0f0d",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            width: "126px",
            height: "82px",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: "0px",
              width: "78px",
              height: "78px",
              borderRadius: "999px",
              border: "9px solid #ddf279",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: "0px",
              width: "78px",
              height: "78px",
              borderRadius: "999px",
              border: "9px solid #76d7ea",
            }}
          />
        </div>
      </div>
    ),
    { ...size }
  );
}

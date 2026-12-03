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
          backgroundColor: "#0c0f0d",
          padding: "16px",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "999px",
            background:
              "linear-gradient(135deg, #ddf279 0%, #76d7ea 35%, #f27d52 70%, #c59bff 100%)",
            padding: "10px",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "999px",
              backgroundColor: "#101411",
            }}
          >
            <svg width="106" height="106" viewBox="0 0 48 48" fill="none">
              <path
                d="M11 24C11 16.2 16.8 10.5 24 10.5C31.2 10.5 37 16.2 37 24"
                stroke="#f27d52"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <circle cx="19" cy="26" r="8.5" stroke="#ddf279" strokeWidth="2.1" />
              <circle cx="16.8" cy="24.5" r="1.2" fill="#ddf279" />
              <circle cx="21.2" cy="24.5" r="1.2" fill="#ddf279" />
              <path
                d="M16.5 28C17.4 29.3 20.6 29.3 21.5 28"
                stroke="#ddf279"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <circle cx="29" cy="26" r="8.5" stroke="#76d7ea" strokeWidth="2.1" />
              <circle cx="26.8" cy="24.5" r="1.2" fill="#76d7ea" />
              <circle cx="31.2" cy="24.5" r="1.2" fill="#76d7ea" />
              <path
                d="M26.5 28C27.4 29.3 30.6 29.3 31.5 28"
                stroke="#76d7ea"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}

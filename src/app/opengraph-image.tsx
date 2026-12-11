import { ImageResponse } from "next/og";
import { box } from "@/config/box";

export const alt = box.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #fff1f2, #f5f3ff 55%, #eff6ff)",
          color: "#121014",
        }}
      >
        <div style={{ fontSize: 80 }}>{box.name}</div>
        <div style={{ fontSize: 36, marginTop: 24, color: "#be185d" }}>
          {`Chaque semaine à ${box.city}`}
        </div>
      </div>
    ),
    size,
  );
}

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
          background: "#9c5436",
          color: "#f4e6d2",
        }}
      >
        <div style={{ fontSize: 80 }}>{box.name}</div>
        <div style={{ fontSize: 36, marginTop: 24, color: "#ffd199" }}>
          {`Chaque lundi soir à ${box.city}`}
        </div>
      </div>
    ),
    size,
  );
}

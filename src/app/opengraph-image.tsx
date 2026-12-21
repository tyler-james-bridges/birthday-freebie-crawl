import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Birthday Freebie Crawl. 18 birthday offers checked. 3 aren't free.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

async function loadFont(file: string): Promise<ArrayBuffer> {
  const buffer = await readFile(path.join(process.cwd(), "src/fonts", file));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

export default async function OpenGraphImage() {
  const [dmSansRegular, dmSansSemiBold, dmSansBold, jetbrainsMono] = await Promise.all([
    loadFont("DMSans-Regular.ttf"),
    loadFont("DMSans-SemiBold.ttf"),
    loadFont("DMSans-Bold.ttf"),
    loadFont("JetBrainsMono-Medium.ttf"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F7F7F5",
          padding: 48,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            backgroundColor: "#FFFFFF",
            border: "2px solid #E2E2DC",
            borderRadius: 36,
            padding: "56px 64px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "DM Sans",
              fontSize: 84,
              fontWeight: 700,
              letterSpacing: -2,
              color: "#161716",
              lineHeight: 1,
            }}
          >
            Birthday Crawl
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 28,
              alignSelf: "flex-start",
              backgroundColor: "#2B6E4F",
              color: "#FFFFFF",
              borderRadius: 999,
              padding: "12px 22px",
              fontFamily: "DM Sans",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            {"18 birthday offers checked. 3 aren't free."}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 36,
              gap: 14,
            }}
          >
            {["Walk-in with ID", "Not actually free"].map((label) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  backgroundColor: "#FFFFFF",
                  border: "2px solid #E2E2DC",
                  color: "#161716",
                  borderRadius: 999,
                  padding: "12px 20px",
                  fontFamily: "DM Sans",
                  fontSize: 24,
                  fontWeight: 600,
                }}
              >
                {label}
              </div>
            ))}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                backgroundColor: "#E6F1EB",
                color: "#1F5A3E",
                borderRadius: 999,
                padding: "12px 20px",
                fontFamily: "JetBrains Mono",
                fontSize: 24,
                fontWeight: 500,
              }}
            >
              {">_ Agent /SKILL.md"}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "DM Sans", data: dmSansRegular, weight: 400, style: "normal" },
        { name: "DM Sans", data: dmSansSemiBold, weight: 600, style: "normal" },
        { name: "DM Sans", data: dmSansBold, weight: 700, style: "normal" },
        { name: "JetBrains Mono", data: jetbrainsMono, weight: 500, style: "normal" },
      ],
    },
  );
}

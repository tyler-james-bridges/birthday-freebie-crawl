import { memberIdsFromQuery } from "@/lib/memberships";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import {
  DEFAULT_CITY,
  formatBirthdayLabel,
  resolveBirthdayQuery,
} from "@/lib/birthday";
import { buildCrawlPlan, selectedStops } from "@/lib/crawl";
import { normalizeCity } from "@/lib/city";
import { displayStamp } from "@/lib/labels";

const WIDTH = 1080;
const HEIGHT = 1350;

async function loadFont(file: string): Promise<ArrayBuffer> {
  const buffer = await readFile(path.join(process.cwd(), "src/fonts", file));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const resolved = resolveBirthdayQuery(url.searchParams.get("birthday"));
  if (!resolved.ok) {
    return Response.json({ error: resolved.error }, { status: 400 });
  }
  const birthday = resolved.birthday;
  const city = normalizeCity(url.searchParams.get("city") || DEFAULT_CITY) || DEFAULT_CITY;
  const stopIds = (url.searchParams.get("stops") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  const plan = buildCrawlPlan({ birthday, city, memberIds: memberIdsFromQuery(url.searchParams) });
  const selected = selectedStops(plan, stopIds);
  const needsPurchase = selected.some((brand) => brand.stamp === "NEEDS $");
  const skippedNotFree = plan.notActuallyFree.length;

  const [regular, bold] = await Promise.all([
    loadFont("IBMPlexMono-Regular.ttf"),
    loadFont("IBMPlexMono-Bold.ttf"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#F7F7F5",
          color: "#161716",
          fontFamily: "IBM Plex Mono",
          padding: "56px 64px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", fontSize: 28, letterSpacing: 6 }}>
          BIRTHDAY FREEBIE CRAWL
        </div>
        <div style={{ display: "flex", justifyContent: "center", fontSize: 20, marginTop: 8 }}>
          HAUL RECEIPT
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 22, letterSpacing: 4 }}>
          {"- ".repeat(24).trim()}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 24, fontSize: 24 }}>
          <span>CITY</span>
          <span>{city.toUpperCase()}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 24 }}>
          <span>BIRTHDAY</span>
          <span>{formatBirthdayLabel(birthday)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 24 }}>
          <span>COUNTDOWN</span>
          <span>{plan.countdown}</span>
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 22, letterSpacing: 4 }}>
          {"- ".repeat(24).trim()}
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 20, flexGrow: 1 }}>
          {selected.length === 0 ? (
            <div style={{ display: "flex", fontSize: 24 }}>NO STOPS CHECKED</div>
          ) : (
            selected.map((brand) => (
              <div
                key={brand.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 22,
                  marginBottom: 12,
                }}
              >
                <span>{brand.name.toUpperCase()}</span>
                <span
                  style={{
                    color: displayStamp(brand.stamp) === "FREE" ? "#2B6E4F" : "#161716",
                  }}
                >
                  {displayStamp(brand.stamp)}
                </span>
              </div>
            ))
          )}
        </div>
        <div style={{ display: "flex", marginTop: 12, fontSize: 22, letterSpacing: 4 }}>
          {"- ".repeat(24).trim()}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20, fontSize: 24 }}>
          <span>STOPS</span>
          <span>{String(selected.length)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 24 }}>
          <span>SKIPPED (NOT FREE)</span>
          <span>{String(skippedNotFree)}</span>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 18,
            fontSize: 32,
            fontWeight: 700,
          }}
        >
          <span>BEFORE YOU GO</span>
          <span>{needsPurchase ? "CHECK SPEND RULES" : "CONFIRM OFFERS"}</span>
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 22, letterSpacing: 4 }}>
          {"- ".repeat(24).trim()}
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      fonts: [
        { name: "IBM Plex Mono", data: regular, weight: 400, style: "normal" },
        { name: "IBM Plex Mono", data: bold, weight: 700, style: "normal" },
      ],
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": 'inline; filename="birthday-haul-receipt.png"',
      },
    },
  );
}

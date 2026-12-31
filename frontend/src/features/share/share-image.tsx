import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";

import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { HomeDrawing, PlainLines } from "./drawings";
import { COLOURS, PADDING, SIZE, titleSize } from "./theme";

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

const FONTS = Promise.all([
  font("Geist-Regular.ttf"),
  font("Geist-Medium.ttf"),
  font("GeistMono-Medium.ttf"),
]);

// The data changes a few times a month, so a day is fresh enough.
const ONE_DAY = "public, max-age=86400, stale-while-revalidate=604800";
const ONE_MINUTE = "public, max-age=60";

type Props = {
  title: string;
  /** Scientific detail, such as "HBB p.Glu7Val". */
  detail?: string;
  text?: string;
  /** What fills the lower part. Without it, the two lines are drawn. */
  children?: ReactNode;
};

/** The picture that chats and social networks show next to a link. */
export async function shareImage(card: Props, cacheControl = ONE_DAY): Promise<ImageResponse> {
  const [regular, medium, mono] = await FONTS;
  return new ImageResponse(<Card {...card} />, {
    ...SIZE,
    fonts: [
      { name: "Geist", data: toBuffer(regular), weight: 400, style: "normal" },
      { name: "Geist", data: toBuffer(medium), weight: 500, style: "normal" },
      { name: "Geist Mono", data: toBuffer(mono), weight: 500, style: "normal" },
    ],
    headers: { "Cache-Control": cacheControl },
  });
}

export const homeImage = (cacheControl?: string) =>
  shareImage(
    {
      title: SITE_TAGLINE,
      detail: "Sickle cell disease: GAG becomes GTG",
      children: <HomeDrawing />,
    },
    cacheControl,
  );

/** For an unknown page, or when the API is down. Kept only for a moment, so it can recover. */
export const failedImage = () => homeImage(ONE_MINUTE);

const toBuffer = (file: Buffer) => new Uint8Array(file).buffer;

function Card({ title, detail, text, children }: Props) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: PADDING,
        paddingBottom: 40,
        background: COLOURS.paper,
        color: COLOURS.ink,
        fontFamily: "Geist",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 30 }}>
          <svg viewBox="0 0 22 14" width="44" height="28">
            <path d="M0 0h6v6H0zM16 0h6v6h-6z" fill={COLOURS.ink} />
            <path d="M8 8h6v6H8z" fill={COLOURS.crimson} />
          </svg>
          <span style={{ fontWeight: 500 }}>{SITE_NAME}</span>
        </div>
        <div
          style={{
            marginTop: 40,
            fontSize: titleSize(title),
            fontWeight: 500,
            lineHeight: 1.05,
            letterSpacing: "-0.04em",
            lineClamp: 3,
            // Balanced lines ignore the limit, so very long titles go without.
            textWrap: title.length <= 90 ? "balance" : "wrap",
          }}
        >
          {title}
        </div>
        {detail && (
          <div style={{ marginTop: 20, fontSize: 32, color: COLOURS.teal, lineClamp: 1 }}>
            {detail}
          </div>
        )}
        {text && (
          <div
            style={{
              marginTop: 20,
              fontSize: 32,
              lineHeight: 1.35,
              color: COLOURS.soft,
              lineClamp: 2,
            }}
          >
            {text}
          </div>
        )}
      </div>
      {children ?? <PlainLines />}
    </div>
  );
}

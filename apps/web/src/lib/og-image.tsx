import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { BRAND_COLORS, LOGO_MARK } from "@/lib/brand";
import { siteConfig } from "@/site.config";

/** The size that social networks and messengers expect. */
export const OG_SIZE = { width: 1200, height: 630 } as const;

interface OgImageText {
  title: string;
  /** One or two sentences; more than three lines are cut off. */
  description: string;
  /** Small text above the title, e.g. the category of a tool. */
  label?: string;
}

const font = (name: string) =>
  readFile(join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans", `${name}.ttf`));

/** Draws the preview image of a page. Only for static routes: it runs while building. */
export async function createOgImage({
  title,
  description,
  label,
}: OgImageText): Promise<ImageResponse> {
  const [regular, semiBold] = await Promise.all([font("Geist-Regular"), font("Geist-SemiBold")]);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: BRAND_COLORS.dark,
        color: BRAND_COLORS.light,
        fontFamily: "Geist",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 40, fontWeight: 600 }}
      >
        <svg width="64" height="64" viewBox="0 0 32 32" fill={BRAND_COLORS.light}>
          <path fillRule="evenodd" d={LOGO_MARK} />
        </svg>
        {siteConfig.name}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {label && <div style={{ fontSize: 32, color: "#a1a1a1" }}>{label}</div>}
        <div
          style={{
            display: "block",
            fontSize: title.length > 24 ? 72 : 88,
            fontWeight: 600,
            letterSpacing: "-0.03em",
            lineHeight: 1.1,
            lineClamp: 2,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "block",
            fontSize: 36,
            lineHeight: 1.4,
            color: "#d4d4d4",
            lineClamp: 3,
          }}
        >
          {description}
        </div>
      </div>
    </div>,
    {
      ...OG_SIZE,
      fonts: [
        { name: "Geist", data: regular, weight: 400 },
        { name: "Geist", data: semiBold, weight: 600 },
      ],
    },
  );
}

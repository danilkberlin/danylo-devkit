import { describe, expect, it } from "vitest";

import { pageMetadata } from "./page-metadata";

describe("pageMetadata", () => {
  it("describes a page for search engines and link previews", () => {
    const metadata = pageMetadata({
      title: "Base64",
      description: "Encode text.",
      path: "/tools/base64",
      image: "/og/tools/base64.png",
    });

    expect(metadata.title).toBe("Base64 · Danylo DevKit");
    expect(metadata.description).toBe("Encode text.");
    expect(metadata.alternates?.canonical).toBe("http://localhost:3000/tools/base64");
    expect(metadata.openGraph).toMatchObject({
      title: "Base64",
      url: "http://localhost:3000/tools/base64",
      images: [{ url: "http://localhost:3000/og/tools/base64.png", width: 1200, height: 630 }],
    });
  });

  it("uses the name of the site and the default image for the home page", () => {
    const metadata = pageMetadata({ description: "Developer tools.", path: "/" });

    expect(metadata.title).toBe("Danylo DevKit");
    expect(metadata.openGraph).toMatchObject({
      title: "Danylo DevKit",
      images: [{ url: "http://localhost:3000/og/default.png" }],
    });
  });
});

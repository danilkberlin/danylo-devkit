import { describe, expect, it } from "vitest";

import { makeTool } from "@/test/tool";

import { toolStructuredData, toScriptJson } from "./structured-data";

const tool = makeTool("json-formatter", { name: "JSON Formatter" });
const text = { name: tool.name, description: tool.description, catalog: "Tools" };

describe("toolStructuredData", () => {
  const [app, breadcrumb] = toolStructuredData(tool, text)["@graph"];

  it("describes the tool as a free application", () => {
    expect(app).toMatchObject({
      "@type": ["SoftwareApplication", "WebApplication"],
      name: "JSON Formatter",
      url: "http://localhost:3000/tools/json-formatter",
      image: "http://localhost:3000/og/tools/json-formatter.png",
      offers: { price: 0, priceCurrency: "EUR" },
    });
  });

  it("leads from the home page to the tool", () => {
    expect(breadcrumb).toMatchObject({
      "@type": "BreadcrumbList",
      itemListElement: [
        { position: 1, name: "Danylo DevKit", item: "http://localhost:3000/" },
        { position: 2, name: "Tools", item: "http://localhost:3000/tools" },
        { position: 3, name: "JSON Formatter" },
      ],
    });
  });
});

describe("toScriptJson", () => {
  it("can't end the script element, and stays the same data", () => {
    const data = { name: "</script><b>" };
    expect(toScriptJson(data)).not.toContain("<");
    expect(JSON.parse(toScriptJson(data))).toEqual(data);
  });
});

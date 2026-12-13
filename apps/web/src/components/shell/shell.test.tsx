import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MobileNav } from "@/components/shell/mobile-nav";
import { isActive } from "@/components/shell/nav-link";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";
import { siteConfig } from "@/site.config";
import { render } from "@/test/render";
import { mockSystemTheme } from "@/test/system-theme";

import messages from "../../../messages/en.json";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

beforeEach(() => {
  route.pathname = "/";
  mockSystemTheme("light");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("isActive", () => {
  it("matches the page itself and pages below it only", () => {
    expect(isActive("/tools", "/tools")).toBe(true);
    expect(isActive("/tools", "/tools/json-formatter")).toBe(true);
    expect(isActive("/tools", "/toolsmith")).toBe(false);
    expect(isActive("/tools", "/")).toBe(false);
  });
});

describe("SiteHeader", () => {
  it("shows every configured link, the theme toggle and the locale slot", () => {
    render(<SiteHeader localeSwitcher={<span>EN</span>} />);

    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    for (const { key, href } of siteConfig.headerLinks) {
      expect(nav.getByRole("link", { name: messages.nav[key] })).toHaveAttribute("href", href);
    }
    expect(screen.getByRole("link", { name: siteConfig.name })).toHaveAttribute("href", "/");
    expect(screen.getByRole("group", { name: "Theme" })).toBeInTheDocument();
    expect(screen.getByText("EN")).toBeInTheDocument();
  });

  it("marks the current section", () => {
    route.pathname = "/tools/json-formatter";
    render(<SiteHeader />);

    expect(screen.getByRole("link", { name: "Tools" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Docs" })).not.toHaveAttribute("aria-current");
  });
});

describe("SiteFooter", () => {
  it("shows every configured link", () => {
    render(<SiteFooter />);

    const nav = within(screen.getByRole("navigation", { name: "Footer" }));
    for (const { key, href } of siteConfig.footerLinks) {
      expect(nav.getByRole("link", { name: messages.nav[key] })).toHaveAttribute("href", href);
    }
  });

  it("shows the version and leads to the release notes", () => {
    render(<SiteFooter />);

    expect(screen.getByRole("link", { name: `Version ${siteConfig.version}` })).toHaveAttribute(
      "href",
      siteConfig.releasesUrl,
    );
  });
});

describe("MobileNav", () => {
  it("keeps focus inside and returns it to the button when closed", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const drawer = screen.getByRole("dialog", { name: "Menu" });
    for (let i = 0; i < siteConfig.headerLinks.length + 3; i++) {
      await user.tab();
      expect(drawer).toContainElement(document.activeElement as HTMLElement);
    }

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveFocus();
  });

  it("closes when the route changes", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<MobileNav />);
    await user.click(screen.getByRole("button", { name: "Open menu" }));

    route.pathname = "/docs";
    rerender(<MobileNav />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

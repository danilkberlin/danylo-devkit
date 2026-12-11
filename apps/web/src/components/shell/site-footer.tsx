import { NavLink } from "@/components/shell/nav-link";
import { siteConfig } from "@/site.config";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-muted-foreground">{siteConfig.description}</p>
        <nav aria-label="Footer" className="-mx-2 flex flex-wrap gap-x-1">
          {siteConfig.footerLinks.map((link) => (
            <NavLink key={link.label} link={link} className="px-2 py-1.5" />
          ))}
        </nav>
      </div>
    </footer>
  );
}

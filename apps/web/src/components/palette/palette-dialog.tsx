"use client";

import { FileTextIcon, type LucideIcon, ZapIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMessages, useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useDocsSearch } from "@/hooks/use-docs-search";
import { useToolList } from "@/hooks/use-tool-list";
import { manifestText } from "@/i18n/manifest-text";
import { getCommands, subscribeToCommands } from "@/lib/commands";
import { favorites, recent } from "@/lib/tool-lists";
import { icons } from "@/registry/icons";
import type { ToolManifest } from "@/registry/manifest";
import { createSearch } from "@/registry/search";

export interface PalettePage {
  title: string;
  href: string;
}

/** Sections of the docs to show, so that they don't bury the rest. */
const MAX_SECTIONS = 5;

interface PaletteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once closed, to put the focus back. */
  onClosed: () => void;
  tools: readonly ToolManifest[];
  docs: readonly PalettePage[];
}

interface PaletteItem {
  id: string;
  group: string;
  name: string;
  terms?: readonly string[];
  description?: string;
  Icon: LucideIcon;
  onSelect: () => void;
}

/** The palette itself. Loaded when it is first opened, see `command-palette.tsx`. */
export default function PaletteDialog({
  open,
  onOpenChange,
  onClosed,
  tools,
  docs,
}: PaletteDialogProps) {
  const t = useTranslations();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
        className="top-[12%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogTitle className="sr-only">{t("palette.title")}</DialogTitle>
        <DialogDescription className="sr-only">{t("palette.description")}</DialogDescription>
        <PaletteContent
          tools={tools}
          docs={docs}
          onDone={() => {
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

interface PaletteContentProps extends Pick<PaletteDialogProps, "tools" | "docs"> {
  onDone: () => void;
}

/** Separate, so that the query is empty again each time the dialog opens. */
function PaletteContent({ tools, docs, onDone }: PaletteContentProps) {
  const t = useTranslations();
  const messages = useMessages();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const commands = useSyncExternalStore(subscribeToCommands, getCommands, getCommands);
  const searchDocs = useDocsSearch();
  const favoriteIds = useToolList(favorites);
  const recentIds = useToolList(recent);

  const toolItem = (tool: ToolManifest, group: string): PaletteItem => ({
    ...manifestText(messages, "tools", tool.id, tool),
    id: `tool:${tool.id}`,
    group,
    terms: [tool.name, ...tool.tags, ...tool.keywords],
    Icon: icons[tool.icon],
    onSelect: () => {
      router.push(`/tools/${tool.slug}`);
    },
  });
  const pageItems = docs.map(({ title, href }): PaletteItem => ({
    id: `page:${href}`,
    group: t("nav.docs"),
    name: title,
    Icon: FileTextIcon,
    onSelect: () => {
      router.push(href);
    },
  }));
  const commandItems = commands.map(({ id, label, keywords, run }): PaletteItem => ({
    id: `command:${id}`,
    group: t("palette.actions"),
    name: label,
    terms: keywords,
    Icon: ZapIcon,
    onSelect: run,
  }));

  let items: PaletteItem[];
  if (query.trim() === "") {
    const find = (ids: readonly string[]) =>
      ids.flatMap((id) => tools.find((tool) => tool.id === id) ?? []);
    const favoriteTools = find(favoriteIds);
    const recentTools = find(recentIds).filter((tool) => !favoriteTools.includes(tool));
    const saved = [...favoriteTools, ...recentTools];
    items = [
      ...favoriteTools.map((tool) => toolItem(tool, t("toolLists.favorites"))),
      ...recentTools.map((tool) => toolItem(tool, t("toolLists.recent"))),
      ...tools
        .filter((tool) => !saved.includes(tool))
        .map((tool) => toolItem(tool, t("nav.tools"))),
      ...commandItems,
    ];
  } else {
    const all = [
      ...tools.map((tool) => toolItem(tool, t("nav.tools"))),
      ...pageItems,
      ...commandItems,
    ];
    const found = createSearch(all.map((item) => ({ ...item, item })))(query);
    const sections = typeof searchDocs === "function" ? searchDocs(query) : [];
    items = [
      ...found,
      // Last: names are what people look for here most of the time.
      ...sections
        .filter(({ href }) => !found.some(({ id }) => id === `page:${href}`))
        .slice(0, MAX_SECTIONS)
        .map(({ href, page, heading }): PaletteItem => ({
          id: `section:${href}`,
          group: t("palette.inDocs"),
          name: heading ? `${page} › ${heading}` : page,
          Icon: FileTextIcon,
          onSelect: () => {
            router.push(href);
          },
        })),
    ];
  }
  // Keeps the order of the items: the group with the best match comes first.
  const headings = [...new Set(items.map((item) => item.group))];

  return (
    <Command label={t("palette.title")} shouldFilter={false} loop>
      <CommandInput value={query} onValueChange={setQuery} placeholder={t("palette.placeholder")} />
      <CommandList label={t("palette.results")}>
        {items.length === 0 && <CommandEmpty>{t("palette.empty")}</CommandEmpty>}
        {headings.map((heading) => (
          <CommandGroup key={heading} heading={heading}>
            {items
              .filter(({ group }) => group === heading)
              .map(({ id, name, Icon, onSelect }) => (
                <CommandItem
                  key={id}
                  value={id}
                  onSelect={() => {
                    onDone();
                    onSelect();
                  }}
                >
                  <Icon aria-hidden="true" />
                  {name}
                </CommandItem>
              ))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  );
}

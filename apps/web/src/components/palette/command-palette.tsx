"use client";

import { SearchIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import type { PalettePage } from "@/components/palette/palette-dialog";
import { useSiteCommands } from "@/components/palette/use-site-commands";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useIsMac } from "@/hooks/use-is-mac";
import { useShortcut } from "@/hooks/use-shortcut";
import { shortcutKeys } from "@/lib/shortcuts";
import type { ToolManifest } from "@/registry/manifest";

const PaletteDialog = dynamic(() => import("@/components/palette/palette-dialog"), { ssr: false });

const SHORTCUT = { key: "k", mod: true };

interface CommandPaletteProps {
  tools: readonly ToolManifest[];
  docs: readonly PalettePage[];
}

/** Search button in the header and Ctrl/Cmd+K: opens tools, docs pages and actions. */
export function CommandPalette({ tools, docs }: CommandPaletteProps) {
  const t = useTranslations("palette");
  const mac = useIsMac();
  const [open, setOpen] = useState(false);
  // The dialog's code loads when it is first opened.
  const [used, setUsed] = useState(false);
  const focusedBefore = useRef<Element | null>(null);

  const show = () => {
    focusedBefore.current = document.activeElement;
    setUsed(true);
    setOpen(true);
  };

  useSiteCommands();
  useShortcut({
    ...SHORTCUT,
    description: t("title"),
    onTrigger: () => {
      if (open) setOpen(false);
      else show();
    },
  });

  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={show}
        className="text-muted-foreground max-lg:w-8 max-lg:px-0"
      >
        <SearchIcon aria-hidden="true" />
        <span className="max-lg:sr-only">{t("search")}</span>
        <KbdGroup aria-hidden="true" className="max-lg:hidden">
          {shortcutKeys({ ...SHORTCUT, description: "" }, mac).map((name) => (
            <Kbd key={name}>{name}</Kbd>
          ))}
        </KbdGroup>
      </Button>
      {used && (
        <PaletteDialog
          open={open}
          onOpenChange={setOpen}
          onClosed={() => {
            if (focusedBefore.current instanceof HTMLElement) focusedBefore.current.focus();
          }}
          tools={tools}
          docs={docs}
        />
      )}
    </>
  );
}

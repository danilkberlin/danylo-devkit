"use client";

import { KeyboardIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useShortcut } from "@/hooks/use-shortcut";
import {
  getShortcuts,
  isMac,
  type Shortcut,
  shortcutKeys,
  subscribeToShortcuts,
} from "@/lib/shortcuts";

const NONE: readonly Shortcut[] = [];
const neverChanges = () => () => undefined;

/** Button and `?` key that list every shortcut active on the page. */
export function ShortcutsDialog() {
  const t = useTranslations("shortcuts");
  const [open, setOpen] = useState(false);
  const shortcuts = useSyncExternalStore(subscribeToShortcuts, getShortcuts, () => NONE);
  const mac = useSyncExternalStore(neverChanges, isMac, () => false);

  useShortcut({
    key: "?",
    description: t("show"),
    onTrigger: () => {
      setOpen(true);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("title")}>
          <KeyboardIcon aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col gap-3">
          {shortcuts.map((shortcut) => (
            <div
              key={`${shortcut.key}-${shortcut.description}`}
              className="flex items-center justify-between gap-4"
            >
              <dt>{shortcut.description}</dt>
              <dd>
                <KbdGroup>
                  {shortcutKeys(shortcut, mac).map((name) => (
                    <Kbd key={name}>{name}</Kbd>
                  ))}
                </KbdGroup>
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

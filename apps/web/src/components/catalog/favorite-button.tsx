"use client";

import { StarIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { useToolList } from "@/hooks/use-tool-list";
import { favorites, toggleFavorite } from "@/lib/tool-lists";
import { cn } from "@/lib/utils";

interface FavoriteButtonProps {
  toolId: string;
  /** Name in the current language. */
  toolName: string;
  className?: string;
}

/** Star that adds a tool to the favorites or removes it. */
export function FavoriteButton({ toolId, toolName, className }: FavoriteButtonProps) {
  const t = useTranslations("toolLists");
  const isFavorite = useToolList(favorites).includes(toolId);

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={t("favorite", { name: toolName })}
      aria-pressed={isFavorite}
      title={t(isFavorite ? "remove" : "add")}
      onClick={() => {
        toggleFavorite(toolId);
      }}
      className={cn("text-muted-foreground aria-pressed:text-warning", className)}
    >
      <StarIcon aria-hidden="true" className={cn(isFavorite && "fill-current")} />
    </Button>
  );
}

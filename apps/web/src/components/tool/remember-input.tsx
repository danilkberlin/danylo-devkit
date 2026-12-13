import { useTranslations } from "next-intl";
import { useId } from "react";
import { toast } from "sonner";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export interface RememberInputProps {
  remembered: boolean;
  /** Returns false when the browser doesn't allow saving. */
  setRemembered: (remembered: boolean) => boolean;
}

/** Lets the user keep a tool's input in this browser. Get the props from `useToolInput`. */
export function RememberInput({ remembered, setRemembered }: RememberInputProps) {
  const t = useTranslations("rememberInput");
  const id = useId();

  return (
    <div className="flex shrink-0 items-center gap-2" title={t("hint")}>
      <Switch
        id={id}
        checked={remembered}
        onCheckedChange={(checked) => {
          if (!setRemembered(checked)) toast.error(t("failed"), { description: t("failedHint") });
        }}
      />
      <Label htmlFor={id}>{t("label")}</Label>
    </div>
  );
}

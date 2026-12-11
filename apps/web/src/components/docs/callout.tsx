import { InfoIcon, LightbulbIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const TYPES = {
  note: { Icon: InfoIcon, className: "border-info/30 bg-info/10", color: "text-info" },
  tip: { Icon: LightbulbIcon, className: "border-success/30 bg-success/10", color: "text-success" },
  warning: {
    Icon: TriangleAlertIcon,
    className: "border-warning/30 bg-warning/10",
    color: "text-warning",
  },
};

interface CalloutProps {
  type?: keyof typeof TYPES;
  children: ReactNode;
}

/** Highlighted remark. In MDX: `<Callout type="warning">…</Callout>`. */
export function Callout({ type = "note", children }: CalloutProps) {
  const t = useTranslations("docs");
  const { Icon, className, color } = TYPES[type];

  return (
    <div role="note" className={cn("flex gap-3 rounded-lg border p-4", className)}>
      <Icon className={cn("mt-1 size-4 shrink-0", color)} aria-hidden="true" />
      <div className="min-w-0">
        <p className={cn("font-medium", color)}>{t(type)}</p>
        {children}
      </div>
    </div>
  );
}

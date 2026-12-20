import { CircleCheckIcon, InfoIcon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";

import type { CheckStatus } from "@devkit/tools-http";

const ICONS = {
  pass: { Icon: CircleCheckIcon, className: "text-success" },
  warn: { Icon: TriangleAlertIcon, className: "text-warning" },
  fail: { Icon: OctagonXIcon, className: "text-destructive" },
  info: { Icon: InfoIcon, className: "text-info" },
} as const satisfies Record<CheckStatus, unknown>;

/** The icon of a result. Its meaning is in the text next to it. */
export function StatusIcon({ status }: { status: CheckStatus }) {
  const { Icon, className } = ICONS[status];
  return <Icon className={`mt-0.5 size-4 shrink-0 ${className}`} aria-hidden="true" />;
}

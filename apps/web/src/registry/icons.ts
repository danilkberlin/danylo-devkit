import {
  BinaryIcon,
  BracesIcon,
  DatabaseIcon,
  FingerprintIcon,
  GlobeIcon,
  HashIcon,
  KeyRoundIcon,
  LinkIcon,
  type LucideIcon,
  ServerIcon,
  ShieldIcon,
  WebhookIcon,
  WrenchIcon,
} from "lucide-react";

/**
 * Icons that manifests and categories can name. Add new ones here: an explicit list
 * keeps the rest of lucide out of the bundle.
 */
export const icons = {
  binary: BinaryIcon,
  braces: BracesIcon,
  database: DatabaseIcon,
  fingerprint: FingerprintIcon,
  globe: GlobeIcon,
  hash: HashIcon,
  key: KeyRoundIcon,
  link: LinkIcon,
  server: ServerIcon,
  shield: ShieldIcon,
  webhook: WebhookIcon,
  wrench: WrenchIcon,
} as const satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

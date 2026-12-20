import {
  BinaryIcon,
  BracesIcon,
  CalendarClockIcon,
  ClockIcon,
  DatabaseIcon,
  FileCodeIcon,
  FileDiffIcon,
  FingerprintIcon,
  GitCompareIcon,
  GlobeIcon,
  HashIcon,
  KeyRoundIcon,
  LinkIcon,
  type LucideIcon,
  RegexIcon,
  ServerIcon,
  ShieldIcon,
  TerminalIcon,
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
  calendar: CalendarClockIcon,
  clock: ClockIcon,
  code: FileCodeIcon,
  compare: GitCompareIcon,
  database: DatabaseIcon,
  fileCompare: FileDiffIcon,
  fingerprint: FingerprintIcon,
  globe: GlobeIcon,
  hash: HashIcon,
  key: KeyRoundIcon,
  link: LinkIcon,
  regex: RegexIcon,
  server: ServerIcon,
  shield: ShieldIcon,
  terminal: TerminalIcon,
  webhook: WebhookIcon,
  wrench: WrenchIcon,
} as const satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

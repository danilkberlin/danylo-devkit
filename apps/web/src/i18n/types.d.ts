import type messages from "../../messages/en.json";
import type { Locale } from "./config";

// Makes message keys type-checked: an unknown key fails `pnpm typecheck` and the build.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}

import { getRequestConfig } from "next-intl/server";

import en from "../../messages/en.json";
import { checkCatalog } from "./catalog";
import { currentLocale } from "./config";

/** Loads the messages of this build's locale. Any problem with them fails the build. */
export default getRequestConfig(async () => {
  const { default: messages } = (await import(`../../messages/${currentLocale}.json`)) as {
    default: typeof en;
  };
  checkCatalog(currentLocale, messages, en);

  return {
    locale: currentLocale,
    messages,
    // Prerendering and the browser must agree; show local times with an explicit zone.
    timeZone: "UTC",
    onError: (error) => {
      throw error;
    },
  };
});

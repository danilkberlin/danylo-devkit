import type { ComponentProps } from "react";

import { LOGO_MARK } from "@/lib/brand";

/** The logo without the name, in the color of the text around it. */
export function LogoMark(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" {...props}>
      <path fillRule="evenodd" d={LOGO_MARK} />
    </svg>
  );
}

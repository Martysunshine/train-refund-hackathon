"use client";

import { createContext, type ReactNode, useContext } from "react";
import { type Copy, copyFor } from "@/lib/copy";
import { DEFAULT_LOCALE, type Locale } from "./locales";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** Provides the visitor's language to client components (set once in the root layout). */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** Dictionary for the visitor's language (client components). */
export function useCopy(): Copy {
  return copyFor(useContext(LocaleContext));
}

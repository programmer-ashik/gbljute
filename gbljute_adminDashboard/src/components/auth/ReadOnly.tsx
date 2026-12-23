import { createContext, useContext, type ReactNode } from 'react';

/** True when the current page is "view only" for this account's role (set by PageGate). */
export const ReadOnlyContext = createContext(false);

export const useReadOnly = () => useContext(ReadOnlyContext);

/** Renders its children only for people who may change things on this page. */
export function EditOnly({ children }: { children: ReactNode }) {
  return useReadOnly() ? null : <>{children}</>;
}

'use client';

import { createContext, useContext } from 'react';

/** True when a legacy role dashboard is embedded inside the unified /faculty shell. */
export const FacultyEmbedContext = createContext(false);

export function useFacultyEmbedded(): boolean {
  return useContext(FacultyEmbedContext);
}

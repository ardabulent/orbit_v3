import { createContext, useContext, useMemo } from "react";
import {
  canWriteClass,
  type TeachingScope,
} from "@/organization/teachingScope";

/**
 * Y2: yazabildiği kapsam bütün sekmelere buradan ulaşır (`EducationPlatform`
 * sağlar). Sağlayıcı yoksa `null` — sınır yok, eski davranış.
 */
export const TeachingScopeContext = createContext<TeachingScope>(null);

export function useTeachingScope(): TeachingScope {
  return useContext(TeachingScopeContext);
}

/** Listeden yalnız yazabildiği sınıflar (kapsam yoksa liste aynen). */
export function useWritableClasses<T extends { id: string }>(
  classes: T[]
): T[] {
  const scope = useTeachingScope();
  return useMemo(
    () => (scope ? classes.filter(c => canWriteClass(scope, c.id)) : classes),
    [scope, classes]
  );
}

import type { QueryClient } from "@tanstack/react-query";
import {
  loadStudentClassScope,
  type StudentClassScope,
} from "../studentClassScope";
import { educationKeys } from "./educationKeys";

/**
 * Sınav ve ödev kancalarının ortak okuması: aynı öğrenci için 60 sn içinde
 * ikinci kez istek atmaz, aynı anda gelen iki çağrı tek isteği paylaşır.
 *
 * Hata yutulmaz, yalnız ertelenir: `undefined` dönerse servis okumayı kendisi
 * yapar ve hatayı kendi diliyle (sınav/ödev) fırlatır.
 */
export function fetchStudentClassScope(
  queryClient: QueryClient,
  organizationId: string,
  studentId: string
): Promise<StudentClassScope | undefined> {
  return queryClient
    .fetchQuery({
      queryKey: educationKeys.studentClassScope(organizationId, studentId),
      queryFn: () => loadStudentClassScope(organizationId, studentId),
      staleTime: 60_000,
      retry: false,
    })
    .catch(() => undefined);
}

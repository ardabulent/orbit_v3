-- Ödev eklerinin tablo yetkileri daraltılır (2026-12-06 analizi).
--
-- `20261202000000` tabloyu açarken diğer bütün tablolarda olan
-- `revoke all ... from anon, authenticated` satırını atlamıştı. Supabase yeni
-- tablolara bu iki role bütün yetkileri verdiği için canlıda:
--   * anon: SELECT, INSERT, UPDATE, DELETE, TRUNCATE, TRIGGER, REFERENCES
--   * authenticated: istenenlere ek olarak TRUNCATE, TRIGGER, REFERENCES
-- vardı. Satır kuralları (RLS) okuma ve yazmayı koruyordu, ama TRUNCATE
-- satır kurallarına tabi değildir. İnternetten kullanılabilir bir yolu yoktu
-- (PostgREST TRUNCATE sunmaz); katmanlı savunmadaki delik kapatılır.
--
-- Yetkiler, göçün niyet ettiği haline getirilir. Satır kurallarına
-- dokunulmaz. Şema geneli denetim: `function_grants.test.sql` 9–10.

revoke all on public.homework_attachments from anon, authenticated;

grant select, delete on public.homework_attachments to authenticated;
grant insert (organization_id, homework_id, object_path, file_name, mime_type, size_bytes)
  on public.homework_attachments to authenticated;

-- T3 deneyi C'nin SQL tarafını kaldırır (test kurulumu).
do $$
declare t text;
begin
  foreach t in array array['classes', 'class_teachers', 'schedule_entries',
    'organization_memberships', 'profiles', 'homework_assignments',
    'homework_submissions', 'class_enrollments'] loop
    execute format('drop trigger if exists zz_katman_bildir on public.%I', t);
  end loop;
end $$;
drop function if exists public.katman_bildir();
drop function if exists public.katman_izinli(text, uuid[]);
drop function if exists public.katman_ogretmen_adlari_veri(uuid[]);
drop function if exists public.katman_odev_sayilari_veri(uuid[]);
drop function if exists public.katman_isitma_kimlikleri(text);

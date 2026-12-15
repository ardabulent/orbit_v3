-- T3b-1 eşdeğerliği (YALNIZ test kurulumu): her hesap, kendi yetkisiyle
-- (satır güvenliği açık: rol authenticated), kapsamındaki her kurum için
-- today_lessons ve my_lessons_today'i, gördüğü en çok 15 öğrenci için
-- student_lessons_today'i sorar; yeni = zz_eski olmalı. zz_eski_student_ ve
-- zz_eski_my_ yeni today_lessons'ı çağırır; today_lessons ayrıca eskisiyle
-- karşılaştırıldığı için zincir tamdır.
-- Sınır: gece koşusunda bugünün yoklaması yoktur; yoklama bayrağı pgTAP
-- testinde (todays_lessons_equivalence) sınanır.
do $$
declare
  roller text[] := array(select rol from hesap order by rol, kimlik);
  kimlikler uuid[] := array(select kimlik from hesap order by rol, kimlik);
  i int; fark int := 0; toplam int := 0; dolu int := 0; karsilastirma int := 0;
  kurum uuid; ogr uuid; yeni jsonb; eski jsonb; ben text := current_user;
begin
  for i in 1 .. coalesce(array_length(kimlikler, 1), 0) loop
    perform set_config('request.jwt.claims',
      json_build_object('sub', kimlikler[i], 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    toplam := toplam + 1;
    for kurum in select unnest(public.current_user_scope_org_ids()) loop
      select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into yeni from public.today_lessons(kurum) t;
      select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into eski from public.zz_eski_today_lessons(kurum) t;
      karsilastirma := karsilastirma + 1;
      if jsonb_array_length(eski) > 0 then dolu := dolu + 1; end if;
      if yeni is distinct from eski then fark := fark + 1; raise notice 'FARK today % %', roller[i], kimlikler[i]; end if;

      select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into yeni from public.my_lessons_today(kurum) t;
      select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into eski from public.zz_eski_my_lessons_today(kurum) t;
      karsilastirma := karsilastirma + 1;
      if yeni is distinct from eski then fark := fark + 1; raise notice 'FARK my % %', roller[i], kimlikler[i]; end if;

      for ogr in
        select s.id from public.students s
        where s.organization_id = kurum
        order by (s.auth_user_id = kimlikler[i]) desc nulls last, s.id
        limit 15
      loop
        select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into yeni from public.student_lessons_today(ogr) t;
        select coalesce(jsonb_agg(to_jsonb(t) order by t::text), '[]') into eski from public.zz_eski_student_lessons_today(ogr) t;
        karsilastirma := karsilastirma + 1;
        if yeni is distinct from eski then fark := fark + 1; raise notice 'FARK student % % %', roller[i], kimlikler[i], ogr; end if;
      end loop;
    end loop;
    perform set_config('role', ben, true);
  end loop;
  raise notice 'SONUC hesap=% karsilastirma=% dolu=% fark=%', toplam, karsilastirma, dolu, fark;
  if fark > 0 then raise exception 'esdeger degil'; end if;
end $$;

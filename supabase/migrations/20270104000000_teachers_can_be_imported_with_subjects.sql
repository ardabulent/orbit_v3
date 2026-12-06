-- K1b: toplu öğretmen aktarma — önizleme (2026-12-07; DECISION_LOG "Öğretmen
-- branşı" + "G1 giriş ve hesap açma — kesin").
--
-- Dosya tarayıcıda okunur; sunucuya yalnız iki alan gider: ad soyad ve
-- branşlar (virgül ya da noktalı virgülle ayrılmış ders adları). Telefon
-- sütunu yok (kurum sahibi, 2026-12-07): mükerrer kontrolü ve ilk giriş
-- G1 ile telefonsuz oldu; kullanılmayan kişisel veri toplanmaz.
--
-- Bu fonksiyon yalnız denetler ve eşler; hiçbir şey yazmaz. Hesaplar
-- `create-members-bulk` (`mode: "prepare_teachers"`) ile şifresiz, kurumun
-- ilk giriş koduyla açılır; branşlar `set_teacher_subjects` ile verilir
-- (kurallar orada: yalnız etkin öğretmen, en çok 20, kurumun etkin dersi).
--
-- Döner:
--   rows: [{row, full_name, subject_ids[], unknown_subjects[], same_name,
--           duplicate_in_file}]
--   errors: [{row, field, message}]
--   unknown_subjects: kurumda olmayan ders adları (ilk yazım, tekilleşmiş)
--
-- Ders adı eşlemesi `turkish_name_key` ile: "matematik" = "Matematik",
-- "İngilizce" = "ingilizce". Aynı adlı öğretmen (kurumda ya da dosyada)
-- hata değil, uyarıdır: iki ayrı "Ayşe Yılmaz" olabilir.

create function public.preview_teacher_import(p_organization_id uuid, p_rows jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  satir jsonb;
  sira integer := 0;
  ad text;
  dersler text;
  parca text;
  ders_id uuid;
  bulunan uuid[];
  bilinmeyen text[];
  sonuc_satirlar jsonb := '[]'::jsonb;
  hatalar jsonb := '[]'::jsonb;
  tum_bilinmeyen text[] := '{}';
  gorulen_adlar text[] := '{}';
begin
  if not public.current_user_has_membership(p_organization_id, null, array['admin']::public.app_role[])
     or public.current_user_must_change_password() then
    raise exception 'Öğretmen aktarmayı yalnız kurum yöneticisi yapabilir.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Satırlar okunamadı.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_rows) > 100 then
    raise exception 'Bir dosyada en çok 100 öğretmen aktarılabilir.' using errcode = 'P0001';
  end if;

  for satir in select * from jsonb_array_elements(p_rows) loop
    sira := sira + 1;
    ad := regexp_replace(btrim(coalesce(satir ->> 'full_name', '')), '\s+', ' ', 'g');
    dersler := coalesce(satir ->> 'subjects', '');

    if ad = '' then
      hatalar := hatalar || jsonb_build_object('row', sira, 'field', 'full_name', 'message', 'Ad soyad boş.');
      continue;
    end if;
    if char_length(ad) > 120 then
      hatalar := hatalar || jsonb_build_object('row', sira, 'field', 'full_name', 'message', 'Ad soyad en çok 120 karakter olabilir.');
      continue;
    end if;

    bulunan := '{}';
    bilinmeyen := '{}';
    for parca in
      select btrim(p) from regexp_split_to_table(dersler, '[,;\n]') as p where btrim(p) <> ''
    loop
      select ders.id into ders_id
      from public.subjects as ders
      where ders.organization_id = p_organization_id
        and ders.archived_at is null
        and public.turkish_name_key(ders.name) = public.turkish_name_key(parca)
      order by ders.created_at
      limit 1;
      if ders_id is not null then
        if not ders_id = any(bulunan) then bulunan := bulunan || ders_id; end if;
      elsif not exists (
        select 1 from unnest(bilinmeyen) as b where public.turkish_name_key(b) = public.turkish_name_key(parca)
      ) then
        bilinmeyen := bilinmeyen || parca;
        if not exists (
          select 1 from unnest(tum_bilinmeyen) as b where public.turkish_name_key(b) = public.turkish_name_key(parca)
        ) then
          tum_bilinmeyen := tum_bilinmeyen || parca;
        end if;
      end if;
    end loop;

    if cardinality(bulunan) + cardinality(bilinmeyen) > 20 then
      hatalar := hatalar || jsonb_build_object('row', sira, 'field', 'subjects', 'message', 'Bir öğretmene en fazla 20 branş verilebilir.');
      continue;
    end if;

    sonuc_satirlar := sonuc_satirlar || jsonb_build_object(
      'row', sira,
      'full_name', ad,
      'subject_ids', to_jsonb(bulunan),
      'unknown_subjects', to_jsonb(bilinmeyen),
      'same_name', exists (
        select 1
        from public.organization_memberships as uye
        join public.profiles as profil on profil.id = uye.user_id
        where uye.organization_id = p_organization_id
          and uye.role = 'teacher'
          and uye.status = 'active'
          and public.turkish_name_key(profil.display_name) = public.turkish_name_key(ad)
      ),
      'duplicate_in_file', public.turkish_name_key(ad) = any(gorulen_adlar)
    );
    gorulen_adlar := gorulen_adlar || public.turkish_name_key(ad);
  end loop;

  return jsonb_build_object(
    'rows', sonuc_satirlar,
    'errors', hatalar,
    'unknown_subjects', to_jsonb(tum_bilinmeyen)
  );
end;
$$;

revoke all on function public.preview_teacher_import(uuid, jsonb) from public, anon;
grant execute on function public.preview_teacher_import(uuid, jsonb) to authenticated;

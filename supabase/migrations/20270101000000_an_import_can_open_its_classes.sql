-- G1a-3: öğrenci aktarmada eksik sınıflar açılabilir, TC kimlik numarası
-- reddedilir (2026-12-06; DECISION_LOG "G1 giriş ve hesap açma — kesin").
--
-- ALLOW-DESTRUCTIVE: göç hiçbir veri silmez. `drop function` imzası değişen
-- import_students'ın eski tanımını kaldırır (yeni parametre eklendi; eski ve
-- yeni aynı adla iki ayrı fonksiyon olarak kalmasın). Gövde bugünkü
-- tanımın aynısı; yalnız aşağıdaki iki ek var.
--
--   1. Sınıf eşleme adımında "Yeni sınıf olarak aç" seçilirse
--      (`p_create_missing_classes`), kurumda olmayan sınıflar kayıtla aynı
--      işlemde, kurumun varsayılan şubesinde açılır; hata olarak sayılmaz.
--      Önizleme hangi sınıfların açılacağını `missing_classes` ile söyler.
--      Seçilmezse bugünkü gibi satır hatasıdır.
--   2. "Öğrenci No" alanında TC kimlik numarası biçiminde (11 hane ve TC'nin
--      kendi doğrulama kuralı) bir değer görülürse satır reddedilir. Dosya
--      tarayıcıda okunur ve yalnız eşlenen beş alan sunucuya gelir; bu,
--      TC sütununun yanlışlıkla "Öğrenci No"ya eşlenmesine karşıdır.

create function public.internal_looks_like_tc(value text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  rakam text := regexp_replace(coalesce(value, ''), '\s', '', 'g');
  d integer[];
begin
  if rakam !~ '^[1-9][0-9]{10}$' then
    return false;
  end if;
  d := array(select substr(rakam, i, 1)::integer from generate_series(1, 11) as i);
  return (((d[1] + d[3] + d[5] + d[7] + d[9]) * 7 - (d[2] + d[4] + d[6] + d[8])) % 10 + 10) % 10 = d[10]
     and (d[1] + d[2] + d[3] + d[4] + d[5] + d[6] + d[7] + d[8] + d[9] + d[10]) % 10 = d[11];
end;
$$;

comment on function public.internal_looks_like_tc(text) is
  'G1a-3: değer bir TC kimlik numarası biçiminde mi (11 hane, ilk hane 0 değil, 10. ve 11. hane doğrulama kuralı). Öğrenci aktarma, TC sütununun yanlışlıkla Öğrenci No''ya eşlenmesini reddetmek için kullanır.';

revoke all on function public.internal_looks_like_tc(text) from public, anon;
grant execute on function public.internal_looks_like_tc(text) to authenticated;

drop function public.import_students(uuid, jsonb, boolean);

CREATE FUNCTION public.import_students(p_organization_id uuid, p_rows jsonb, p_dry_run boolean DEFAULT true, p_create_missing_classes boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  satir record;
  hatalar jsonb := '[]'::jsonb;
  sinif record;
  sinif_sayisi integer;
  mevcut_veli record;
  ogrenci_id uuid;
  veli_id uuid;
  veli_haritasi jsonb := '{}'::jsonb;
  yeni_ogrenci integer := 0;
  yeni_veli integer := 0;
  mevcut_veli_kullanildi integer := 0;
  sinif_kaydi integer := 0;
  -- Satırlar bellekte bir jsonb dizisi olarak tutulur. Geçici tablo
  -- kullanılmadı: aynı işlemde iki kez çağrılınca onu temizlemek `drop` ya da
  -- `truncate` ister ve yıkıcı göç denetimi (haklı olarak) ikisini de engeller.
  veri jsonb;
  sinif_haritasi jsonb := '{}'::jsonb;
  sinif_id uuid;
  sube_id uuid;
  -- G1a-3: kurumda olmayan sınıflar (ad anahtarı → dosyadaki yazım) ve
  -- oluşturulacaksa her satırın hangi yeni sınıfa gideceği.
  eksik_siniflar jsonb := '{}'::jsonb;
  eksik_satir jsonb := '{}'::jsonb;
  yeni_sinif_haritasi jsonb := '{}'::jsonb;
  yeni_sinif record;
  varsayilan_sube uuid;
  acilan_sinif integer := 0;
  sinif_anahtari text;
begin
  if not (
    public.current_user_has_membership(p_organization_id, null, array['admin']::public.app_role[])
    and not public.current_user_must_change_password()
  ) then
    raise exception 'Toplu öğrenci aktarımını yalnız kurum yöneticisi yapabilir'
      using errcode = '42501';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Satırlar bir dizi olmalı' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 500 then
    raise exception 'Dosyada 1 ile 500 arasında öğrenci olmalı'
      using errcode = '22023';
  end if;

  select jsonb_agg(
           jsonb_build_object(
             'no', sira,
             'ad', nullif(btrim(eleman ->> 'full_name'), ''),
             'numara', nullif(btrim(eleman ->> 'student_number'), ''),
             'sinif_adi', nullif(btrim(eleman ->> 'class_name'), ''),
             'veli_adi', nullif(btrim(eleman ->> 'guardian_name'), ''),
             'veli_tel', nullif(btrim(eleman ->> 'guardian_phone'), ''),
             'tel_rakam', public.phone_key(eleman ->> 'guardian_phone')
           )
           order by sira
         )
    into veri
    from jsonb_array_elements(p_rows) with ordinality as e(eleman, sira);

  -- Satır satır doğrulama ------------------------------------------------
  for satir in select * from jsonb_to_recordset(veri) as x(no integer, ad text, numara text, sinif_adi text, veli_adi text, veli_tel text, tel_rakam text) order by x.no loop
    if satir.ad is null then
      hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'full_name',
        'message', 'Ad soyad boş');
    elsif char_length(satir.ad) > 120 then
      hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'full_name',
        'message', 'Ad soyad 120 karakteri geçemez');
    end if;

    if satir.numara is not null then
      -- G1a-3: ORBIT TC kimlik numarası saklamaz. Dosya tarayıcıda okunur ve
      -- yalnız eşlenen beş alan buraya gelir; bu denetim, TC sütununun
      -- yanlışlıkla "Öğrenci No"ya eşlenmesine karşıdır.
      if public.internal_looks_like_tc(satir.numara) then
        hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'student_number',
          'message', 'Bu değer TC kimlik numarası gibi görünüyor; ORBIT TC saklamaz. Öğrenci No için doğru sütunu seçin.');
      elsif char_length(satir.numara) > 32 then
        hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'student_number',
          'message', 'Öğrenci numarası 32 karakteri geçemez');
      elsif exists (
        select 1 from jsonb_to_recordset(veri) as diger(no integer, ad text, numara text, sinif_adi text, veli_adi text, veli_tel text, tel_rakam text)
         where diger.numara = satir.numara and diger.no < satir.no
      ) then
        hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'student_number',
          'message', 'Bu öğrenci numarası dosyada daha önce geçiyor');
      elsif exists (
        select 1 from public.students as o
         where o.organization_id = p_organization_id and o.student_number = satir.numara
      ) then
        hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'student_number',
          'message', 'Bu öğrenci numarası kurumda zaten kayıtlı');
      end if;
    end if;

    if satir.sinif_adi is not null then
      select count(*) into sinif_sayisi
        from public.classes as s
       where s.organization_id = p_organization_id
         and s.archived_at is null
         and public.turkish_name_key(s.name) = public.turkish_name_key(satir.sinif_adi);
      if sinif_sayisi = 0 then
        sinif_anahtari := public.turkish_name_key(satir.sinif_adi);
        if char_length(satir.sinif_adi) > 120 then
          hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'class_name',
            'message', 'Sınıf adı 120 karakteri geçemez');
        else
          -- İlk görülen yazım korunur ("12-C" ve "12-c" tek sınıf).
          if not eksik_siniflar ? sinif_anahtari then
            eksik_siniflar := eksik_siniflar || jsonb_build_object(sinif_anahtari, satir.sinif_adi);
          end if;
          if p_create_missing_classes then
            eksik_satir := eksik_satir || jsonb_build_object(satir.no::text, sinif_anahtari);
          else
            hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'class_name',
              'message', format('"%s" adında bir sınıf yok', satir.sinif_adi));
          end if;
        end if;
      elsif sinif_sayisi > 1 then
        hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'class_name',
          'message', format('"%s" adında birden çok sınıf var', satir.sinif_adi));
      else
        select s.id, s.branch_id into sinif
          from public.classes as s
         where s.organization_id = p_organization_id
           and s.archived_at is null
           and public.turkish_name_key(s.name) = public.turkish_name_key(satir.sinif_adi);
        sinif_haritasi := sinif_haritasi || jsonb_build_object(
          satir.no::text, jsonb_build_object('id', sinif.id, 'sube', sinif.branch_id));
      end if;
    end if;

    if satir.veli_tel is not null and satir.veli_adi is null then
      hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'guardian_name',
        'message', 'Veli telefonu var ama veli adı boş');
    end if;
    if satir.veli_adi is not null and char_length(satir.veli_adi) > 120 then
      hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'guardian_name',
        'message', 'Veli adı 120 karakteri geçemez');
    end if;
    if satir.veli_tel is not null then
      if char_length(satir.veli_tel) > 30 or coalesce(char_length(satir.tel_rakam), 0) < 7 then
        hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'guardian_phone',
          'message', 'Veli telefonu geçersiz (en az 7 rakam, en çok 30 karakter)');
      elsif satir.veli_adi is not null then
        if exists (
          select 1 from jsonb_to_recordset(veri) as diger(no integer, ad text, numara text, sinif_adi text, veli_adi text, veli_tel text, tel_rakam text)
           where diger.tel_rakam = satir.tel_rakam
             and diger.no < satir.no
             and public.turkish_name_key(diger.veli_adi) <> public.turkish_name_key(satir.veli_adi)
        ) then
          hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'guardian_phone',
            'message', 'Bu telefon dosyada başka bir veli adıyla geçiyor');
        end if;
        select v.id, v.full_name into mevcut_veli
          from public.guardians as v
         where v.organization_id = p_organization_id
           and v.archived_at is null
           and public.phone_key(v.phone) = satir.tel_rakam
         order by v.created_at
         limit 1;
        if found and public.turkish_name_key(mevcut_veli.full_name) <> public.turkish_name_key(satir.veli_adi) then
          hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'guardian_phone',
            'message', format('Bu telefon kurumda "%s" adlı veliye kayıtlı', mevcut_veli.full_name));
        end if;
      end if;
    end if;
  end loop;

  if jsonb_array_length(hatalar) > 0 or p_dry_run then
    return jsonb_build_object(
      'saved', false,
      'row_count', jsonb_array_length(veri),
      'errors', hatalar,
      'missing_classes', (select coalesce(jsonb_agg(deger order by deger), '[]'::jsonb)
                            from jsonb_each_text(eksik_siniflar) as e(anahtar, deger))
    );
  end if;

  -- Yazma: hata yok, tek işlem -----------------------------------------------

  -- G1a-3: istenen yeni sınıflar önce açılır (kurumun varsayılan şubesinde).
  if p_create_missing_classes and eksik_siniflar <> '{}'::jsonb then
    select sube.id into varsayilan_sube
      from public.branches as sube
     where sube.organization_id = p_organization_id
       and sube.archived_at is null
     order by sube.is_default desc, sube.created_at
     limit 1;
    for yeni_sinif in select anahtar, deger from jsonb_each_text(eksik_siniflar) as e(anahtar, deger) loop
      insert into public.classes (organization_id, branch_id, name)
      values (p_organization_id, varsayilan_sube, yeni_sinif.deger)
      returning id into sinif_id;
      yeni_sinif_haritasi := yeni_sinif_haritasi || jsonb_build_object(yeni_sinif.anahtar, sinif_id);
      acilan_sinif := acilan_sinif + 1;
    end loop;
  end if;
  for satir in select * from jsonb_to_recordset(veri) as x(no integer, ad text, numara text, sinif_adi text, veli_adi text, veli_tel text, tel_rakam text) order by x.no loop
    sinif_id := (sinif_haritasi -> satir.no::text ->> 'id')::uuid;
    sube_id := (sinif_haritasi -> satir.no::text ->> 'sube')::uuid;
    if sinif_id is null and eksik_satir ? satir.no::text then
      sinif_id := (yeni_sinif_haritasi ->> (eksik_satir ->> satir.no::text))::uuid;
      sube_id := varsayilan_sube;
    end if;

    insert into public.students (organization_id, branch_id, full_name, student_number)
    values (p_organization_id, sube_id, satir.ad, satir.numara)
    returning id into ogrenci_id;
    yeni_ogrenci := yeni_ogrenci + 1;

    if sinif_id is not null then
      insert into public.class_enrollments (organization_id, class_id, student_id)
      values (p_organization_id, sinif_id, ogrenci_id);
      sinif_kaydi := sinif_kaydi + 1;
    end if;

    if satir.veli_adi is not null then
      veli_id := null;
      if satir.tel_rakam is not null then
        veli_id := (veli_haritasi ->> satir.tel_rakam)::uuid;
        if veli_id is null then
          select v.id into veli_id
            from public.guardians as v
           where v.organization_id = p_organization_id
             and v.archived_at is null
             and public.phone_key(v.phone) = satir.tel_rakam
           order by v.created_at
           limit 1;
          if veli_id is not null then
            mevcut_veli_kullanildi := mevcut_veli_kullanildi + 1;
          end if;
        end if;
      end if;

      if veli_id is null then
        insert into public.guardians (organization_id, full_name, phone)
        values (p_organization_id, satir.veli_adi, satir.veli_tel)
        returning id into veli_id;
        yeni_veli := yeni_veli + 1;
      end if;

      if satir.tel_rakam is not null then
        veli_haritasi := veli_haritasi || jsonb_build_object(satir.tel_rakam, veli_id);
      end if;

      insert into public.student_guardians (organization_id, student_id, guardian_id)
      values (p_organization_id, ogrenci_id, veli_id);
    end if;
  end loop;

  return jsonb_build_object(
    'saved', true,
    'row_count', yeni_ogrenci,
    'errors', '[]'::jsonb,
    'students', yeni_ogrenci,
    'enrollments', sinif_kaydi,
    'guardians_created', yeni_veli,
    'guardians_reused', mevcut_veli_kullanildi,
    'classes_created', acilan_sinif
  );
end;
$function$;

comment on function public.import_students(uuid, jsonb, boolean, boolean) is
  'Ayarlar → Veri içe aktarma: en çok 500 satırlık öğrenci listesini doğrular (p_dry_run = true, ön izleme) ya da hatasızsa tek işlemde yazar (öğrenci, sınıf kaydı, veli, bağ). Ya hepsi ya hiçbiri. Hesap/şifre açmaz. Veli telefonu `phone_key` ile tanınır. G1a-3: p_create_missing_classes ile kurumda olmayan sınıflar aynı işlemde varsayılan şubede açılır (önizleme `missing_classes`); TC kimlik numarası biçimindeki Öğrenci No reddedilir. `security invoker`: yazma çağıranın yetkisiyle.';

revoke all on function public.import_students(uuid, jsonb, boolean, boolean) from public, anon;
grant execute on function public.import_students(uuid, jsonb, boolean, boolean) to authenticated;

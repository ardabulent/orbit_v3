-- Excel öğrenci aktarma büyük kurumda zaman aşımına düşmez (T3b-7, göç 20270217000000).
--
-- Eski gövde (20270101000000) pg_temp'te referans olarak kurulur. İki özdeş
-- kurum kurulur; aynı dosyalar birinde eski, ötekinde yeni gövdeyle, aynı
-- sırayla işlenir. Dönen sonuçlar ve sonunda kurumda yazılı olan her şey
-- (öğrenci, şube, sınıf kaydı, veli, bağ, açılan sınıf) karşılaştırılır.
--
-- Kurum: 12-A, 12-B, 11-C; arşivli 10-X. (Aynı adlı iki etkin sınıf
-- tekil dizinle engelli; "birden çok sınıf" hatası bu yüzden sınanmaz.)
-- Veliler: Ayşe Kaya iki kez aynı telefonla (en eskisi seçilmeli), Mehmet
-- Demir, arşivli Eski Veli. Kayıtlı öğrenci numarası V100.
--
-- Dosyalar:
--   A  geçerli: kurumdaki veliyi farklı biçimdeki telefonla tanıma, dosyada
--      yeni açılan velinin tekrar kullanılması, arşivli velinin telefonu,
--      velisiz ve telefonsuz veli, sınıfsız öğrenci (ön izleme + kayıt).
--   B  hatalı: boş ad, dosyada ve kurumda tekrar eden numara, TC, olmayan /
--      arşivli sınıf, adsız telefon, geçersiz telefon, dosyada ve
--      kurumda başka adla telefon (ön izleme + kayıt denemesi).
--   C  eksik sınıfları açarak (ön izleme + kayıt).
--
--   1  Altı çağrının sonucu eski ve yeni gövdede aynı.
--   2  Kurumda yazılı olan her şey aynı.
--   3  A'nın sayaçları beklenen (9 öğrenci, 6 kayıt, 4 yeni, 2 kullanılan veli).
--   4  Kurumdaki veli en eskisi seçilerek bağlandı; iki telefonsuz velinin
--      çocukları ayrı velilere bağlı.
--   5  Security invoker; authenticated çağırır, anon çağıramaz.

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

create function pg_temp.eski_aktar(p_organization_id uuid, p_rows jsonb, p_dry_run boolean DEFAULT true, p_create_missing_classes boolean DEFAULT false)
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


insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select ('ed100000-0000-0000-0000-0000000ed10' || n)::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'ice-aktarma-' || n || '@example.test', '', now(), now()
from generate_series(1, 2) as n;
update public.profiles set must_change_password = false, password_expires_at = null
where id::text like 'ed100000-%';

create function pg_temp.kur(n int) returns void language plpgsql as $$
declare
  org uuid := ('ed200000-0000-0000-0000-0000000ed20' || n)::uuid;
  sube uuid := ('ed300000-0000-0000-0000-0000000ed30' || n)::uuid;
begin
  insert into public.organizations (id, name, slug, code)
  values (org, 'İçe Aktarma ' || n, 'ice-aktarma-' || n, 7980 + n);
  insert into public.branches (id, organization_id, name, is_default)
  values (sube, org, 'Merkez', true);
  insert into public.organization_memberships (organization_id, branch_id, user_id, role, status)
  values (org, null, ('ed100000-0000-0000-0000-0000000ed10' || n)::uuid, 'admin', 'active');
  insert into public.classes (organization_id, branch_id, name, archived_at)
  values (org, sube, '12-A', null), (org, sube, '12-B', null),
         (org, sube, '11-C', null),
         (org, sube, '10-X', now());
  insert into public.guardians (organization_id, full_name, phone, created_at, archived_at)
  values (org, 'Ayşe Kaya', '0532 111 22 33', now() - interval '2 days', null),
         (org, 'Ayşe Kaya', '+90 532 111 2233', now() - interval '1 day', null),
         (org, 'Mehmet Demir', '05551112233', now() - interval '3 days', null),
         (org, 'Eski Veli', '05559998877', now() - interval '4 days', now());
  insert into public.students (organization_id, branch_id, full_name, student_number)
  values (org, sube, 'Var Olan', 'V100');
end $$;
select pg_temp.kur(1);
select pg_temp.kur(2);

create function pg_temp.durum(org uuid) returns jsonb language sql as $$
  select jsonb_build_object(
    'ogrenciler', (
      select jsonb_agg(jsonb_build_object(
               'ad', o.full_name,
               'no', o.student_number,
               'sube', (select b.name from public.branches b where b.id = o.branch_id),
               'siniflar', (select jsonb_agg(c.name order by c.name)
                              from public.class_enrollments k
                              join public.classes c on c.id = k.class_id
                             where k.student_id = o.id),
               'veliler', (select jsonb_agg(jsonb_build_object(
                                  'ad', g.full_name, 'tel', g.phone,
                                  'gun', extract(day from now() - g.created_at)::int)
                                order by g.full_name, g.created_at)
                             from public.student_guardians sg
                             join public.guardians g on g.id = sg.guardian_id
                            where sg.student_id = o.id))
             order by o.full_name)
        from public.students o where o.organization_id = org),
    'veliler', (
      select jsonb_agg(jsonb_build_object('ad', g.full_name, 'tel', g.phone,
               'gun', extract(day from now() - g.created_at)::int,
               'arsiv', g.archived_at is not null,
               'cocuk', (select count(*) from public.student_guardians sg where sg.guardian_id = g.id))
             order by g.full_name, g.created_at, g.phone,
                      (select count(*) from public.student_guardians sg where sg.guardian_id = g.id))
        from public.guardians g where g.organization_id = org),
    'siniflar', (
      select jsonb_agg(jsonb_build_object('ad', c.name,
               'sube', (select b.name from public.branches b where b.id = c.branch_id),
               'arsiv', c.archived_at is not null) order by c.name, c.archived_at)
        from public.classes c where c.organization_id = org));
$$;

create function pg_temp.olarak(kisi uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', kisi::text, true),
         set_config('request.jwt.claims', json_build_object('sub', kisi, 'role', 'authenticated')::text, true);
$$;

create temp table dosya (ad text primary key, satirlar jsonb, sinif_ac boolean);
insert into dosya values
('A', '[
  {"full_name": "Ali Can", "student_number": "N1", "class_name": "12-A", "guardian_name": "Ayşe Kaya", "guardian_phone": "+905321112233"},
  {"full_name": "Berk Can", "student_number": "N2", "class_name": "12-b", "guardian_name": "ayşe kaya", "guardian_phone": "0532 111 22 33"},
  {"full_name": "Cem Er", "student_number": "N3", "guardian_name": "Yeni Veli", "guardian_phone": "0533 000 00 01"},
  {"full_name": "Deniz Er", "student_number": "N4", "class_name": "12-A", "guardian_name": "Yeni Veli", "guardian_phone": "05330000001"},
  {"full_name": "Ece Su", "class_name": "12-A", "guardian_name": "Eski Veli", "guardian_phone": "05559998877"},
  {"full_name": "Fatih Ak", "student_number": "N6", "class_name": "12-B"},
  {"full_name": "Gül Ak", "student_number": "N7", "guardian_name": "Telefonsuz Veli"},
  {"full_name": "Hale Ak", "student_number": "N8", "guardian_name": "Telefonsuz Veli"},
  {"full_name": "İpek Öz", "student_number": "N9", "class_name": "12-A", "guardian_name": "Mehmet Demir", "guardian_phone": "+90 555 111 22 33"}
]', false),
('B', '[
  {"full_name": "  "},
  {"full_name": "X1", "student_number": "T1"},
  {"full_name": "X2", "student_number": "T1"},
  {"full_name": "X3", "student_number": "V100"},
  {"full_name": "X4", "student_number": "10000000146"},
  {"full_name": "X5", "class_name": "Yok"},
  {"full_name": "X6", "class_name": "11-C"},
  {"full_name": "X7", "guardian_phone": "0532 111 22 33"},
  {"full_name": "X8", "guardian_name": "Ad", "guardian_phone": "12"},
  {"full_name": "X9", "guardian_name": "Ali", "guardian_phone": "0544 444 44 44"},
  {"full_name": "X10", "guardian_name": "Veli", "guardian_phone": "05444444444"},
  {"full_name": "X11", "guardian_name": "Başka", "guardian_phone": "05551112233"},
  {"full_name": "X12", "class_name": "10-X"},
  {"full_name": "X13", "student_number": "N1"}
]', false),
('C', '[
  {"full_name": "Yeni Bir", "student_number": "C1", "class_name": "Yeni-1", "guardian_name": "Ayşe Kaya", "guardian_phone": "05321112233"},
  {"full_name": "Yeni İki", "student_number": "C2", "class_name": "yeni-1"},
  {"full_name": "Yeni Üç", "student_number": "C3", "class_name": "Yeni-2", "guardian_name": "Yeni Veli", "guardian_phone": "0533 000 0001"},
  {"full_name": "Yeni Dört", "student_number": "C4", "class_name": "12-A"}
]', true);

create temp table sonuc (kurum int, sira int, dosya text, kuru boolean, cikti jsonb);
grant all on sonuc, dosya to authenticated;

do $$
declare
  n int;
  d record;
  kuru boolean;
  sira int;
  org uuid;
begin
  for n in 1..2 loop
    org := ('ed200000-0000-0000-0000-0000000ed20' || n)::uuid;
    perform pg_temp.olarak(('ed100000-0000-0000-0000-0000000ed10' || n)::uuid);
    sira := 0;
    for d in select * from dosya order by ad loop
      foreach kuru in array array[true, false] loop
        sira := sira + 1;
        insert into sonuc values (n, sira, d.ad, kuru,
          case when n = 1
            then pg_temp.eski_aktar(org, d.satirlar, kuru, d.sinif_ac)
            else public.import_students(org, d.satirlar, kuru, d.sinif_ac)
          end);
      end loop;
    end loop;
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
reset role;

select is(
  (select string_agg(e.dosya || case when e.kuru then '-kuru' else '-kayit' end, ' ' order by e.sira)
     from sonuc e join sonuc y on y.kurum = 2 and y.sira = e.sira
    where e.kurum = 1 and e.cikti is distinct from y.cikti),
  null,
  '1: altı çağrının sonucu eski ve yeni gövdede aynı');

select is(
  pg_temp.durum('ed200000-0000-0000-0000-0000000ed202'),
  pg_temp.durum('ed200000-0000-0000-0000-0000000ed201'),
  '2: kurumda yazılı olan her şey (öğrenci, şube, sınıf kaydı, veli, bağ, sınıf) aynı');

select is(
  (select cikti - 'errors' from sonuc where kurum = 2 and dosya = 'A' and not kuru),
  '{"saved": true, "row_count": 9, "students": 9, "enrollments": 6, "guardians_created": 4, "guardians_reused": 2, "classes_created": 0}'::jsonb,
  '3: A kaydı: 9 öğrenci, 6 sınıf kaydı, 4 yeni veli, 2 kurumdaki veli');

select is(
  (select string_agg(o.full_name || '=' || g.full_name || '/' || extract(day from now() - g.created_at)::int, ',' order by o.full_name, g.created_at)
     from public.students o
     join public.student_guardians sg on sg.student_id = o.id
     join public.guardians g on g.id = sg.guardian_id
    where o.organization_id = 'ed200000-0000-0000-0000-0000000ed202'
      and o.full_name in ('Ali Can', 'Berk Can', 'Gül Ak', 'Hale Ak', 'Yeni Bir'))
  || ' telefonsuz=' || (select count(distinct sg.guardian_id)
                          from public.students o
                          join public.student_guardians sg on sg.student_id = o.id
                         where o.organization_id = 'ed200000-0000-0000-0000-0000000ed202'
                           and o.full_name in ('Gül Ak', 'Hale Ak')),
  'Ali Can=Ayşe Kaya/2,Berk Can=Ayşe Kaya/2,Gül Ak=Telefonsuz Veli/0,Hale Ak=Telefonsuz Veli/0,Yeni Bir=Ayşe Kaya/2 telefonsuz=2',
  '4: kurumdaki veli en eskisi seçilerek bağlandı; iki telefonsuz veli ayrı kayıt');

select ok(
  not (select prosecdef from pg_proc where oid = 'public.import_students(uuid, jsonb, boolean, boolean)'::regprocedure)
  and has_function_privilege('authenticated', 'public.import_students(uuid, jsonb, boolean, boolean)', 'execute')
  and not has_function_privilege('anon', 'public.import_students(uuid, jsonb, boolean, boolean)', 'execute'),
  '5: security invoker; authenticated çağırır, anon çağıramaz');

select * from finish();
rollback;

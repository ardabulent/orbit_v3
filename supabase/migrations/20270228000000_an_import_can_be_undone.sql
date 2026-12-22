-- ALLOW-DESTRUCTIVE: göç uygulanırken hiçbir satır silinmez. `delete from`
-- satırları undo_last_student_import gövdesindedir ve yalnız kurum yöneticisi
-- "Geri al"a bastığında, yalnız son aktarımın kendi satırlarını, engel yoksa
-- siler (kurum sahibi kararı 2026-12-21, DECISION_LOG "Son toplu aktarım geri
-- alınabilir").
-- "Son aktarımı geri al" (2026-12-21, kurum sahibi kararı).
--
-- T4 tatbikatının C senaryosu: 300 satırlık yanlış bir Excel 1 saniyede
-- aktarılıyor, ön izleme itiraz etmiyor, uygulamada geri almak ≈ 600 tek tek
-- arşivleme demek (`ops/tatbikat/README.md` "Sonuçlar"). Kararlar:
--
--   * Geri alma TAMAMEN SİLER (arşiv değil). Aktarımdan sonra o öğrencilere
--     herhangi bir şey girildiyse hiçbir şey silinmez; yöneticiye döküm döner.
--   * Yalnız kurumun EN SON aktarımı, 7 gün içinde, bir kez.
--   * Kurumda önceden olan veli ve sınıflara dokunulmaz.
--
-- Nasıl tanınır: `import_students` tek işlemde yazar; öğrenci, veli, sınıf,
-- sınıf kaydı ve veli bağı satırlarının hepsi işlemin `now()`'unu `created_at`
-- olarak taşır. Bu damga aktarım satırında saklanır; şemaya sütun eklenmez.
--
--   1. `student_import_batches`: kayıtlı her aktarım için bir satır. Yazma
--      yalnız security definer işlevlerden; yönetici okur.
--   2. `internal_record_student_import`: `import_students`'ın kayıt yolu
--      sonunda çağırır. Damga `now()`; o işlemde öğrenci yazılmamışsa hata —
--      ayrı bir istekte doğrudan çağrılıp sahte damga yazılamaz.
--   3. `internal_rows_pointing_at`: bir tablonun satırlarına yabancı anahtarla
--      başvuran satırları `pg_constraint`'ten dinamik sayar. İleride eklenecek
--      tablolar da kendiliğinden engel sayılır.
--   4. `undo_last_student_import`: yetki, aday, engel, silme, işaret, iz.
--   5. `get_last_student_import`: ekrandaki "Son aktarım" kartı.

create table public.student_import_batches (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  created_by uuid,
  created_at timestamptz not null,
  students integer not null check (students > 0),
  guardians_created integer not null default 0 check (guardians_created >= 0),
  classes_created integer not null default 0 check (classes_created >= 0),
  undone_at timestamptz,
  undone_by uuid
);

create index student_import_batches_organization_idx
  on public.student_import_batches (organization_id, created_at desc, id desc);

comment on table public.student_import_batches is
  'Kayıtlı her toplu öğrenci aktarımı (2026-12-21). created_at = aktarım işleminin now()''u; aktarımın yazdığı satırlar aynı damgayı taşır ve "son aktarımı geri al" onları bununla bulur. Yazma yalnız internal_record_student_import ve undo_last_student_import ile.';

alter table public.student_import_batches enable row level security;

revoke all on table public.student_import_batches from public, anon, authenticated;
grant select on table public.student_import_batches to authenticated;

-- Yetki sorgu başına bir kez (küme kalıbı, reads_authorized_once kuralı).
create policy student_import_batches_select_admin on public.student_import_batches
  for select to authenticated
  using (
    organization_id = any ((select public.current_user_admin_org_ids())::uuid[])
    and not (select public.current_user_must_change_password())
  );

create function public.internal_record_student_import(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ogrenci integer;
  veli integer;
  sinif integer;
begin
  if not public.current_user_has_membership(p_organization_id, null, array['admin']::public.app_role[]) then
    raise exception 'Aktarım kaydını yalnız kurum yöneticisi yazabilir' using errcode = '42501';
  end if;

  select count(*) into ogrenci
    from public.students as o
   where o.organization_id = p_organization_id and o.created_at = now();
  if ogrenci = 0 then
    raise exception 'Bu işlemde aktarılmış öğrenci yok' using errcode = '22023';
  end if;

  select count(*) into veli
    from public.guardians as v
   where v.organization_id = p_organization_id and v.created_at = now();
  select count(*) into sinif
    from public.classes as s
   where s.organization_id = p_organization_id and s.created_at = now();

  insert into public.student_import_batches
    (organization_id, created_by, created_at, students, guardians_created, classes_created)
  values (p_organization_id, auth.uid(), now(), ogrenci, veli, sinif);
end;
$$;

comment on function public.internal_record_student_import(uuid) is
  'import_students kayıt yolunun son adımı: bu işlemde (created_at = now()) yazılan öğrenci, veli ve sınıfları sayıp student_import_batches''e bir satır yazar. Öğrenci yoksa hata verir; ayrı bir istekte doğrudan çağrılınca sahte kayıt yazamaz.';

revoke all on function public.internal_record_student_import(uuid) from public, anon;
-- `import_students` security invoker: çağıranın yetkisiyle bunu çağırır.
grant execute on function public.internal_record_student_import(uuid) to authenticated;

-- `import_students`: gövde 20270217000000_an_import_reads_guardians_once.sql ile
-- aynı; yalnız kayıt yolunun sonunda aktarım satırı yazılır.

create or replace function public.import_students(p_organization_id uuid, p_rows jsonb, p_dry_run boolean DEFAULT true, p_create_missing_classes boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  satir record;
  hatalar jsonb := '[]'::jsonb;
  sinif_sayisi integer;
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
  -- G1a-3: kurumda olmayan sınıflar (ad anahtarı → dosyadaki yazım) ve
  -- oluşturulacaksa her satırın hangi yeni sınıfa gideceği.
  eksik_siniflar jsonb := '{}'::jsonb;
  eksik_satir jsonb := '{}'::jsonb;
  yeni_sinif_haritasi jsonb := '{}'::jsonb;
  yeni_sinif record;
  varsayilan_sube uuid;
  acilan_sinif integer := 0;
  sinif_anahtari text;
  -- T3b-7: kurumun velileri (telefon anahtarı → en eski etkin veli) ve
  -- dosya içi tekrarlar döngüden önce bir kez hesaplanır.
  mevcut_veliler jsonb := '{}'::jsonb;
  tekrar_numara integer[] := '{}'::integer[];
  tekrar_telefon integer[] := '{}'::integer[];
  telefonsuz_veliler jsonb := '{}'::jsonb;
  kurum_siniflari jsonb := '{}'::jsonb;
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

  -- T3b-7: eskiden her satır kurumun bütün velilerini `phone_key` ile
  -- tarıyordu (1.500 velide 500 satır → 750.000 çağrı, ~23 sn). Dosyadaki
  -- telefonların kurumdaki karşılıkları bir kez, çağıranın yetkisiyle
  -- okunur; seçim aynı: anahtarı tutan en eski etkin veli.
  select coalesce(jsonb_object_agg(ilk.anahtar,
           jsonb_build_object('id', ilk.id, 'ad', ilk.full_name)), '{}'::jsonb)
    into mevcut_veliler
    from (
      select distinct on (aday.anahtar) aday.anahtar, aday.id, aday.full_name
        from (
          select public.phone_key(v.phone) as anahtar, v.id, v.full_name, v.created_at
            from public.guardians as v
           where v.organization_id = p_organization_id
             and v.archived_at is null
        ) as aday
       where aday.anahtar in (
         select x.tel_rakam
           from jsonb_to_recordset(veri) as x(tel_rakam text)
          where x.tel_rakam is not null
       )
       order by aday.anahtar, aday.created_at, aday.id
    ) as ilk;

  -- Kurumun etkin sınıfları ad anahtarına göre bir kez (eskiden her satır
  -- iki sorguyla bütün sınıfları tarıyordu). Çağıranın yetkisiyle okunur.
  select coalesce(jsonb_object_agg(k.anahtar,
           jsonb_build_object('sayi', k.sayi, 'id', k.id, 'sube', k.sube)), '{}'::jsonb)
    into kurum_siniflari
    from (
      select public.turkish_name_key(s.name) as anahtar,
             count(*) as sayi,
             (array_agg(s.id))[1] as id,
             (array_agg(s.branch_id))[1] as sube
        from public.classes as s
       where s.organization_id = p_organization_id
         and s.archived_at is null
       group by 1
    ) as k;

  -- Dosyada daha önce geçen öğrenci numarası.
  select coalesce(array_agg(x.no), '{}'::integer[])
    into tekrar_numara
    from (
      select d.no, min(d.no) over (partition by d.numara) as ilk
        from jsonb_to_recordset(veri) as d(no integer, numara text)
       where d.numara is not null
    ) as x
   where x.no > x.ilk;

  -- Dosyada daha önce başka bir veli adıyla geçen telefon.
  select coalesce(array_agg(distinct bu.no), '{}'::integer[])
    into tekrar_telefon
    from jsonb_to_recordset(veri) as bu(no integer, veli_adi text, tel_rakam text)
    join jsonb_to_recordset(veri) as diger(no integer, veli_adi text, tel_rakam text)
      on diger.tel_rakam = bu.tel_rakam
     and diger.no < bu.no
     and public.turkish_name_key(diger.veli_adi) <> public.turkish_name_key(bu.veli_adi);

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
      elsif satir.no = any (tekrar_numara) then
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
      sinif_sayisi := coalesce(
        (kurum_siniflari -> public.turkish_name_key(satir.sinif_adi) ->> 'sayi')::integer, 0);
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
        sinif_haritasi := sinif_haritasi || jsonb_build_object(
          satir.no::text, jsonb_build_object(
            'id', kurum_siniflari -> public.turkish_name_key(satir.sinif_adi) -> 'id',
            'sube', kurum_siniflari -> public.turkish_name_key(satir.sinif_adi) -> 'sube'));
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
        if satir.no = any (tekrar_telefon) then
          hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'guardian_phone',
            'message', 'Bu telefon dosyada başka bir veli adıyla geçiyor');
        end if;
        if mevcut_veliler ? satir.tel_rakam
           and public.turkish_name_key(mevcut_veliler -> satir.tel_rakam ->> 'ad')
               <> public.turkish_name_key(satir.veli_adi) then
          hatalar := hatalar || jsonb_build_object('row', satir.no, 'field', 'guardian_phone',
            'message', format('Bu telefon kurumda "%s" adlı veliye kayıtlı',
                              mevcut_veliler -> satir.tel_rakam ->> 'ad'));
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
  -- T3b-7: yazma toplu ifadelerle. Eskiden satır başına dört ifade vardı
  -- (500 satırda ~1.750); her ifade yetki kuralını ve canlı yayın
  -- tetikleyicisini yeniden koşturuyordu. Kararlar eskisiyle aynı:
  --   * sınıf: eşlenen sınıf ve şubesi; yoksa bu aktarmada açılan sınıf ve
  --     varsayılan şube; ikisi de yoksa sınıfsız, şubesiz.
  --   * veli: adı yoksa veli yok. Telefonu yoksa satıra yeni veli. Telefon
  --     kurumda kayıtlıysa o veli (sayaç veli başına bir kez artar).
  --     Değilse anahtarın dosyadaki İLK satırı yeni veliyi açar (o satırın
  --     adı ve telefonu), sonrakiler onu kullanır.

  -- Telefonlu yeni veliler tek ifadeyle; dönen kayıt telefon anahtarıyla
  -- eşlenir (kayıtlı telefon tetikleyicide tek biçime çevrilir, anahtarı
  -- değişmez — kurumdaki veliler de bu yolla tanınıyor). Eşleşme eksikse
  -- yanlış bağlamak yerine durulur.
  with eklenen as (
    insert into public.guardians (organization_id, full_name, phone)
    select p_organization_id, ilk.veli_adi, ilk.veli_tel
      from (
        select distinct on (x.tel_rakam) x.no, x.veli_adi, x.veli_tel
          from jsonb_to_recordset(veri) as x(no integer, veli_adi text, veli_tel text, tel_rakam text)
         where x.veli_adi is not null
           and x.tel_rakam is not null
           and not mevcut_veliler ? x.tel_rakam
         order by x.tel_rakam, x.no
      ) as ilk
     order by ilk.no
    returning id, phone
  )
  select coalesce(jsonb_object_agg(public.phone_key(e.phone), e.id), '{}'::jsonb), count(*)
    into veli_haritasi, yeni_veli
    from eklenen as e;
  if exists (
    select 1
      from jsonb_to_recordset(veri) as x(veli_adi text, tel_rakam text)
     where x.veli_adi is not null
       and x.tel_rakam is not null
       and not mevcut_veliler ? x.tel_rakam
       and not veli_haritasi ? x.tel_rakam
  ) or (select count(*) from jsonb_object_keys(veli_haritasi)) <> yeni_veli then
    raise exception 'İçe aktarma: yeni velilerin telefonları eşlenemedi; hiçbir şey kaydedilmedi'
      using errcode = 'XX000';
  end if;

  -- Telefonsuz veli: her satır kendi velisini açar (tek tek; dönen kimlik
  -- satıra yazılır).
  for satir in select * from jsonb_to_recordset(veri) as x(no integer, ad text, numara text, sinif_adi text, veli_adi text, veli_tel text, tel_rakam text) where x.veli_adi is not null and x.tel_rakam is null order by x.no loop
    insert into public.guardians (organization_id, full_name, phone)
    values (p_organization_id, satir.veli_adi, satir.veli_tel)
    returning id into veli_id;
    telefonsuz_veliler := telefonsuz_veliler || jsonb_build_object(satir.no::text, veli_id);
    yeni_veli := yeni_veli + 1;
  end loop;

  select jsonb_agg(jsonb_build_object(
           'no', x.no,
           'ad', x.ad,
           'numara', x.numara,
           'ogrenci', gen_random_uuid(),
           'sinif', coalesce(
             sinif_haritasi -> x.no::text ->> 'id',
             case when eksik_satir ? x.no::text
               then yeni_sinif_haritasi ->> (eksik_satir ->> x.no::text) end),
           'sube', case
             when sinif_haritasi ? x.no::text then sinif_haritasi -> x.no::text ->> 'sube'
             when eksik_satir ? x.no::text then varsayilan_sube::text
           end,
           'veli', case
             when x.veli_adi is null then null
             when x.tel_rakam is null then telefonsuz_veliler ->> x.no::text
             when mevcut_veliler ? x.tel_rakam then mevcut_veliler -> x.tel_rakam ->> 'id'
             else veli_haritasi ->> x.tel_rakam
           end
         ) order by x.no)
    into veri
    from jsonb_to_recordset(veri) as x(no integer, ad text, numara text, sinif_adi text, veli_adi text, veli_tel text, tel_rakam text);

  insert into public.students (id, organization_id, branch_id, full_name, student_number)
  select (y.ogrenci)::uuid, p_organization_id, (y.sube)::uuid, y.ad, y.numara
    from jsonb_to_recordset(veri) as y(no integer, ogrenci text, sube text, ad text, numara text)
   order by y.no;
  get diagnostics yeni_ogrenci = row_count;

  insert into public.class_enrollments (organization_id, class_id, student_id)
  select p_organization_id, (y.sinif)::uuid, (y.ogrenci)::uuid
    from jsonb_to_recordset(veri) as y(no integer, ogrenci text, sinif text)
   where y.sinif is not null
   order by y.no;
  get diagnostics sinif_kaydi = row_count;

  insert into public.student_guardians (organization_id, student_id, guardian_id)
  select p_organization_id, (y.ogrenci)::uuid, (y.veli)::uuid
    from jsonb_to_recordset(veri) as y(no integer, ogrenci text, veli text)
   where y.veli is not null
   order by y.no;

  select count(distinct y.veli)
    into mevcut_veli_kullanildi
    from jsonb_to_recordset(veri) as y(veli text)
   where y.veli in (select m.deger ->> 'id' from jsonb_each(mevcut_veliler) as m(anahtar, deger));

  -- 2026-12-21: "son aktarımı geri al" için aktarımın damgası.
  perform public.internal_record_student_import(p_organization_id);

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
  'Ayarlar → Veri içe aktarma: en çok 500 satırlık öğrenci listesini doğrular (p_dry_run = true, ön izleme) ya da hatasızsa tek işlemde yazar (öğrenci, sınıf kaydı, veli, bağ). Ya hepsi ya hiçbiri. Hesap/şifre açmaz. Veli telefonu `phone_key` ile tanınır. G1a-3: p_create_missing_classes ile kurumda olmayan sınıflar aynı işlemde varsayılan şubede açılır (önizleme `missing_classes`); TC kimlik numarası biçimindeki Öğrenci No reddedilir. T3b-7: kurumun velileri ve dosya içi tekrarlar bir kez hesaplanır. 2026-12-21: kayıt sonunda student_import_batches''e bir satır yazılır ("son aktarımı geri al"). `security invoker`: yazma çağıranın yetkisiyle.';

revoke all on function public.import_students(uuid, jsonb, boolean, boolean) from public, anon;
grant execute on function public.import_students(uuid, jsonb, boolean, boolean) to authenticated;

create function public.internal_rows_pointing_at(
  p_table regclass,
  p_ids uuid[],
  p_skip_stamp timestamptz
)
returns table (table_name text, ref_id uuid, row_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  bag record;
begin
  -- Bileşik anahtarlarda (organization_id, student_id) → (organization_id, id)
  -- yalnız ebeveynin `id` sütununa eşlenen çocuk sütunu alınır.
  for bag in
    select c.conrelid::regclass as tablo, ca.attname as sutun, cr.relname as ad
      from pg_catalog.pg_constraint as c
      cross join lateral unnest(c.conkey, c.confkey) as k(cocuk, ebeveyn)
      join pg_catalog.pg_attribute as pa
        on pa.attrelid = c.confrelid and pa.attnum = k.ebeveyn and pa.attname = 'id'
      join pg_catalog.pg_attribute as ca
        on ca.attrelid = c.conrelid and ca.attnum = k.cocuk
      join pg_catalog.pg_class as cr on cr.oid = c.conrelid
     where c.contype = 'f' and c.confrelid = p_table
  loop
    return query execute format(
      'select %L::text, t.%I, count(*) from %s as t where t.%I = any ($1)%s group by 2',
      bag.ad, bag.sutun, bag.tablo, bag.sutun,
      case
        when p_skip_stamp is not null
         and bag.tablo in ('public.class_enrollments'::regclass, 'public.student_guardians'::regclass)
        then ' and t.created_at is distinct from $2'
        else ''
      end
    ) using p_ids, p_skip_stamp;
  end loop;
end;
$$;

comment on function public.internal_rows_pointing_at(regclass, uuid[], timestamptz) is
  'Verilen tablonun p_ids satırlarına yabancı anahtarla başvuran satırları tablo ve kimlik başına sayar (pg_constraint''ten, dinamik). p_skip_stamp verilirse class_enrollments ve student_guardians içinde o damgayı taşıyanlar (aktarımın kendi satırları) sayılmaz. Yalnız undo_last_student_import içinden.';

revoke all on function public.internal_rows_pointing_at(regclass, uuid[], timestamptz) from public, anon, authenticated;

create function public.undo_last_student_import(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  parti public.student_import_batches;
  ogrenciler uuid[];
  hesapli integer;
  engeller jsonb;
  veliler uuid[];
  siniflar uuid[];
  silinen_ogrenci integer := 0;
  silinen_veli integer := 0;
  silinen_sinif integer := 0;
begin
  if not public.current_user_has_membership(p_organization_id, null, array['admin']::public.app_role[]) then
    raise exception 'Aktarımı yalnız kurum yöneticisi geri alabilir' using errcode = '42501';
  end if;

  select * into parti
    from public.student_import_batches as b
   where b.organization_id = p_organization_id
   order by b.created_at desc, b.id desc
   limit 1
   for update;
  if not found then
    -- "Bulunamadı" sunucu hatası değildir (T3b-9): 404.
    perform public.internal_raise_api_error('P0002', 'Geri alınacak bir aktarım yok', 404);
  end if;
  if parti.undone_at is not null then
    raise exception 'Son aktarım zaten geri alındı' using errcode = '22023';
  end if;
  if parti.created_at < now() - interval '7 days' then
    raise exception 'Son aktarımın üzerinden 7 günden fazla geçti; artık geri alınamaz'
      using errcode = '22023';
  end if;

  select coalesce(array_agg(o.id), '{}'::uuid[]),
         count(*) filter (where o.auth_user_id is not null)
    into ogrenciler, hesapli
    from public.students as o
   where o.organization_id = p_organization_id and o.created_at = parti.created_at;

  -- Engel: aktarımdan sonra bu öğrencilere başvuran her satır (yoklama, not,
  -- ödeme, başka sınıfa kayıt…) ve açılmış hesap.
  select coalesce(jsonb_agg(jsonb_build_object('table', e.tablo, 'students', e.adet)
                            order by e.tablo), '[]'::jsonb)
    into engeller
    from (select r.table_name as tablo, count(distinct r.ref_id) as adet
            from public.internal_rows_pointing_at('public.students'::regclass, ogrenciler, parti.created_at) as r
           group by r.table_name) as e;
  if hesapli > 0 then
    engeller := engeller || jsonb_build_array(jsonb_build_object('table', 'accounts', 'students', hesapli));
  end if;
  if jsonb_array_length(engeller) > 0 then
    return jsonb_build_object('undone', false, 'blockers', engeller);
  end if;

  delete from public.student_guardians as b
   where b.organization_id = p_organization_id
     and b.student_id = any (ogrenciler)
     and b.created_at = parti.created_at;
  delete from public.class_enrollments as k
   where k.organization_id = p_organization_id
     and k.student_id = any (ogrenciler)
     and k.created_at = parti.created_at;
  delete from public.students as o where o.id = any (ogrenciler);
  get diagnostics silinen_ogrenci = row_count;

  -- Aktarımın açtığı veli ve sınıflar: başka bir şey onlara bağlanmadıysa.
  select coalesce(array_agg(v.id), '{}'::uuid[]) into veliler
    from public.guardians as v
   where v.organization_id = p_organization_id and v.created_at = parti.created_at;
  delete from public.guardians as v
   where v.id = any (veliler)
     and v.id not in (select r.ref_id from public.internal_rows_pointing_at('public.guardians'::regclass, veliler, null) as r);
  get diagnostics silinen_veli = row_count;

  select coalesce(array_agg(s.id), '{}'::uuid[]) into siniflar
    from public.classes as s
   where s.organization_id = p_organization_id and s.created_at = parti.created_at;
  delete from public.classes as s
   where s.id = any (siniflar)
     and s.id not in (select r.ref_id from public.internal_rows_pointing_at('public.classes'::regclass, siniflar, null) as r);
  get diagnostics silinen_sinif = row_count;

  update public.student_import_batches
     set undone_at = now(), undone_by = auth.uid()
   where id = parti.id;

  -- İz defteri: ad ve numara yazılmaz, yalnız sayılar.
  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (p_organization_id, auth.uid(), 'student_import.undone', 'student_import_batch', null,
          jsonb_build_object('batch_id', parti.id, 'imported_at', parti.created_at,
                             'students', silinen_ogrenci, 'guardians', silinen_veli,
                             'classes', silinen_sinif));

  return jsonb_build_object('undone', true, 'students', silinen_ogrenci,
                            'guardians', silinen_veli, 'classes', silinen_sinif);
end;
$$;

comment on function public.undo_last_student_import(uuid) is
  'Ayarlar → Veri içe aktarma → Son aktarım → Geri al (2026-12-21). Yalnız kurum yöneticisi; yalnız en son, 7 günden yeni, geri alınmamış aktarım. Aktarımdan sonra öğrencilere bir şey girildiyse (dinamik yabancı anahtar taraması) ya da hesap açıldıysa hiçbir şey silmez, {undone:false, blockers} döner. Yoksa tek işlemde aktarımın öğrencilerini, bağlarını ve başka şeye bağlanmamış yeni veli ve sınıflarını siler; denetim kaydı yazar.';

revoke all on function public.undo_last_student_import(uuid) from public, anon;
grant execute on function public.undo_last_student_import(uuid) to authenticated;

create function public.get_last_student_import(p_organization_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
           'id', b.id,
           'created_at', b.created_at,
           'created_by_name', p.display_name,
           'students', b.students,
           'guardians_created', b.guardians_created,
           'classes_created', b.classes_created,
           'undone_at', b.undone_at,
           'can_undo', b.undone_at is null and b.created_at >= now() - interval '7 days'
         )
    from public.student_import_batches as b
    left join public.profiles as p on p.id = b.created_by
   where b.organization_id = p_organization_id
   order by b.created_at desc, b.id desc
   limit 1
$$;

comment on function public.get_last_student_import(uuid) is
  'Ayarlar → Veri içe aktarma "Son aktarım" kartı: kurumun en son aktarımı ve geri alınabilir olup olmadığı. Satır yoksa null. security invoker: tabloyu yalnız yönetici okur.';

revoke all on function public.get_last_student_import(uuid) from public, anon;
grant execute on function public.get_last_student_import(uuid) to authenticated;

-- GERİ ALMA:
--   drop function public.get_last_student_import(uuid);
--   drop function public.undo_last_student_import(uuid);
--   drop function public.internal_rows_pointing_at(regclass, uuid[], timestamptz);
--   20270217000000_an_import_reads_guardians_once.sql içindeki
--   `create or replace function public.import_students` gövdesi aynen yeniden
--   uygulanır (comment/revoke/grant satırlarıyla);
--   drop function public.internal_record_student_import(uuid);
--   drop table public.student_import_batches;

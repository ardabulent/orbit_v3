-- Excel öğrenci aktarma büyük kurumda zaman aşımına düşmez (T3b-7, 2026-12-16).
--
-- Büyük kurumda (1.500 veli) 500 satırlık aktarma ölçüldü: ön izleme 31 sn,
-- kayıt 62 sn — canlıdaki 8 sn sınırında ikisi de hata verir; 1.500
-- öğrencili bir kurum öğrencilerini Excel'le yükleyemezdi. Sayaçlar
-- (`pg_stat_user_functions`) sebebi gösterdi: her satır "bu telefon kurumda
-- kayıtlı mı" diye kurumun bütün velilerini `phone_key` ile tarıyordu
-- (753.740 çağrı, 22 sn) ve her taramada yetki denetimleri yeniden koşuyordu.
-- `phone_key(phone)` ifadesine dizin denendi; fonksiyonun içindeki genel
-- planda kullanılmadı ("en eski veli" sırası seçildi), süre değişmedi.
--
-- Gövde 20270101000000'daki tanımın aynısı; yalnız şunlar değişti:
--   1. Dosyadaki telefonların kurumdaki karşılığı döngüden önce bir kez,
--      çağıranın yetkisiyle okunur (anahtar → en eski etkin veli; eşitlikte
--      kimliği küçük olan — eski sorgu eşitliği belirsiz bırakıyordu).
--      Doğrulama ve yazma aynı haritayı kullanır. Aktarma süresince kurumun
--      velileri değişmez (aynı işlem); dosyada yeni açılan veli eskisi gibi
--      `veli_haritasi` ile tekrar kullanılır.
--   2. "Bu öğrenci numarası dosyada daha önce geçiyor" ve "Bu telefon
--      dosyada başka bir veli adıyla geçiyor" denetimleri satır başına
--      dosyayı yeniden açmak yerine tek sorguda hesaplanır; koşullar aynı.
--   3. Yazma satır başına dört ifade yerine toplu ifadelerle yapılır (500
--      satırda ~1.750 → 4 + telefonsuz veli sayısı). Her ifade yetki
--      kuralını ve canlı yayın tetikleyicisini yeniden koşturuyordu
--      (1 ve 2'den sonra kayıt hâlâ 10,5 sn idi;
--      `current_user_must_change_password` 5.004 çağrı). Öğrenci kimliği
--      önceden üretilir (`students.id` yazılabilir); `guardians.id`
--      yazılamadığı için telefonlu yeni veliler dönen telefon anahtarıyla,
--      telefonsuz veliler tek tek eklenip eşlenir. Hangi satırın hangi
--      veliye bağlanacağı kararı eskisiyle aynı.
--      Kurumun sınıfları da ad anahtarına göre bir kez okunur (eskiden her
--      satır iki sorguyla bütün sınıfları tarıyordu).
-- Hata metinleri, sıraları, yetki (`security invoker`) ve dönüş biçimi aynı.
--
-- Eşdeğerlik: `import_students_equivalence.test.sql` eski gövdeyi pg_temp'te
-- kurar; iki özdeş kurumda aynı dosyaları eski ve yeni gövdeyle işler,
-- sonuçları ve yazılan kayıtları karşılaştırır.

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
  'Ayarlar → Veri içe aktarma: en çok 500 satırlık öğrenci listesini doğrular (p_dry_run = true, ön izleme) ya da hatasızsa tek işlemde yazar (öğrenci, sınıf kaydı, veli, bağ). Ya hepsi ya hiçbiri. Hesap/şifre açmaz. Veli telefonu `phone_key` ile tanınır. G1a-3: p_create_missing_classes ile kurumda olmayan sınıflar aynı işlemde varsayılan şubede açılır (önizleme `missing_classes`); TC kimlik numarası biçimindeki Öğrenci No reddedilir. T3b-7: kurumun velileri ve dosya içi tekrarlar bir kez hesaplanır. `security invoker`: yazma çağıranın yetkisiyle.';

revoke all on function public.import_students(uuid, jsonb, boolean, boolean) from public, anon;
grant execute on function public.import_students(uuid, jsonb, boolean, boolean) to authenticated;

-- GERİ ALMA:
--   20270101000000_an_import_can_open_its_classes.sql içindeki
--   `CREATE FUNCTION public.import_students` gövdesi `create or replace` ile
--   aynen yeniden uygulanır; comment/revoke/grant satırları tekrarlanır.

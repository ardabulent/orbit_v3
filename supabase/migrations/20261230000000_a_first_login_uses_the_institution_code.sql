-- G1a-1: ilk giriş kurumun koduyla yapılır (karar 2026-12-06, kurum sahibi:
-- "olabildiğince basit"; DECISION_LOG "G1 giriş ve hesap açma — kesin").
--
-- ALLOW-DESTRUCTIVE: göç hiçbir şey silmez. `delete from` ifadeleri
-- fonksiyon gövdelerindedir: internal_revoke_user_sessions bir kişinin
-- oturumlarını kapatır ("İlk girişe döndür"), internal_purge_expired_records
-- bir günden eski ilk giriş denemelerini siler, internal_delete_organization
-- ise bugünkü tanımıyla yeniden yazılır (yalnız yapısal tablo listesi
-- büyüdü; bkz. bölüm 6).
--
--   * Her kurumun sabit, rastgele üretilmiş 6 karakterlik bir ilk giriş kodu
--     vardır (karışan harfler yok: O/0, I/1). Kurum açılınca kendiliğinden
--     üretilir; yönetici görür, sızarsa değiştirir. Kod herkese dağıtılır;
--     gizli değildir.
--   * Şifresini henüz belirlememiş (`must_change_password`) öğretmen ve
--     öğrenci, giriş numarası + kurum koduyla ilk girişini yapar ve şifre
--     belirleme ekranına düşer. Kişi şifresini koyduğu an kod o hesabı bir
--     daha açmaz. Kurum yöneticisi bu yoldan açılmaz (geçici şifreyle açılır).
--   * Kod 6 karakter, şifre en az 8 karakter (küçük + büyük harf + rakam):
--     ikisi birbirine karışamaz; giriş formu ilk girişi buradan ayırır.
--   * Kural sunucuda: `internal_claim_first_login` (yalnız service_role,
--     `first-login` sunucu fonksiyonu çağırır). Hız sınırı IP özetiyle
--     (kaynak) ve numarayla; okulda bir sınıf aynı IP'den gireceği için
--     kaynak sınırı geniş, numara sınırı dar.
--   * "İlk girişe döndür": yönetici bir hesabı yeniden ilk giriş durumuna
--     alır; açık oturumları kapanır (yoksa hesaba girmiş biri açık
--     oturumunda yeni şifre koyup hesabı geri alırdı).

-- 1 · Kurumun ilk giriş kodu ---------------------------------------------------

create table public.organization_first_login_codes (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  code text not null
    constraint organization_first_login_codes_code_check check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

comment on table public.organization_first_login_codes is
  'G1a: kurumun ilk giriş kodu (2026-12-06). Yalnız RPC ile okunur (yönetici) ve değiştirilir; ilk girişte service_role karşılaştırır.';

alter table public.organization_first_login_codes enable row level security;
revoke all on public.organization_first_login_codes from anon, authenticated;

-- 6 karakter, 32 harfli alfabe (karışanlar yok): 32^6 ≈ 1 milyar.
create function public.internal_new_first_login_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alfabe constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bayt bytea := extensions.gen_random_bytes(6);
  kod text := '';
begin
  for i in 0..5 loop
    kod := kod || substr(alfabe, (get_byte(bayt, i) % 32) + 1, 1);
  end loop;
  return kod;
end;
$$;

revoke all on function public.internal_new_first_login_code() from public, anon, authenticated;

insert into public.organization_first_login_codes (organization_id, code)
select kurum.id, public.internal_new_first_login_code()
from public.organizations as kurum
on conflict do nothing;

create function public.internal_give_organization_first_login_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.organization_first_login_codes (organization_id, code)
  values (new.id, public.internal_new_first_login_code())
  on conflict do nothing;
  return new;
end;
$$;

revoke all on function public.internal_give_organization_first_login_code() from public, anon, authenticated;

create trigger organizations_first_login_code
  after insert on public.organizations
  for each row execute function public.internal_give_organization_first_login_code();

-- Yönetici kodu okur.
create function public.organization_first_login_code(target_organization_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kod text;
begin
  if (select public.current_user_must_change_password())
     or not public.current_user_has_membership(target_organization_id, null, array['admin'::public.app_role]) then
    raise exception 'İlk giriş kodunu yalnız kurum yöneticisi görebilir.' using errcode = '42501';
  end if;
  select kayit.code into kod
  from public.organization_first_login_codes as kayit
  where kayit.organization_id = target_organization_id;
  return kod;
end;
$$;

revoke all on function public.organization_first_login_code(uuid) from public, anon;
grant execute on function public.organization_first_login_code(uuid) to authenticated;

-- Yönetici kodu değiştirir (sızarsa). Şifresini belirlemiş olanlar etkilenmez.
create function public.rotate_organization_first_login_code(target_organization_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  yeni text;
begin
  if (select public.current_user_must_change_password())
     or not public.current_user_has_membership(target_organization_id, null, array['admin'::public.app_role]) then
    raise exception 'İlk giriş kodunu yalnız kurum yöneticisi değiştirebilir.' using errcode = '42501';
  end if;

  yeni := public.internal_new_first_login_code();
  insert into public.organization_first_login_codes (organization_id, code, updated_at, updated_by)
  values (target_organization_id, yeni, now(), (select auth.uid()))
  on conflict (organization_id) do update
    set code = excluded.code, updated_at = excluded.updated_at, updated_by = excluded.updated_by;

  -- Kodun kendisi deftere yazılmaz.
  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_organization_id, (select auth.uid()), 'organization.first_login_code_rotated',
          'organization', target_organization_id, '{}'::jsonb);

  return yeni;
end;
$$;

revoke all on function public.rotate_organization_first_login_code(uuid) from public, anon;
grant execute on function public.rotate_organization_first_login_code(uuid) to authenticated;

-- 2 · İlk giriş denemeleri (hız sınırı) ----------------------------------------

create table public.first_login_attempts (
  id bigint generated always as identity primary key,
  source_hash text not null check (source_hash ~ '^[0-9a-f]{64}$'),
  source_known boolean not null,
  login_number text not null check (login_number ~ '^[1-9][0-9]{3}[1-9][0-9]{3}$'),
  succeeded boolean not null default false,
  created_at timestamptz not null default now()
);

create index first_login_attempts_source_idx on public.first_login_attempts (source_hash, created_at desc);
create index first_login_attempts_number_idx on public.first_login_attempts (login_number, created_at desc);

alter table public.first_login_attempts enable row level security;
revoke all on public.first_login_attempts from anon, authenticated;
grant all on public.first_login_attempts to service_role;

comment on table public.first_login_attempts is
  'G1a: ilk giriş denemeleri (kaynak IP değil, HMAC-SHA256 özeti). Hız sınırı için; bir gün saklanır. Yalnız service_role.';

-- 3 · İlk girişin denetimi -------------------------------------------------------

-- Döner: status = ok | no_match | already_set | rate_limited.
--   ok           → user_id ve auth_email dolu; sunucu fonksiyonu tek
--                  kullanımlık oturum bağlantısı üretir.
--   no_match     → numara ya da kod tutmadı (ayrılmaz: hangi numaranın
--                  var olduğu dışarıdan öğrenilmesin).
--   already_set  → kod doğru ama kişi şifresini zaten belirlemiş. Yalnız kodu
--                  bilen bunu öğrenir; kişiye "şifrenizle girin" denir.
create function public.internal_claim_first_login(
  target_login_number text,
  entered_code text,
  request_source text,
  request_source_known boolean
)
returns table (status text, user_id uuid, auth_email text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  numara text := regexp_replace(coalesce(target_login_number, ''), '\s', '', 'g');
  kod text := upper(btrim(coalesce(entered_code, '')));
  kaynak_siniri integer := case when request_source_known then 300 else 1000 end;
  deneme_id bigint;
  uyelik public.organization_memberships;
  kurum_kodu text;
  kullanici_eposta text;
  kilitli boolean;
begin
  if numara !~ '^[1-9][0-9]{3}[1-9][0-9]{3}$' or request_source !~ '^[0-9a-f]{64}$' then
    status := 'no_match';
    return next;
    return;
  end if;

  -- Sayım, deneme yazılmadan önce; aynı kaynaktan eşzamanlı denemeler
  -- birbirini görmeden geçmesin.
  perform pg_advisory_xact_lock(hashtext('first_login_attempts:' || request_source));
  if (select count(*) from public.first_login_attempts as d
      where d.source_hash = request_source and d.created_at > now() - interval '1 hour') >= kaynak_siniri
     or (select count(*) from public.first_login_attempts as d
         where d.login_number = numara and d.created_at > now() - interval '1 hour') >= 10 then
    status := 'rate_limited';
    return next;
    return;
  end if;

  insert into public.first_login_attempts (source_hash, source_known, login_number)
  values (request_source, request_source_known, numara)
  returning id into deneme_id;

  select uye.* into uyelik
  from public.organization_memberships as uye
  join public.organizations as kurum on kurum.id = uye.organization_id
  where kurum.code = left(numara, 4)::integer
    and kurum.archived_at is null
    and uye.person_code = right(numara, 4)::integer
    and uye.status = 'active'
    and uye.role in ('teacher', 'student');

  select kayit.code into kurum_kodu
  from public.organization_first_login_codes as kayit
  where kayit.organization_id = uyelik.organization_id;

  if uyelik.id is null or kurum_kodu is null or kurum_kodu <> kod then
    status := 'no_match';
    return next;
    return;
  end if;

  select profil.must_change_password into kilitli
  from public.profiles as profil where profil.id = uyelik.user_id;
  select kisi.email into kullanici_eposta
  from auth.users as kisi
  where kisi.id = uyelik.user_id and kisi.deleted_at is null;

  if kullanici_eposta is null then
    status := 'no_match';
    return next;
    return;
  end if;
  if not coalesce(kilitli, false) then
    status := 'already_set';
    return next;
    return;
  end if;

  -- Eski bir geçici şifrenin süresi dolmuş olabilir; süresi dolmuş kilit
  -- şifre değişiminde düşmez (20260825190000). Kodla giren kişinin süresi
  -- kalkar: kural "şifresini belirlememiş herkes kodla ilk girişini yapar".
  update public.profiles set password_expires_at = null
  where id = uyelik.user_id and password_expires_at is not null;

  update public.first_login_attempts set succeeded = true where id = deneme_id;

  insert into public.audit_events (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (uyelik.organization_id, uyelik.user_id, 'membership.first_login_started',
          'organization_membership', uyelik.id, jsonb_build_object('login_number', numara));

  status := 'ok';
  user_id := uyelik.user_id;
  auth_email := kullanici_eposta;
  return next;
end;
$$;

revoke all on function public.internal_claim_first_login(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.internal_claim_first_login(text, text, text, boolean) to service_role;

-- 4 · Oturum kapatma ("İlk girişe döndür") ---------------------------------------

create function public.internal_revoke_user_sessions(target_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  adet integer;
begin
  delete from auth.sessions where user_id = target_user_id;
  get diagnostics adet = row_count;
  return adet;
end;
$$;

revoke all on function public.internal_revoke_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.internal_revoke_user_sessions(uuid) to service_role;

-- 5 · Gece temizliği: ilk giriş denemeleri bir gün ----------------------------------

create or replace function public.internal_purge_expired_records()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  sinir constant timestamptz := now() - interval '30 days';
  mesaj bigint;
  bildirim bigint;
  sohbet bigint;
  soru bigint;
  hata bigint;
  posta bigint;
  defter bigint;
  kaynak bigint;
  ilk_giris bigint;
  ozet jsonb;
begin
  delete from public.messages where created_at < sinir;
  get diagnostics mesaj = row_count;

  -- Metin taşıyan bildirimler: mesaj, soru, cevap.
  delete from public.notifications
  where kind in ('message', 'question', 'answer') and created_at < sinir;
  get diagnostics bildirim = row_count;

  -- Son mesajı 30 günden eski (yani hiç mesajı kalmamış) sohbet; hiç mesaj
  -- yazılmamışsa açılış günü sayılır.
  delete from public.conversations as konusma
  where coalesce(konusma.last_message_at, konusma.created_at) < sinir
    and not exists (
      select 1 from public.messages as kalan where kalan.conversation_id = konusma.id
    );
  get diagnostics sohbet = row_count;

  -- U6: soru ve cevabı 30 gün (cevaplanmış ya da cevapsız).
  delete from public.faq_questions where created_at < sinir;
  get diagnostics soru = row_count;

  delete from public.client_error_reports where created_at < sinir;
  get diagnostics hata = row_count;

  delete from public.email_deliveries where created_at < sinir;
  get diagnostics posta = row_count;

  -- Kapı defteri 30 değil 7 gün: tekrar koruması ve hız sınırı bundan eskiye
  -- hiç bakmıyor (`internal_begin_function_call`).
  delete from public.internal_function_calls
  where created_at < now() - interval '7 days';
  get diagnostics defter = row_count;

  -- Şifre sıfırlama kaynak özetleri bir gün (sınır yalnız son saate bakar).
  delete from public.password_reset_sources
  where created_at < now() - interval '1 day';
  get diagnostics kaynak = row_count;

  -- G1a: ilk giriş denemeleri bir gün (sınır yalnız son saate bakar).
  delete from public.first_login_attempts
  where created_at < now() - interval '1 day';
  get diagnostics ilk_giris = row_count;

  ozet := jsonb_build_object(
    'messages', mesaj,
    'message_notifications', bildirim,
    'conversations', sohbet,
    'faq_questions', soru,
    'client_error_reports', hata,
    'email_deliveries', posta,
    'function_calls', defter,
    'password_reset_sources', kaynak,
    'first_login_attempts', ilk_giris
  );

  -- Bir şey silindiyse ne kadar silindiği kalıcı olarak yazılır (yalnız
  -- sayılar; içerik değil). Hiçbir şey silinmeyen gece satır yazmaz.
  if mesaj + bildirim + sohbet + soru + hata + posta + defter + kaynak + ilk_giris > 0 then
    insert into public.platform_audit_events (actor_user_id, action, entity_type, metadata)
    values (null, 'platform.retention_purged', 'retention', ozet);
  end if;

  return ozet;
end;
$$;

revoke all on function public.internal_purge_expired_records()
  from public, anon, authenticated;

-- 6 · Kod tablosu kurum içeriği sayılmaz ----------------------------------------------
--
-- Kurum silme ve boşaltma `organization_id` taşıyan her tabloyu içerik sayar;
-- yapısal olanlar listede adıyla yazılır. Her kurumun bir kod satırı olduğu
-- için liste güncellenmeseydi boş bir kurum bile "içeriği var" diye
-- silinemezdi. Satır kurumla birlikte gider (`on delete cascade`). İki
-- fonksiyon da bugünkü tanımlarının aynısıdır; yalnız listeye bir ad eklendi.

CREATE OR REPLACE FUNCTION public.internal_delete_organization(target_organization_id uuid, actor_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  -- Kurumla birlikte silinmesi ya da tutulması **bilinçli** olan tablolar.
  -- Buraya bir tablo eklemek "evet, bu kurumla birlikte gitsin" demektir ve
  -- inceleme gerektiren bir karardır. Listede olmayan her şey içeriktir.
  --
  --   branches, organization_memberships, audit_events → kurumla silinir
  --   platform_audit_events → kurumla silinMEZ; `organization_id` NULL'a düşer
  --     ve kaydın kendisi kalır. Platform seviyesi bir kayıttır: kurumun
  --     silindiğini de o yazar, kurumla birlikte gitseydi silme işleminin izi
  --     silme işlemiyle birlikte kaybolurdu.
  structural_tables constant text[] := array[
    'branches',
    'organization_memberships',
    'audit_events',
    'platform_audit_events',
    -- G1a (2026-12-06): kurumun ilk giriş kodu yapısaldır, kurumla silinir.
    'organization_first_login_codes'
  ];

  organization_name text;
  organization_code integer;
  deletable_ids uuid[];
  protected_ids uuid[];
  deleted_memberships integer;
  deleted_branches integer;
  deleted_audit_events integer;
  content_table text;
  content_rows bigint;
  blocking_content jsonb := '[]'::jsonb;
begin
  select o.name, o.code
  into organization_name, organization_code
  from public.organizations as o
  where o.id = target_organization_id
  for update;

  if not found then
    raise exception 'organization does not exist' using errcode = '23503';
  end if;

  -- İçerik koruması, denetim kaydından ve silmeden ÖNCE.
  --
  -- Sıra önemli: reddedilen bir silme, "silindi" denetim kaydı bırakmamalıdır.
  -- Exception işlemi geri sardığı için buradan sonra yazılan hiçbir şey kalmaz;
  -- reddin kendi kaydını Edge Function yazar (transaction dışında).
  for content_table in
    select c.relname
    from pg_catalog.pg_class as c
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute as a on a.attrelid = c.oid
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      -- Bölümlenmiş tablonun parçaları ayrıca sayılmasın; üst tabloyu saymak
      -- parçaları da kapsar.
      and not c.relispartition
      and a.attname = 'organization_id'
      and a.attnum > 0
      and not a.attisdropped
      and c.relname <> all (structural_tables)
    order by c.relname
  loop
    -- Tablo adı katalogdan geliyor, kullanıcı girdisinden değil; yine de `%I`
    -- ile alıntılanıyor. `search_path` boş olduğu için şema açıkça yazılmak
    -- zorunda.
    execute format(
      'select count(*) from public.%I where organization_id = $1',
      content_table
    )
    into content_rows
    using target_organization_id;

    if content_rows > 0 then
      blocking_content := blocking_content || jsonb_build_object(
        'table', content_table,
        'rows', content_rows
      );
    end if;
  end loop;

  if jsonb_array_length(blocking_content) > 0 then
    -- `ORB01` standart bir SQLSTATE sınıfı değil; çağıranın bu reddi diğer
    -- hatalardan ayırt edebilmesi için özel olarak seçildi. Mesaj metnine göre
    -- eşleşmek kırılgandır — metin değişince sessizce genel hataya düşerdi.
    raise exception 'organization still holds content'
      using errcode = 'ORB01',
            detail = blocking_content::text,
            hint = 'Kayıtlar kaldırılmadan kurum silinemez.';
  end if;

  -- Üyeler ikiye ayrılıyor: kimliği silinebilecekler ve korunacaklar.
  --
  -- Ölçüt "operatör mü" değil, **başka bir şey bu kimliği talep ediyor mu**:
  --
  --   * Başka bir kurumdaki aktif üyelik. Bugünkü kimlik modelinde bir hesap
  --     tek kuruma ait olduğu için bu koşul normalde tetiklenmez; yine de
  --     kontrol ediliyor, çünkü modelin değişmesi bu fonksiyonun sessizce
  --     yanlışa dönmesine yol açmamalı.
  --   * Platform operatörlüğü. Kurumdan bağımsız bir eksendir; kurumun
  --     silinmesi o ekseni yok etmemelidir.
  --
  -- Operatörlükte `status` filtresi YOK: askıya alınmış bir operatörün hesabı
  -- da silinmemeli, çünkü askı geri alınabilir bir durumdur, hesap silme ise
  -- değildir.
  select
    coalesce(array_agg(m.user_id) filter (where not claimed), '{}'),
    coalesce(array_agg(m.user_id) filter (where claimed), '{}')
  into deletable_ids, protected_ids
  from (
    select
      m.user_id,
      (
        exists (
          select 1
          from public.organization_memberships as other
          where other.user_id = m.user_id
            and other.organization_id <> target_organization_id
        )
        or exists (
          select 1
          from public.platform_operators as op
          where op.user_id = m.user_id
        )
      ) as claimed
    from public.organization_memberships as m
    where m.organization_id = target_organization_id
  ) as m;

  -- Denetim kaydı silmeden ÖNCE yazılıyor; sonraya bırakılsaydı ve araya bir
  -- hata girseydi veriler gitmiş ama kimin sildiği kayıtsız kalmış olurdu.
  -- Kurum adı ve kodu metadata'ya kopyalanıyor çünkü `organization_id` kurum
  -- silinince NULL'a düşüyor.
  insert into public.platform_audit_events (
    actor_user_id,
    action,
    entity_type,
    entity_id,
    organization_id,
    metadata
  )
  values (
    actor_user_id,
    'platform.organization_deleted',
    'organization',
    target_organization_id,
    target_organization_id,
    jsonb_build_object(
      'organization_name', organization_name,
      'organization_code', organization_code,
      'member_count',
        coalesce(array_length(deletable_ids, 1), 0)
        + coalesce(array_length(protected_ids, 1), 0),
      'protected_identity_count', coalesce(array_length(protected_ids, 1), 0)
    )
  );

  delete from public.audit_events as a
  where a.organization_id = target_organization_id;
  get diagnostics deleted_audit_events = row_count;

  delete from public.organization_memberships as m
  where m.organization_id = target_organization_id;
  get diagnostics deleted_memberships = row_count;

  delete from public.branches as b
  where b.organization_id = target_organization_id;
  get diagnostics deleted_branches = row_count;

  delete from public.organizations as o
  where o.id = target_organization_id;

  return jsonb_build_object(
    'organization_name', organization_name,
    'organization_code', organization_code,
    'member_user_ids', to_jsonb(deletable_ids),
    'protected_user_ids', to_jsonb(protected_ids),
    'deleted_memberships', deleted_memberships,
    'deleted_branches', deleted_branches,
    'deleted_audit_events', deleted_audit_events
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.internal_organization_content_tables()
 RETURNS SETOF text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.relname::text
  from pg_catalog.pg_class as c
  join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
  join pg_catalog.pg_attribute as a on a.attrelid = c.oid
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not c.relispartition
    and a.attname = 'organization_id'
    and a.attnum > 0
    and not a.attisdropped
    and c.relname <> all (array[
      'branches',
      'organization_memberships',
      'audit_events',
      'platform_audit_events',
    -- G1a (2026-12-06): kurumun ilk giriş kodu yapısaldır, kurumla silinir.
    'organization_first_login_codes'
    ])
  order by c.relname;
$function$;

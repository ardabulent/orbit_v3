-- Üye listesi isimleri tek okumada getirir (T3 son test, 2026-12-19).
--
-- Bulgu (ops/yuk/sonuc-2026-12-17.md §17): yöneticinin üye listesi
-- (Öğrenciler sekmesi ve Ayarlar → Kişiler) 1.500 öğrencili kurumda 53 istek
-- atıyordu. Üyelikler 500'erli 7 sayfa, sonra her üyenin adı üç ayrı tablodan
-- (profil, öğrenci, veli) adres satırına sığsın diye ~160'arlı parçalarla: 21 +
-- 10 + 10 istek. Telefonda her tur gidiş-dönüş bekletir.
--
-- Bu fonksiyon aynı birleştirmeyi veritabanında yapar ve sayfayı anahtarla
-- ilerletir (`after_membership_id`, kimliğe göre sıralı; sayfa en çok 1.000 =
-- PostgREST satır sınırı). 3.300 üyeli kurumda 4 istek.
--
-- Yetki değişmez: `security invoker`, her tablo çağıranın kendi RLS kuralıyla
-- okunur — istemcinin tek tek yaptığı okumaların aynısı. Görülemeyen profil adı
-- `null` kalır (istemci "İsimsiz Üye" uydurmaz, K-03); görülemeyen öğrenci/veli
-- bağı `null`. Yönetici olmayan çağıran yalnız RLS'nin açtığı satırları alır.
--
-- Eşdeğerlik: supabase/tests/database/member_directory_equivalence.test.sql
-- (istemcinin eski okumalarıyla satır satır).
--
-- GERİ ALMA: yalnız fonksiyon eklenir, veri değişmez.
--   drop function public.organization_member_directory(uuid, uuid, integer);
--   İstemci eski okumalara döner (client/src/organization/memberService.ts,
--   git geçmişi).

create function public.organization_member_directory(
  target_organization_id uuid,
  after_membership_id uuid default null,
  page_size integer default 1000
)
returns table (
  id uuid,
  user_id uuid,
  branch_id uuid,
  person_code integer,
  role public.app_role,
  status public.membership_status,
  erased_at timestamptz,
  display_name text,
  branch_name text,
  linked_id uuid,
  linked_name text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select uye.id,
         uye.user_id,
         uye.branch_id,
         uye.person_code,
         uye.role,
         uye.status,
         uye.erased_at,
         profil.display_name,
         sube.name,
         coalesce(ogrenci.id, veli.id),
         coalesce(ogrenci.full_name, veli.full_name)
  from public.organization_memberships as uye
  left join public.profiles as profil
    on profil.id = uye.user_id
  left join public.branches as sube
    on sube.id = uye.branch_id
  left join public.students as ogrenci
    on uye.role = 'student'
   and ogrenci.auth_user_id = uye.user_id
   and ogrenci.organization_id = uye.organization_id
   and ogrenci.archived_at is null
  left join public.guardians as veli
    on uye.role = 'parent'
   and veli.auth_user_id = uye.user_id
   and veli.organization_id = uye.organization_id
   and veli.archived_at is null
  where uye.organization_id = target_organization_id
    and (after_membership_id is null or uye.id > after_membership_id)
  order by uye.id
  limit least(greatest(coalesce(page_size, 1000), 1), 1000);
$$;

revoke all on function public.organization_member_directory(uuid, uuid, integer) from public, anon;
grant execute on function public.organization_member_directory(uuid, uuid, integer) to authenticated;

comment on function public.organization_member_directory(uuid, uuid, integer) is
  'Kurum üye listesi: üyelik + profil adı + şube adı + bağlı öğrenci/veli, kimliğe göre sıralı, anahtarla sayfalı (after_membership_id, en çok 1.000). security invoker: her tablo çağıranın RLS kuralıyla; görülemeyen ad ya da bağ null. T3 son test (2026-12-19): 53 istek → 4.';

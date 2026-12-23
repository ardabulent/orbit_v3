-- Takip sekmesi: kişinin seçimi hesaba bağlanır (2026-12-23).
--
-- Bağlam: 2026-11-24 kararıyla kişinin Takip seçimi (ölçüt, ders, hafta,
-- kişisel riskli/güvenli sınırları) yalnız tarayıcıda tutuluyordu. Kurum
-- sahibi öğretmenin ayarının başka bilgisayarda ya da telefonda da
-- geçerli olmasını istedi. Kurum varsayılanı (`tracking_threshold_defaults`)
-- değişmez; bu tablo yalnız kişinin kendi üstüne yazdığı seçimi taşır.
--
-- Kural: kişi yalnız KENDİ satırını okur ve yazar (kurumun yöneticisi bile
-- başkasının seçimini görmez; bu bir tercih, kayıt değil). Takip yalnız
-- yönetici ve öğretmene açık olduğu için satır da yalnız onlar için.
-- Değer istemcide ayrıştırılıp doğrulanır (`trackingPrefs.ts`); burada
-- yalnız biçim (nesne) ve boyut sınırı denetlenir. Kişisel veri yok:
-- yalnız sayılar ve ders kimliği.
--
-- Üyelik silinirse satır da gider (`on delete cascade`); kurum boşaltma
-- tabloyu `organization_id` üstünden kendiliğinden bulur.
--
-- GERİ ALMA:
--   drop table public.tracking_personal_prefs;
--   (İstemci okuma hatasında tarayıcıdaki seçimle çalışmaya devam eder;
--   eski istemciye dönmek için başka bir şey gerekmez.)

create table public.tracking_personal_prefs (
  membership_id uuid primary key,
  organization_id uuid not null,
  prefs jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tracking_personal_prefs_membership_fkey
    foreign key (membership_id, organization_id)
    references public.organization_memberships (id, organization_id) on delete cascade,
  constraint tracking_personal_prefs_shape_check check (
    jsonb_typeof(prefs) = 'object' and octet_length(prefs::text) <= 4000
  )
);

comment on table public.tracking_personal_prefs is
  'Takip sekmesinde kişinin kendi seçimi (ölçüt, ders, hafta, kişisel sınırlar); kurum varsayılanının üstüne yazar. Kişi yalnız kendi satırını okur/yazar. 2026-12-23''e kadar bu seçim yalnız tarayıcıdaydı.';

create index tracking_personal_prefs_org_idx
  on public.tracking_personal_prefs (organization_id);

create trigger tracking_personal_prefs_set_updated_at
before update on public.tracking_personal_prefs
for each row execute function public.set_updated_at();

alter table public.tracking_personal_prefs enable row level security;

revoke all on public.tracking_personal_prefs from anon, authenticated;
grant select on public.tracking_personal_prefs to authenticated;
-- İstemci tek bir `upsert` atar; PostgREST çakışmada gönderilen bütün
-- sütunları günceller, bu yüzden güncelleme izni de üç sütunu kapsar.
-- Başkasının satırına ya da başka kuruma geçişi politikalar engeller.
grant insert (membership_id, organization_id, prefs)
  on public.tracking_personal_prefs to authenticated;
grant update (membership_id, organization_id, prefs)
  on public.tracking_personal_prefs to authenticated;

-- Satır değeriyle yetki fonksiyonu çağrılmaz (5.1 kuralı): kişinin kendi
-- aktif personel üyelikleri bağımsız alt sorguyla bir kez bulunur.
create policy tracking_personal_prefs_select_own
  on public.tracking_personal_prefs
  for select to authenticated
  using (
    not (select public.current_user_must_change_password())
    and membership_id in (
      select uyelik.id
      from public.organization_memberships as uyelik
      where uyelik.user_id = (select auth.uid())
        and uyelik.status = 'active'
        and uyelik.role in ('admin', 'teacher')
    )
  );

create policy tracking_personal_prefs_insert_own
  on public.tracking_personal_prefs
  for insert to authenticated
  with check (
    not (select public.current_user_must_change_password())
    and membership_id in (
      select uyelik.id
      from public.organization_memberships as uyelik
      where uyelik.user_id = (select auth.uid())
        and uyelik.status = 'active'
        and uyelik.role in ('admin', 'teacher')
    )
  );

create policy tracking_personal_prefs_update_own
  on public.tracking_personal_prefs
  for update to authenticated
  using (
    not (select public.current_user_must_change_password())
    and membership_id in (
      select uyelik.id
      from public.organization_memberships as uyelik
      where uyelik.user_id = (select auth.uid())
        and uyelik.status = 'active'
        and uyelik.role in ('admin', 'teacher')
    )
  )
  with check (
    not (select public.current_user_must_change_password())
    and membership_id in (
      select uyelik.id
      from public.organization_memberships as uyelik
      where uyelik.user_id = (select auth.uid())
        and uyelik.status = 'active'
        and uyelik.role in ('admin', 'teacher')
    )
  );

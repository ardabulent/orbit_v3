// T2 yük testi: yan etkisiz parçalar (ağ ve veritabanı yok). Betikler ve
// `supabase/tests/deployment/yukTakimi.test.ts` buradan içe aktarır.

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** İsteği kimliksiz bir şablona çevirir. */
export function sablonla(yontem, adres, govde) {
  const url = new URL(adres);
  const sorgu = [...url.searchParams.entries()]
    .map(([k, v]) => `${k}=${v.replace(UUID, ":id")}`)
    .sort();
  let alanlar = [];
  if (govde) {
    try {
      const veri = JSON.parse(govde);
      const ornek = Array.isArray(veri) ? veri[0] : veri;
      if (ornek && typeof ornek === "object")
        alanlar = Object.keys(ornek).sort();
    } catch {
      alanlar = ["<json değil>"];
    }
  }
  return {
    yontem,
    yol: url.pathname.replace(UUID, ":id"),
    sorgu,
    alanlar,
  };
}

/** Saf birleştirme: tablolardan hesap listesi (test edilir). */
export function hesaplariBirlestir(veri) {
  const {
    kurum,
    uyelikler,
    ogrenciler,
    veliler,
    veliBaglari,
    kayitlar,
    dersVerenler,
    numaralar,
  } = veri;
  const ogrenciKullanici = new Map(
    ogrenciler.filter(o => o.auth_user_id).map(o => [o.auth_user_id, o])
  );
  const veliKullanici = new Map(
    veliler.filter(v => v.auth_user_id).map(v => [v.auth_user_id, v])
  );
  const ilkCocuk = new Map();
  for (const bag of veliBaglari)
    if (!ilkCocuk.has(bag.guardian_id))
      ilkCocuk.set(bag.guardian_id, bag.student_id);
  const ogrenciSinif = new Map();
  for (const k of kayitlar)
    if (!ogrenciSinif.has(k.student_id))
      ogrenciSinif.set(k.student_id, k.class_id);
  const ogretmenSinif = new Map();
  for (const d of dersVerenler)
    if (!ogretmenSinif.has(d.membership_id))
      ogretmenSinif.set(d.membership_id, d.class_id);
  const ogrenciSube = new Map(ogrenciler.map(o => [o.id, o.branch_id]));

  const hesaplar = [];
  for (const u of uyelikler) {
    const no = numaralar.get(u.user_id);
    if (!no) continue;
    const kimlik = {
      kullanici: u.user_id,
      uyelik: u.id,
      kurum,
      sube: u.branch_id ?? null,
    };
    if (u.role === "student") {
      const o = ogrenciKullanici.get(u.user_id);
      if (!o) continue;
      Object.assign(kimlik, {
        ogrenci: o.id,
        sinif: ogrenciSinif.get(o.id) ?? null,
        sube: o.branch_id,
      });
    } else if (u.role === "parent") {
      const v = veliKullanici.get(u.user_id);
      const cocuk = v && ilkCocuk.get(v.id);
      if (!cocuk) continue;
      Object.assign(kimlik, {
        veli: v.id,
        ogrenci: cocuk,
        sinif: ogrenciSinif.get(cocuk) ?? null,
        sube: ogrenciSube.get(cocuk) ?? null,
      });
    } else if (u.role === "teacher") {
      kimlik.sinif = ogretmenSinif.get(u.id) ?? null;
    }
    hesaplar.push({ no, rol: u.role, kimlik });
  }
  return hesaplar;
}

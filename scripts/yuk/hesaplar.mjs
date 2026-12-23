// T2 yük testi: yük kurumundaki her hesabın giriş numarası, rolü ve kendi
// kimlikleri (üyelik, kurum, şube, öğrenci, veli, sınıf).
//
// İki yerde kullanılır:
//   - `istek-katalogu.mjs` kaydı alan hesabın kimliklerini bununla bilir.
//   - k6 her sanal kullanıcıya bir hesap verir ve kaydedilen istekleri o
//     hesabın kimlikleriyle tekrarlar (`supabase/perf/yuk/yerine.js`).
//
// Şifre dosyaya yazılmaz; k6 onu ortamdan (ORBIT_YEREL_SIFRE) alır. Dosya
// git dışıdır (sunucuda sonuç klasöründe durur).
//
// Kullanım: node scripts/yuk/hesaplar.mjs <cikti.json>
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { API_URL, cagir, kullanicilar, servis } from "../yerel/ortak.mjs";
import { hesaplariBirlestir } from "./saf.mjs";

const SAYFA = 1000;

/** PostgREST en çok 1000 satır döndürür; sayfa sayfa hepsini okur. */
async function hepsi(yol) {
  const satirlar = [];
  for (let atla = 0; ; atla += SAYFA) {
    const parca = await cagir(
      yol,
      `${API_URL}/rest/v1/${yol}&limit=${SAYFA}&offset=${atla}`,
      { headers: servis() }
    );
    satirlar.push(...parca);
    if (parca.length < SAYFA) return satirlar;
  }
}

export async function yukHesaplari(kisaAd = "yuk-kurumu") {
  const [org] = await cagir(
    "yük kurumu",
    `${API_URL}/rest/v1/organizations?slug=eq.${kisaAd}&select=id`,
    {
      headers: servis(),
    }
  );
  if (!org)
    throw new Error(
      "yük kurumu yok: önce ORBIT_TOHUM_PROFIL=yuk ile tohumlayın"
    );
  const k = `organization_id=eq.${org.id}`;
  const [
    uyelikler,
    ogrenciler,
    veliler,
    veliBaglari,
    kayitlar,
    dersVerenler,
    kimlikler,
  ] = await Promise.all([
    hepsi(
      `organization_memberships?${k}&status=eq.active&select=id,user_id,role,branch_id&order=created_at`
    ),
    hepsi(
      `students?${k}&archived_at=is.null&select=id,auth_user_id,branch_id&order=student_number`
    ),
    hepsi(
      `guardians?${k}&archived_at=is.null&select=id,auth_user_id&order=created_at`
    ),
    hepsi(
      `student_guardians?${k}&archived_at=is.null&select=student_id,guardian_id&order=created_at`
    ),
    hepsi(
      `class_enrollments?${k}&archived_at=is.null&select=class_id,student_id&order=created_at`
    ),
    hepsi(
      `class_teachers?${k}&archived_at=is.null&select=class_id,membership_id&order=created_at`
    ),
    kullanicilar(),
  ]);
  const numaralar = new Map(
    [...kimlikler.entries()].map(([eposta, id]) => [id, eposta.split("@")[0]])
  );
  return hesaplariBirlestir({
    kurum: org.id,
    uyelikler,
    ogrenciler,
    veliler,
    veliBaglari,
    kayitlar,
    dersVerenler,
    numaralar,
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cikti = process.argv[2] || "temp/yuk-hesaplar.json";
  const hesaplar = await yukHesaplari();
  writeFileSync(cikti, JSON.stringify(hesaplar));
  const say = r => hesaplar.filter(h => h.rol === r).length;
  console.log(
    `[hesaplar] ${hesaplar.length} hesap (öğrenci ${say("student")}, veli ${say("parent")}, öğretmen ${say("teacher")}, yönetici ${say("admin")}) → ${cikti}`
  );
}

# R1b dayanıklılık katmanı — onaylı tasarım (2026-12-13)

Kurum sahibi onayı: "uygun". Kararlar: tarayıcı kopyası = "Evet, sınırlı"; araç = resmî eklenti
(@tanstack/react-query-persist-client + @tanstack/query-async-storage-persister; yeni bağımlılık ONAYLI).

## R1b-1 Son görülen veri tarayıcıda

- IndexedDB (kendi küçük adaptörümüz; idb-keyval EKLENMEZ), anahtar kullanıcıya bağlı (user id).
- maxAge 12 saat. Silinir: çıkış, hareketsizlik oturum kapanışı, hesap değiştirme, şifre değiştirme kilidi; başka kullanıcının kopyası okunmaz, silinir.
- İzin listesi (dehydrate shouldDehydrateQuery): yalnız listelenen sorgu anahtarları. Saklanmaz: imzalı dosya adresleri, YZ, auth/oturum, platform paneli, demo kipi.
- Kesintide ekran son veriyi "Bu bilgi HH:MM itibarıyla; şu an güncellenemiyor" notuyla gösterir.
- 5 MB üstü kopya yazılmaz.
- buster = derleme sürümü (şema değişince eski kopya geçersiz).

## R1b-2 Çift kaydın engellenmesi

- Form ilk denemede satır kimliğini (crypto.randomUUID) üretir, başarıya kadar saklar; yeniden denemede aynı id; 23505 (aynı id) = başarı.
- Önce: ödeme, duyuru, ödev, sınav, mesaj, öğrenci ekleme, yanlış defteri. Yoklama upsert → dokunma. Kalanlar envanterle.
- Çok satırlı/RPC yazmalar (ödeme planı, toplu ekleme) ayrı çözüm.
- Test: birim (zaman aşımı + yazılmış + yeniden bas → tek kayıt) + pgTAP.

## Şimdi değil

Özet tablolar ve okuma hız sınırı → T2/T3 ölçümünden sonra.

## Test/ölçüm

Tarayıcıda kesinti benzetimi; 390/360 px; sonuç "ortam: Supabase Cloud"; sunucu değişince yeniden.

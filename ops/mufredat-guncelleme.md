# Yıllık müfredat güncellemesi

> Ne zaman: her yaz, MEB öğretim programları (LGS dersleri) ve ÖSYM YKS kılavuzu yayımlanınca. Hatırlatıcı: her yıl 1 Temmuz'da açılan "Müfredat güncellemesi <yıl>" issue'su (`.github/workflows/mufredat-hatirlatma.yml`).
> Kim: ajan farkı çıkarır ve göçü yazar; kurum sahibi farkı onaylar ve PR'ı birleştirir.
> Karar: `.ai/DECISION_LOG.md` — "Müfredat ve kapsam" ve "Yeni öğretim yılı: yapay zekâ önerir, yönetici onaylar".

ORBIT'te iki konu listesi vardır:

1. **Ulusal liste** (`curriculum_topics`): YKS (TYT, AYT) ve LGS konuları, alt konu düzeyinde. Bütün kurumlar için aynıdır ve **yalnız göçle** değişir. Bu tarif onu günceller.
2. **Kurumun uyarlaması**: kapsam dışı konular, dönemler, kuruma özel konular. Bunu kurum yöneticisi kendisi yönetir: Yapay Zekâ → "Müfredat ve kapsam" ve "Yeni öğretim yılı". Bu tarifin konusu değildir.

## Kurallar

- **Kod silinmez, anlamı değişmez.** Kalkan konu `retired_year` alır. Yerine gelen konu varsa `replaced_by` ile ona bağlanır. Böylece geçmiş raporlar ve havuz soruları bozulmaz.
- **Yeni konu yeni kod alır.** `SINAV.DERS.ÜNİTE.KONU` biçiminde, ör. `TYT.MAT.08.03`. Var olan bir kodun adını, başka bir konuyu anlatacak biçimde değiştirmek yasaktır. Yalnız yazım düzeltmesi yapılabilir.
- **Yapay zekâ internette aramaz.** Liste veritabanındadır. Güncelleme de bu göçtür.

## Adımlar (ajan)

1. Güncel `main`'den dal aç: `feat/mufredat-<yıl>`.
2. Kaynakları kurum sahibinden iste: MEB programı ve ÖSYM kılavuzu (PDF ya da bağlantı). Kaynak gelmeden liste uydurma.
3. Bugünkü listeyi al:
   `select code, exam, subject, unit, topic from public.curriculum_topics where retired_year is null order by exam, subject, sort;`
4. Farkı çıkar ve tablo olarak kurum sahibine göster. Her satırda sınav, ders, eski ve yeni ad, öneri bulunsun:
   - **yeni konu** → yeni kod;
   - **kalkan konu** → `retired_year = <yıl>`;
   - **adı değişen ya da başka üniteye taşınan konu** → eskisi kalkar, yeni kod açılır, `replaced_by` yeni koda bağlanır.
5. Onay gelince göçü yaz: `supabase/migrations/<zaman>_the_curriculum_is_updated_for_<yıl>.sql`.
   - Başında `-- GERİ ALMA:` bölümü olsun. Geri alma, eklenen kodların `retired_year`'ını doldurur; satır silmez.
   - Yeni konular: `insert into public.curriculum_topics (code, exam, subject, unit, topic, sort, added_year) values ...;`
   - Kalkanlar: `update public.curriculum_topics set retired_year = <yıl>, replaced_by = '<yeni kod>' where code = '<eski kod>';`
     Yeni kod aynı göçte, `update`'ten **önce** eklenmeli; `replaced_by` var olan bir koda bağlanır.
6. pgTAP'te değişiklik gerekmez. Bütün testleri koş, PR aç. PR açıklamasında farkın tablosu bulunsun.

## Birleşince ne olur

- Kalkan konular yöneticinin konu listesinden düşer. Yapay zekâ o konulara soru üretmez.
- Her kurumun **Soru Havuzu**'nda "Konusu değişen sorular" listesi oluşur. Burada yalnız öneri vardır, hiçbir soru kendiliğinden taşınmaz ya da silinmez:
  - yerine konu gelmişse öneri **taşı**,
  - gelmemişse öneri **arşivle**.
- Kurum yöneticisi kendi programını "Yeni öğretim yılı" bölümüne yükleyip kurumuna özel önerileri alabilir: yeni konu, programda yok, kapsamı değişti.
- Hatırlatma issue'sunun "Birleşince" maddesindeki duyuruyu kurumlara ilet ve issue'yu kapat.

# İki adımlı giriş — destek sıfırlaması (C2b, 2026-12-12)

İki adımlı giriş herkes için isteğe bağlıdır (DECISION_LOG "İki adımlı giriş
herkes için isteğe bağlı"). Telefonunu kaybeden ya da doğrulama uygulamasını
silen kişi giremez; kod ekranında destek@orbitk12.com adresine yazması söylenir.
Sıfırlamayı **yalnız platform operatörü** yapar.

## Kimlik teyidi — sıfırlamadan önce

İki adımlı girişin bütün değeri, şifreyi ele geçiren birinin içeri
girememesidir. Sıfırlamayı isteyen kişi o "biri" olabilir. Bu yüzden e-postayı
yazanın sözü yetmez:

1. Kişiden **giriş numarasını** ve **kurumunun adını** isteyin.
2. Panelde (Destek sekmesi) numarayı arayın. Kurum adı ve rol, kişinin
   söylediğiyle uyuşmalı. Uyuşmuyorsa durun.
3. **Kurum yöneticisini kayıtlı telefonundan arayın** ve bu kişinin gerçekten
   sıfırlama istediğini teyit edin. E-postadaki numarayı aramayın; kurumla
   sözleşmedeki ya da daha önce bildiğiniz numarayı arayın.
4. Kişi **kurum yöneticisinin kendisiyse**: kurumun ikinci yöneticisi ya da
   sözleşmeyi imzalayan kişi teyit eder. Kimse yoksa yüz yüze ya da görüntülü
   görüşmeyle teyit edin.

Teyit edilemezse sıfırlamayın; kişiye nedenini yazın.

## Sıfırlama

1. ORBIT paneli → **Destek** → giriş numarası → **Hesabı bul**.
2. "İki adımlı giriş: Açık" görünmeli.
3. **Not** alanına talebin nereden geldiğini ve teyidin nasıl yapıldığını
   yazın. Örnek: _"destek@ talebi 12.12, kurum yöneticisi kayıtlı numaradan
   teyit etti"_. **Kişinin adını, telefonunu, e-postasını yazmayın.**
4. **İki adımlı girişi sıfırla.** İşlem Denetim Kaydı sekmesinde "İki adımlı
   giriş sıfırlandı (destek)" olarak görünür.
5. Kişiye yazın: _"İki adımlı girişiniz sıfırlandı. Giriş numaranız ve
   şifrenizle girebilirsiniz. İsterseniz Ayarlar → Güvenlik'ten yeniden
   açın."_

## Ne yapmaz

- Şifreyi değiştirmez. Şifre de unutulduysa ayrıca şifre sıfırlama yapılır
  (kurtarma e-postası ya da kurum yöneticisi).
- Kişinin açık oturumlarını kapatmaz.
- Kişiye kendiliğinden bildirim göndermez; 5. adım elle yapılır.

## Teknik

`platform_second_factor_lookup` ve `platform_reset_second_factor`
(`20270120000000_orbit_support_resets_a_second_factor.sql`). Yalnız kilitsiz
platform operatörü çağırabilir; operatörün kendisi iki adımlı girişi açtıysa
önce kendi kodunu girmiş olmalı. Önizleme kişinin adını göstermez (operatör
kurum içeriğine erişmez).

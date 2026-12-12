#!/usr/bin/env python3
"""Depodaki dosyaları (Storage) yedeğe alır ya da yedekten geri yükler.

T4 alt işi (2026-12-13, kurum sahibi: "gece yedeğine ekle"). Gece yedeği
2026-10-07'den beri yalnız veritabanını alıyordu; ödev ekleri (4.19), defter
fotoğrafları (4.21) ve sınıf belgeleri (U4b) yedekte yoktu (ALTYAPI.md §c).

Yalnız Python standart kütüphanesi; GitHub koşucusunda ve kurum sahibinin
bilgisayarında kurulum istemez.

    # Gece görevi: liste veritabanından gelir (psql), dosyalar API'den iner.
    python3 ops/yedek/dosyalar.py indir  <liste.tsv> <hedef-klasör>
    # Felakette: yedekteki dosyalar yeni projeye yüklenir.
    python3 ops/yedek/dosyalar.py yukle  <yedek-klasör>

Ortam değişkenleri:
    DEPO_URL        Supabase proje adresi (https://<ref>.supabase.co)
    DEPO_ANAHTARI   Supabase gizli anahtarı (sb_secret_…). Yalnız `apikey`
                    başlığında gider; loga yazılmaz.

liste.tsv satırları: <kova>\t<nesne-adı>\t<dosya-türü>. Yedek klasöründe
dosyalar `<kova>/<nesne-adı>` yolunda durur; `LISTE.tsv` kovayı, adı, boyutu
ve dosya türünü tutar (kovalar yalnız izinli türleri kabul eder; geri
yüklemede tür aynı gitmeli).
"""

import os
import sys
import urllib.error
import urllib.parse
import urllib.request

ZAMAN_ASIMI = 60


def ortam():
    url = os.environ.get("DEPO_URL", "").rstrip("/")
    anahtar = os.environ.get("DEPO_ANAHTARI", "")
    if not url.startswith(("https://", "http://")) or not anahtar:
        sys.exit("DUR: DEPO_URL ve DEPO_ANAHTARI tanımlı olmalı.")
    return url, anahtar


def nesne_adresi(url, kova, ad):
    yol = "/".join(urllib.parse.quote(parca, safe="") for parca in ad.split("/"))
    return f"{url}/storage/v1/object/{urllib.parse.quote(kova, safe='')}/{yol}"


def guvenli_yol(kok, kova, ad):
    """Nesne adı klasörün dışına çıkamasın (../ ya da mutlak yol)."""
    hedef = os.path.normpath(os.path.join(kok, kova, ad))
    if not hedef.startswith(os.path.normpath(kok) + os.sep):
        sys.exit(f"DUR: geçersiz nesne adı: {kova}/{ad}")
    return hedef


def satirlar(liste):
    with open(liste, encoding="utf-8") as dosya:
        for satir in dosya:
            satir = satir.rstrip("\n")
            if not satir:
                continue
            parcalar = satir.split("\t")
            if len(parcalar) != 3 or not parcalar[0] or not parcalar[1]:
                sys.exit("DUR: liste satırı bozuk.")
            kova, ad, tur = parcalar
            yield kova, ad, tur or "application/octet-stream"


def indir(liste, kok):
    url, anahtar = ortam()
    os.makedirs(kok, exist_ok=True)
    kayit = []
    for kova, ad, tur in satirlar(liste):
        hedef = guvenli_yol(kok, kova, ad)
        os.makedirs(os.path.dirname(hedef), exist_ok=True)
        istek = urllib.request.Request(
            nesne_adresi(url, kova, ad), headers={"apikey": anahtar}
        )
        try:
            with urllib.request.urlopen(istek, timeout=ZAMAN_ASIMI) as cevap:
                veri = cevap.read()
        except urllib.error.HTTPError as hata:
            # Yarım yedek "başarılı" görünmesin: tek dosya inmezse görev düşer.
            sys.exit(f"DUR: {kova} kovasından bir dosya inmedi (HTTP {hata.code}).")
        with open(hedef, "wb") as dosya:
            dosya.write(veri)
        kayit.append(f"{kova}\t{ad}\t{len(veri)}\t{tur}")
    with open(os.path.join(kok, "LISTE.tsv"), "w", encoding="utf-8") as dosya:
        dosya.write("\n".join(kayit) + ("\n" if kayit else ""))
    toplam = sum(int(s.split("\t")[2]) for s in kayit)
    print(f"Dosyalar: {len(kayit)} dosya, {toplam} bayt")


def yukle(kok):
    url, anahtar = ortam()
    liste = os.path.join(kok, "LISTE.tsv")
    if not os.path.exists(liste):
        sys.exit(f"DUR: {liste} yok; bu yedekte dosya bölümü yok.")
    adet = 0
    with open(liste, encoding="utf-8") as dosya:
        for satir in dosya:
            satir = satir.rstrip("\n")
            if not satir:
                continue
            kova, ad, boyut, tur = satir.split("\t")
            kaynak = guvenli_yol(kok, kova, ad)
            with open(kaynak, "rb") as icerik:
                veri = icerik.read()
            if len(veri) != int(boyut):
                sys.exit(f"DUR: {kova} kovasındaki bir dosyanın boyutu tutmuyor.")
            istek = urllib.request.Request(
                nesne_adresi(url, kova, ad),
                data=veri,
                method="POST",
                headers={
                    "apikey": anahtar,
                    "x-upsert": "true",
                    "Content-Type": tur,
                },
            )
            try:
                with urllib.request.urlopen(istek, timeout=ZAMAN_ASIMI):
                    pass
            except urllib.error.HTTPError as hata:
                sys.exit(
                    f"DUR: {kova} kovasına bir dosya yüklenemedi (HTTP {hata.code}). "
                    "Kova göçle kurulmuş mu? (README, 3. adım)"
                )
            adet += 1
    print(f"Dosyalar geri yüklendi: {adet}")


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "indir":
        indir(sys.argv[2], sys.argv[3])
    elif len(sys.argv) == 3 and sys.argv[1] == "yukle":
        yukle(sys.argv[2])
    else:
        sys.exit(__doc__)

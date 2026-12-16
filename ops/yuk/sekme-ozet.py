#!/usr/bin/env python3
"""T3 sekme taraması özeti: rol × sekme tablosu (`sekme-tarama.sh` çağırır).

Kullanım: python3 ops/yuk/sekme-ozet.py <sonuç klasörü> <tarama adı> <kayit.json>
Her koşu klasörü <ad>-<rol>-<sekme no>-<kişi> adındadır (kos.sh çıktısı).
"""
import csv
import json
import os
import re
import sys

klasor, ad, kayit_yolu = sys.argv[1:4]
kayit = {r["rol"]: r for r in json.load(open(kayit_yolu, encoding="utf-8"))["roller"]}
ROL_ADI = {"student": "Öğrenci", "parent": "Veli", "teacher": "Öğretmen", "admin": "Yönetici"}
desen = re.compile(rf"^{re.escape(ad)}-(student|parent|teacher|admin)-(\d+)-(\d+)$")


def oku(yol, varsayilan=None):
    try:
        with open(yol, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return varsayilan


def pahali(yol):
    """En çok toplam süre harcayan sorgu: fonksiyon/tablo adı ve ortalama ms."""
    try:
        with open(yol, encoding="utf-8") as f:
            satirlar = list(csv.DictReader(f))
    except OSError:
        return "—"
    if not satirlar:
        return "—"
    ust = max(satirlar, key=lambda s: float(s["toplam_ms"] or 0))
    adlar = re.findall(r'"public"\."([a-z_0-9]+)"', ust["sorgu"])
    ad_ = adlar[0] if adlar else ust["sorgu"][:40]
    return f"{ad_} ({float(ust['ortalama_ms']):.0f} ms)"


olcum = {}
for girdi in sorted(os.listdir(klasor)):
    m = desen.match(girdi)
    if not m:
        continue
    rol, no, kisi = m.group(1), int(m.group(2)), int(m.group(3))
    yol = os.path.join(klasor, girdi)
    ozet = oku(os.path.join(yol, "k6-ozet.json"), {}).get("metrics", {})
    sunucu = oku(os.path.join(yol, "sunucu-ozet.json"), {})
    sekme = ozet.get("sekme_suresi", {})
    olcum.setdefault((rol, no), {})[kisi] = {
        "p95": sekme.get("p(95)"),
        "med": sekme.get("med"),
        "acilis": sekme.get("count", 0),
        "hata": ozet.get("hata_orani", {}).get("value"),
        "islemci": sunucu.get("islemci_ort"),
        "pahali": pahali(os.path.join(yol, "pahali-sorgular.csv")),
    }

kisiler = sorted({k for v in olcum.values() for k in v})
az, cok = kisiler[0], kisiler[-1]


def ms(x):
    return "—" if x is None else f"{x:,.0f}".replace(",", ".")


print(f"# Sekme taraması `{ad}`\n")
print(f"Her satır: o rolün yalnız o sekmeyi açan {az} ve {cok} kişisi; ekran p95 = sekmenin bütün "
      "istekleri. Önbellek taklidi yok. İşlemci: sunucu ortalaması (%; 100 = bir çekirdek).\n")
print(f"| Rol | Sekme | İstek | {az} kişi ekran p95 | {cok} kişi ekran p95 | {cok} kişi medyan "
      f"| {cok} kişi hata | {cok} kişi işlemci | En pahalı sorgu ({cok} kişi) |")
print("| --- | ----- | ----- | ---: | ---: | ---: | ---: | ---: | --- |")
sira = sorted(olcum.items(), key=lambda x: -(x[1].get(cok, {}).get("p95") or 0))
for (rol, no), v in sira:
    s = kayit[rol]["sekmeler"][no]
    istek = len([i for i in s["istekler"] if not i["yol"].startswith("/auth/v1/token")])
    a, c = v.get(az, {}), v.get(cok, {})
    hata = "—" if c.get("hata") is None else f"%{100 * c['hata']:.2f}"
    islemci = "—" if c.get("islemci") is None else f"%{c['islemci']:.0f}"
    print(f"| {ROL_ADI[rol]} | {s['ad']} | {istek} | {ms(a.get('p95'))} ms | {ms(c.get('p95'))} ms "
          f"| {ms(c.get('med'))} ms | {hata} | {islemci} | {c.get('pahali', '—')} |")

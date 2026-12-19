#!/usr/bin/env python3
"""Merdiven basamağı başına çekirdek doluluğu (T3, 2026-12-19).

Girdi: bir merdiven koşusunun klasörü (k6.csv.gz) ve yanındaki
`<ad>-cekirdek.csv` (ops/yuk/cekirdek-ornekle.sh). Basamak sınırları k6'nın
`vus` ölçüsünden çıkar; her basamağın ilk 60 sn'si (kullanıcılar girerken)
atılır. Çıktı: basamak başına yığın çekirdeklerinin (0-5) ve k6
çekirdeklerinin (6-7) doluluğu, kullanılan çekirdek sayısı ve kişi başına
çekirdek.

Kullanım: python3 kapasite.py <koşu klasörü> [<cekirdek.csv>]
"""
import csv
import gzip
import sys
from collections import defaultdict

YIGIN = {f"cpu{i}" for i in range(6)}
K6 = {"cpu6", "cpu7"}
ISINMA = 60


def basamaklar(klasor):
    vus = []
    with gzip.open(f"{klasor}/k6.csv.gz", "rt") as f:
        try:
            for satir in csv.DictReader(f):
                if satir["metric_name"] == "vus":
                    vus.append((int(float(satir["timestamp"])), int(float(satir["metric_value"]))))
        except EOFError:
            # k6 öldürülürse (bellek) dosya sonu kesik kalır; okunanla devam.
            print("(k6.csv.gz kesik; okunabilen kısım kullanıldı)", file=sys.stderr)
    vus.sort()
    # Aynı kişi sayısının kesintisiz aralıkları; geçişler (rampa) atlanır.
    aralik = []
    for t, n in vus:
        if aralik and aralik[-1][2] == n and t - aralik[-1][1] <= 5:
            aralik[-1][1] = t
        else:
            aralik.append([t, t, n])
    return [(a, b, n) for a, b, n in aralik if n > 0 and b - a >= 120]


def doluluk(cekirdek_csv):
    ornek = defaultdict(dict)
    with open(cekirdek_csv) as f:
        for s in csv.DictReader(f):
            tik = [int(s[k]) for k in ("user", "nice", "system", "idle", "iowait", "irq", "softirq", "steal")]
            ornek[int(s["zaman"])][s["cekirdek"]] = tik
    return sorted(ornek.items())


def oran(ornekler, a, b, kume):
    icinde = [(t, c) for t, c in ornekler if a <= t <= b]
    if len(icinde) < 2:
        return None
    (_, ilk), (_, son) = icinde[0], icinde[-1]
    toplam = bos = 0
    for cek in kume:
        if cek not in ilk or cek not in son:
            continue
        fark = [y - x for x, y in zip(ilk[cek], son[cek])]
        toplam += sum(fark)
        bos += fark[3] + fark[4]
    return None if toplam == 0 else 1 - bos / toplam


def main():
    klasor = sys.argv[1].rstrip("/")
    cek = sys.argv[2] if len(sys.argv) > 2 else klasor + "-cekirdek.csv"
    ornekler = doluluk(cek)
    print("| Kişi | Yığın doluluğu (6 çekirdek) | Kullanılan çekirdek | Kişi başına çekirdek | k6 doluluğu (2 çekirdek) |")
    print("| ---- | --------------------------- | ------------------- | -------------------- | ------------------------ |")
    for a, b, n in basamaklar(klasor):
        y = oran(ornekler, a + ISINMA, b, YIGIN)
        k = oran(ornekler, a + ISINMA, b, K6)
        if y is None:
            continue
        print(f"| {n} | %{100 * y:.0f} | {6 * y:.2f} | {6 * y / n:.4f} | %{100 * (k or 0):.0f} |")


if __name__ == "__main__":
    main()

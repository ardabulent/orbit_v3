#!/usr/bin/env bash
# Bir SQL dosyasını, verilen roldeki N'inci test hesabının gözüyle koşar.
# Dosyada :'kullanici' ve :'ogrenci' değişkenleri kullanılabilir; işlem dosyanın
# kendi begin/rollback'iyle sınırlıdır (dosya rollback ile bitmeli).
# Kullanım (sunucuda): bash olarak.sh <rol> <dosya.sql> [sıra=0]
set -euo pipefail
KOK=/opt/orbit-yuk; rol="$1"; dosya="$2"; sira="${3:-0}"
k=$(jq -r --arg r "$rol" --argjson i "$sira" '[.[]|select(.rol==$r)][$i].kimlik.kullanici' "$KOK/veri/hesaplar.json")
o=$(jq -r --arg r "$rol" --argjson i "$sira" '[.[]|select(.rol==$r)][$i].kimlik.ogrenci // ""' "$KOK/veri/hesaplar.json")
ek=(); [ -n "${CAGRI:-}" ] && ek=(-v cagri="$CAGRI")
ek+=(-v esik="${ESIK:-0}")
# auto_explain yüklemek süper kullanıcı ister: DB_KULLANICI=supabase_admin
docker exec -i supabase-db psql -U "${DB_KULLANICI:-postgres}" -d postgres -qtA -v ON_ERROR_STOP=1 \
  -v kullanici="$k" -v ogrenci="$o" "${ek[@]}" <"$dosya"

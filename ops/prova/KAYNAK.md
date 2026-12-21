# Kaynak

Bu klasördeki `db/*.sql`, `kapi/*` (Envoy yapılandırması ve giriş betiği), `realtime/docker-entrypoint.sh`
ve `fonksiyonlar/main/` (Edge fonksiyon yönlendiricisi) dosyaları Supabase'in resmî kendi kurulum
paketinden değiştirilmeden alındı: `github.com/supabase/supabase`, `docker/` klasörü, etiket
`self-hosted/v0.8.6` (yük testinin `ops/yuk/kur.sh` ile kurduğu sürüm). Lisans: Apache-2.0.

Güncellerken: aynı etiketin dosyalarıyla karşılaştırılır, imaj sürümleri `docker-compose.prova.yml`'de
ve Dockerfile'larda birlikte değiştirilir.

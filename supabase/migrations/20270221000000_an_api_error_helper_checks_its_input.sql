-- API hata yardımcısı girdisini doğrular (güvenlik taraması guvenlik-3, 2026-12-17).
--
-- `internal_raise_api_error` (20270219000000) PostgREST özel hatası fırlatır:
-- `message` istemciye giden gövde, `detail` HTTP durumu. Invoker olan
-- `save_schedule_template` de çağırdığı için `authenticated`'a açık; dolayısıyla
-- PostgREST onu `/rest/v1/rpc/internal_raise_api_error` olarak da sunar.
--
-- Tarama onu dört rolle boş değerlerle çağırdı: durum `null` oldu, PostgREST
-- geçersiz bir HTTP yanıtı üretti, ağ geçidi 5xx döndü ("upstream connect error
-- or disconnect/reset before headers. reset reason: protocol error"). Veri
-- sızıntısı yok; ama bir kullanıcının sunucuya bozuk yanıt ürettirebilmesi
-- istenmez.
--
-- Düzeltme: girdi doğrulanır. Kod beş karakterli SQLSTATE biçiminde, mesaj
-- 1–500 karakter, durum yalnız 400, 403, 404, 409 ya da 422. Uymayan çağrı
-- özel hata yerine düz `22023` alır (PostgREST: HTTP 400). Altı çağıranın
-- hepsi (P0002 + 404/409) bu kurala uyuyor; davranışları değişmez.

create or replace function public.internal_raise_api_error(
  target_code text,
  target_message text,
  target_status integer
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if target_code is null
     or target_code !~ '^[0-9A-Z]{5}$'
     or target_message is null
     or char_length(target_message) not between 1 and 500
     or target_status is null
     or target_status not in (400, 403, 404, 409, 422) then
    raise exception 'Geçersiz hata çağrısı.' using errcode = '22023';
  end if;

  -- PostgREST özel hatası: `message` istemciye giden gövde, `detail` HTTP
  -- durumu. https://postgrest.org — "Raise errors with HTTP Status Codes".
  raise sqlstate 'PGRST' using
    message = json_build_object(
      'code', target_code, 'message', target_message,
      'details', null, 'hint', null)::text,
    detail = json_build_object(
      'status', target_status, 'headers', json_build_object())::text;
end;
$$;

comment on function public.internal_raise_api_error(text, text, integer) is
  'API fonksiyonlarının beklenen hataları için PostgREST özel hatası: kod ve Türkçe mesaj aynen istemciye, HTTP durumu verilen. Girdi doğrulanır (kod SQLSTATE biçiminde, mesaj 1–500, durum 400/403/404/409/422); uymayan çağrı 22023 (guvenlik-3, 2026-12-17).';

-- GERİ ALMA: 20270219000000'daki gövdeyi (doğrulamasız) yeniden kur.

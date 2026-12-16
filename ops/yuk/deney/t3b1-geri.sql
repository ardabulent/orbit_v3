-- T3b-1'in yeni fonksiyonunu kaldırır (YALNIZ test kurulumu); eski üç tanımı
-- çağıran betik geri koyar.
drop function if exists public.today_lessons_for_classes(uuid, uuid[]);

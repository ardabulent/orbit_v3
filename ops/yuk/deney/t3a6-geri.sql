-- T3a-6 göçünün (20270210000000) tablo kısmını geri alır, YALNIZ test
-- kurulumu: paylar birleştirilir, anahtar (hour, operation)'a döner.
-- report_request_latency'nin eski tanımını çağıran betik geri koyar.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'request_latency_hourly' and column_name = 'shard') then
    create temp table birlesik as
      select hour, operation,
             array[sum(buckets[1]), sum(buckets[2]), sum(buckets[3]),
                   sum(buckets[4]), sum(buckets[5]), sum(buckets[6])]::integer[] as buckets
      from public.request_latency_hourly group by hour, operation;
    delete from public.request_latency_hourly;
    alter table public.request_latency_hourly drop constraint request_latency_hourly_pkey;
    alter table public.request_latency_hourly drop column shard;
    alter table public.request_latency_hourly add constraint request_latency_hourly_pkey primary key (hour, operation);
    insert into public.request_latency_hourly (hour, operation, buckets) select * from birlesik;
    drop table birlesik;
  end if;
end $$;

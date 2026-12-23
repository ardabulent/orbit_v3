# API ağ geçidi: resmî Envoy imajı + paketin yönlendirme dosyaları.
FROM envoyproxy/envoy:v1.39.6
COPY ops/prova/kapi/envoy.yaml /etc/envoy/envoy.yaml
COPY ops/prova/kapi/cds.yaml /etc/envoy/cds.yaml
COPY ops/prova/kapi/lds.template.yaml /etc/envoy/lds.template.yaml
COPY ops/prova/kapi/docker-entrypoint.sh /docker-entrypoint.sh
ENTRYPOINT ["/bin/sh", "/docker-entrypoint.sh"]

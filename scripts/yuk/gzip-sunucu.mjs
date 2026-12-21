// Sıkıştırmalı düz dosya sunucusu (yalnız ölçüm; canlıdaki Cloudflare gibi gzip verir).
// Kullanım: node gzip-sunucu.mjs <derlenmiş-klasör> <kapı>
// Açılışta klasördeki dosyalar listelenir; istek yalnız bu listeden karşılanır,
// adresten gelen değer hiçbir zaman dosya yolu olarak kullanılmaz.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const kok = path.resolve(process.argv[2]);
const port = Number(process.argv[3]);
const tur = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".png": "image/png",
};

// "/assets/a.js" → klasördeki dosyanın içeriği
const dosyalar = new Map();
for (const ad of fs.readdirSync(kok, { recursive: true })) {
  const tam = path.join(kok, ad);
  if (fs.statSync(tam).isFile()) {
    dosyalar.set("/" + ad.split(path.sep).join("/"), {
      govde: fs.readFileSync(tam),
      ext: path.extname(tam),
    });
  }
}
const giris = dosyalar.get("/index.html");

http
  .createServer((q, r) => {
    const anahtar = decodeURIComponent(q.url.split("?")[0]);
    // Listede olmayan her yol (uygulama içi sayfa adresleri dahil) index.html'e düşer.
    const { govde, ext } = dosyalar.get(anahtar) ?? giris;
    const sik =
      /gzip/.test(q.headers["accept-encoding"] || "") && !/woff2|png/.test(ext);
    r.writeHead(200, {
      "Content-Type": tur[ext] || "application/octet-stream",
      ...(sik ? { "Content-Encoding": "gzip" } : {}),
    });
    r.end(sik ? zlib.gzipSync(govde, { level: 6 }) : govde);
  })
  .listen(port, "127.0.0.1");

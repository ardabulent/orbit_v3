// Sıkıştırmalı düz dosya sunucusu (yalnız ölçüm; canlıdaki Cloudflare gibi gzip verir).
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
http
  .createServer((q, r) => {
    // Kök dışına çıkan yol ("../") reddedilir: yalnız derlenmiş klasör sunulur.
    let p = path.resolve(kok, "." + decodeURIComponent(q.url.split("?")[0]));
    if (!p.startsWith(kok + path.sep)) {
      r.writeHead(403).end();
      return;
    }
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory())
      p = path.join(kok, "index.html");
    const ext = path.extname(p);
    const govde = fs.readFileSync(p);
    const sik =
      /gzip/.test(q.headers["accept-encoding"] || "") && !/woff2|png/.test(ext);
    r.writeHead(200, {
      "Content-Type": tur[ext] || "application/octet-stream",
      ...(sik ? { "Content-Encoding": "gzip" } : {}),
    });
    r.end(sik ? zlib.gzipSync(govde, { level: 6 }) : govde);
  })
  .listen(port, "127.0.0.1");

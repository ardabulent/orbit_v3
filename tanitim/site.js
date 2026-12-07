// ORBIT tanıtım sayfası (GH7, ikinci sürüm 2026-12-07): ekran vitrininin
// dönmesi ve rol sekmeleri. Dış istek yok, çerez yok, iz sürme yok.
"use strict";

(function () {
  var slaytlar = Array.prototype.slice.call(
    document.querySelectorAll(".slayt")
  );
  var noktalar = Array.prototype.slice.call(
    document.querySelectorAll("#noktalar button")
  );
  var baslik = document.getElementById("vitrin-baslik");
  var durdur = document.getElementById("durdur");
  var azHareket = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var sira = 0;
  var zamanlayici = null;
  var duraklatildi = azHareket;

  function goster(yeni) {
    sira = (yeni + slaytlar.length) % slaytlar.length;
    slaytlar.forEach(function (s, i) {
      s.classList.toggle("aktif", i === sira);
      s.setAttribute("aria-hidden", i === sira ? "false" : "true");
    });
    noktalar.forEach(function (n, i) {
      n.setAttribute("aria-selected", i === sira ? "true" : "false");
    });
    if (baslik) baslik.textContent = slaytlar[sira].getAttribute("data-baslik");
  }

  function baslat() {
    if (zamanlayici || duraklatildi) return;
    zamanlayici = window.setInterval(function () {
      goster(sira + 1);
    }, 5000);
  }

  function dur() {
    if (zamanlayici) window.clearInterval(zamanlayici);
    zamanlayici = null;
  }

  noktalar.forEach(function (n, i) {
    n.addEventListener("click", function () {
      dur();
      goster(i);
      baslat();
    });
  });

  if (durdur) {
    if (duraklatildi) {
      durdur.textContent = "▶";
      durdur.setAttribute("aria-label", "Döndürmeyi başlat");
    }
    durdur.addEventListener("click", function () {
      duraklatildi = !duraklatildi;
      durdur.textContent = duraklatildi ? "▶" : "❚❚";
      durdur.setAttribute(
        "aria-label",
        duraklatildi ? "Döndürmeyi başlat" : "Döndürmeyi durdur"
      );
      if (duraklatildi) dur();
      else baslat();
    });
  }

  if (slaytlar.length) {
    goster(0);
    baslat();
  }

  // Rol sekmeleri
  var sekmeler = Array.prototype.slice.call(
    document.querySelectorAll(".sekmeler [role=tab]")
  );
  sekmeler.forEach(function (sekme) {
    sekme.addEventListener("click", function () {
      sekmeler.forEach(function (s) {
        var secili = s === sekme;
        s.setAttribute("aria-selected", secili ? "true" : "false");
        var panel = document.getElementById(s.getAttribute("aria-controls"));
        if (panel) panel.hidden = !secili;
      });
    });
  });
})();

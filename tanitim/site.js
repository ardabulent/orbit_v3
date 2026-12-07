// ORBIT tanıtım sayfası (GH7, 2026-12-07): ekran vitrini, modül gezgini,
// "dağınık defterler → tek kayıt" toplanması ve rol sekmeleri.
// Dış istek yok, çerez yok, iz sürme yok. "Hareketi azalt" seçiliyse hiçbir
// şey kendiliğinden dönmez.
"use strict";

document.documentElement.classList.add("js");

(function () {
  var azHareket = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function hepsi(secici, kok) {
    return Array.prototype.slice.call(
      (kok || document).querySelectorAll(secici)
    );
  }

  // Başlık çubuğu: sayfanın tepesinde şeffaf, kaydırınca beyaz zemin.
  var menuKap = document.querySelector(".menu-kap");
  if (menuKap) {
    var menuDurum = function () {
      menuKap.classList.toggle("kaydi", window.scrollY > 24);
    };
    window.addEventListener("scroll", menuDurum, { passive: true });
    menuDurum();
  }

  // Giriş metni kelime kelime netleşir (yalnız hareket açıkken).
  var giris = document.querySelector(".kahraman .giris");
  if (giris && !azHareket) {
    var kelimeler = giris.textContent.trim().split(/\s+/);
    giris.textContent = "";
    kelimeler.forEach(function (k, i) {
      var parca = document.createElement("span");
      parca.className = "kelime";
      parca.textContent = k;
      parca.style.animationDelay = 0.35 + i * 0.025 + "s";
      giris.appendChild(parca);
      giris.appendChild(document.createTextNode(" "));
    });
    giris.classList.add("kelimeli");
  }

  // Kendiliğinden ilerleyen sekme grubu: vitrin ve modül gezgini aynı mantık.
  function doner(secenek) {
    var dugmeler = secenek.dugmeler;
    var paneller = secenek.paneller;
    var sira = 0;
    var zamanlayici = null;
    var duraklatildi = azHareket;

    function goster(yeni) {
      sira = (yeni + paneller.length) % paneller.length;
      paneller.forEach(function (p, i) {
        var secili = i === sira;
        p.classList.toggle("aktif", secili);
        if (secenek.gizle) p.hidden = !secili;
        else p.setAttribute("aria-hidden", secili ? "false" : "true");
      });
      dugmeler.forEach(function (d, i) {
        d.setAttribute("aria-selected", i === sira ? "true" : "false");
        d.tabIndex = i === sira ? 0 : -1;
      });
      if (secenek.degisti) secenek.degisti(sira);
    }
    function baslat() {
      if (zamanlayici || duraklatildi) return;
      zamanlayici = window.setInterval(function () {
        goster(sira + 1);
      }, secenek.sure);
    }
    function dur() {
      if (zamanlayici) window.clearInterval(zamanlayici);
      zamanlayici = null;
    }
    dugmeler.forEach(function (d, i) {
      d.addEventListener("click", function () {
        dur();
        goster(i);
        baslat();
      });
    });
    goster(0);
    baslat();
    return {
      duraklat: function (evet) {
        duraklatildi = evet || azHareket;
        if (duraklatildi) dur();
        else baslat();
      },
      durdu: function () {
        return duraklatildi;
      },
    };
  }

  // Vitrin
  var baslik = document.getElementById("vitrin-baslik");
  var slaytlar = hepsi(".slayt");
  if (slaytlar.length) {
    var vitrin = doner({
      dugmeler: hepsi("#noktalar button"),
      paneller: slaytlar,
      sure: 5000,
      degisti: function (i) {
        if (baslik)
          baslik.textContent = slaytlar[i].getAttribute("data-baslik");
      },
    });
    var durdur = document.getElementById("durdur");
    function durdurYaz() {
      var durdu = vitrin.durdu();
      durdur.textContent = durdu ? "▶" : "❚❚";
      durdur.setAttribute(
        "aria-label",
        durdu ? "Döndürmeyi başlat" : "Döndürmeyi durdur"
      );
    }
    if (durdur) {
      durdurYaz();
      durdur.addEventListener("click", function () {
        vitrin.duraklat(!vitrin.durdu());
        durdurYaz();
      });
    }
  }

  // Modül gezgini: ekran görünürken döner, imleç üstündeyken bekler.
  var gezginKok = document.querySelector(".gezgin");
  if (gezginKok) {
    var gezgin = doner({
      dugmeler: hepsi("#gezgin-liste button"),
      paneller: hepsi(".modul"),
      sure: 6000,
      gizle: true,
    });
    var gorunur = false;
    var ustunde = false;
    function gezginDurum() {
      var bekle = !gorunur || ustunde;
      gezgin.duraklat(bekle);
      gezginKok.classList.toggle("durdu", bekle);
    }
    gezginKok.addEventListener("mouseenter", function () {
      ustunde = true;
      gezginDurum();
    });
    gezginKok.addEventListener("mouseleave", function () {
      ustunde = false;
      gezginDurum();
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (girdiler) {
          gorunur = girdiler[0].isIntersecting;
          gezginDurum();
        },
        { threshold: 0.3 }
      ).observe(gezginKok);
    } else {
      gorunur = true;
      gezginDurum();
    }
  }

  // Dağınık defterler ekrana girince tek kayıtta toplanır.
  var toplanma = document.getElementById("toplanma");
  if (toplanma) {
    var kayit = toplanma.querySelector(".kayit");
    var parcalar = hepsi(".parca", toplanma);
    function topla() {
      if (toplanma.classList.contains("toplandi")) return;
      // Geniş ekranda kartlar kaydın ortasına uçar; dar ekranda yerinde solar.
      if (window.innerWidth > 1000 && kayit) {
        var hedef = kayit.getBoundingClientRect();
        var hx = hedef.left + hedef.width / 2;
        var hy = hedef.top + hedef.height / 2;
        parcalar.forEach(function (p, i) {
          var r = p.getBoundingClientRect();
          var dx = hx - (r.left + r.width / 2);
          var dy = hy - (r.top + r.height / 2);
          p.style.transitionDelay = i * 0.08 + "s";
          p.style.transform =
            "translate(" + dx + "px, " + dy + "px) rotate(0deg) scale(0.4)";
        });
      }
      toplanma.classList.add("toplandi");
    }
    if (azHareket || !("IntersectionObserver" in window)) {
      topla();
    } else {
      var gozcu = new IntersectionObserver(
        function (girdiler) {
          if (girdiler[0].isIntersecting) {
            window.setTimeout(topla, 500);
            gozcu.disconnect();
          }
        },
        { threshold: 0.35 }
      );
      gozcu.observe(toplanma);
    }
  }

  // Rol sekmeleri
  var sekmeler = hepsi(".sekmeler [role=tab]");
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

/**
 * ORBIT maskotu (U6, karar 2026-12-05): yüzü olan küçük bir gezegen ve
 * yörüngesinde bir uydu. Özgün çizim; ORBIT sembolünün lacivertinden
 * türetildi. Süs olduğu için ekran okuyucudan gizlidir — erişilebilir adı
 * onu taşıyan düğme verir.
 */
export function OrbitMascot({
  className = "h-10 w-10",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden
      focusable="false"
    >
      <defs>
        <radialGradient id="orbit-mascot-govde" cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#3b5b9a" />
          <stop offset="100%" stopColor="#0b1a3a" />
        </radialGradient>
      </defs>
      {/* Yörüngenin arka yarısı: gezegenin arkasında kalır. */}
      <path
        d="M6 36 C 6 28, 58 20, 58 30"
        fill="none"
        stroke="#7dd3fc"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="32" cy="33" r="19" fill="url(#orbit-mascot-govde)" />
      {/* Yanaklar */}
      <circle cx="21.5" cy="38" r="2.6" fill="#f9a8d4" opacity="0.55" />
      <circle cx="42.5" cy="38" r="2.6" fill="#f9a8d4" opacity="0.55" />
      {/* Gözler */}
      <ellipse cx="25.5" cy="31" rx="3.4" ry="4" fill="#fff" />
      <ellipse cx="38.5" cy="31" rx="3.4" ry="4" fill="#fff" />
      <circle cx="26.2" cy="31.8" r="1.8" fill="#0b1a3a" />
      <circle cx="39.2" cy="31.8" r="1.8" fill="#0b1a3a" />
      <circle cx="26.9" cy="30.8" r="0.6" fill="#fff" />
      <circle cx="39.9" cy="30.8" r="0.6" fill="#fff" />
      {/* Gülümseme */}
      <path
        d="M27.5 39.5 Q 32 43.5 36.5 39.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Yörüngenin ön yarısı ve uydu */}
      <path
        d="M58 30 C 58 40, 6 48, 6 36"
        fill="none"
        stroke="#7dd3fc"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle
        cx="53"
        cy="40.5"
        r="3.6"
        fill="#facc15"
        stroke="#fff"
        strokeWidth="1.2"
      />
    </svg>
  );
}

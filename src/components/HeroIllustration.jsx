export function HeroIllustration() {
  return (
    <div className="hero-stage" aria-hidden="true">
      <svg className="hero-svg" viewBox="0 0 380 198" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="earthGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ba6537" />
            <stop offset="55%" stopColor="#964922" />
            <stop offset="100%" stopColor="#733315" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="380" height="198" rx="14" fill="url(#earthGrad)" />

        <rect
          x="16"
          y="38"
          width="58"
          height="68"
          rx="8"
          fill="rgba(0,0,0,0.16)"
          stroke="rgba(255,246,232,0.5)"
          strokeWidth="1.6"
          strokeDasharray="4 3"
        />
        <text x="45" y="75" fill="#fff5e6" fontSize="9" fontWeight="800" textAnchor="middle">
          DÉPART
        </text>
        <rect
          x="16"
          y="112"
          width="58"
          height="68"
          rx="8"
          fill="rgba(244,193,69,0.16)"
          stroke="#f4c145"
          strokeWidth="1.7"
          strokeDasharray="4 3"
        />
        <text x="45" y="149" fill="#fde58f" fontSize="9" fontWeight="900" textAnchor="middle">
          ★ SORTIE
        </text>

        <g stroke="#fff8ee" strokeWidth="2.6" fill="rgba(255,248,236,0.06)">
          <rect x="84" y="38" width="90" height="71" />
          <rect x="174" y="38" width="90" height="71" />
          <rect x="264" y="38" width="90" height="71" />
          <rect x="84" y="109" width="90" height="71" />
          <rect x="174" y="109" width="90" height="71" />
          <rect x="264" y="109" width="90" height="71" />
        </g>
        <g fill="#fff8ee" fontSize="16" fontWeight="900" opacity="0.9">
          <text x="94" y="58">1</text>
          <text x="184" y="58">2</text>
          <text x="274" y="58">3</text>
          <text x="94" y="129">6</text>
          <text x="184" y="129">5</text>
          <text x="274" y="129">4</text>
        </g>

        <g stroke="#f4c145" strokeWidth="4" strokeLinecap="round">
          <line x1="202" y1="128" x2="236" y2="162" />
          <line x1="236" y1="128" x2="202" y2="162" />
        </g>

        <ellipse cx="222" cy="92" rx="9" ry="5.5" fill="rgba(0,0,0,0.34)" />
        <path
          d="M214 88 Q218 81 225 82 Q231 85 229 90 Q224 95 216 93 Z"
          fill="#dcd0be"
          stroke="#4f3b2b"
          strokeWidth="1.3"
        />

        <ellipse className="svg-hop-shadow" cx="188" cy="103" rx="20" ry="7.5" fill="#1a0902" />

        <g className="svg-hop-kid" transform="translate(188, 60)">
          <path
            d="M-2 13 L-13 18 L-22 9"
            stroke="#532814"
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <ellipse
            cx="-24"
            cy="7"
            rx="6"
            ry="3.5"
            transform="rotate(-48 -24 7)"
            fill="#ffffff"
            stroke="#1e293b"
            strokeWidth="1.3"
          />
          <path
            d="M-7 -2 L-19 -6 L-25 -12"
            stroke="#532814"
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M-9 7 L10 7 L12 18 L2 18 L0 13 L-2 18 L-12 17 Z" fill="#1e293b" />
          <path d="M-10 -8 Q0 -11 11 -7 L10 9 L-9 9 Z" fill="#f4c145" stroke="#24150d" strokeWidth="1.4" />
          <path d="M-9 4 L10 4" stroke="#2aa86b" strokeWidth="2.6" />
          <path
            d="M3 14 L7 25 L6 36"
            stroke="#6B3A22"
            strokeWidth="6.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <ellipse cx="9" cy="38" rx="7" ry="3.8" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
          <path d="M5 37 L14 37" stroke="#e67628" strokeWidth="2" />
          <path
            d="M7 -2 L19 -6 L26 -13"
            stroke="#6B3A22"
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <g transform="translate(1, -20)">
            <circle cx="-1" cy="-4" r="12" fill="#160f0b" />
            <circle cx="-9" cy="-3" r="5.6" fill="#160f0b" />
            <circle cx="7" cy="-5" r="5.8" fill="#160f0b" />
            <circle cx="2" cy="1" r="9.8" fill="#6B3A22" stroke="#2a150b" strokeWidth="1.2" />
            <ellipse cx="6" cy="-0.8" rx="2.1" ry="2.3" fill="#fff" />
            <circle cx="6.8" cy="-0.8" r="1.15" fill="#120b08" />
            <ellipse cx="1.2" cy="-0.8" rx="1.8" ry="2" fill="#fff" />
            <circle cx="1.8" cy="-0.8" r="1.05" fill="#120b08" />
            <path d="M2 4.4 Q5.5 7.6 8.8 4.2" stroke="#fff8f0" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          </g>
        </g>
      </svg>
    </div>
  );
}

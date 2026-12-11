import { Link } from 'react-router';

const LINE = '#c9d2ff';
const W = '#161a2e'; // furniture
const LIT = '#5470ff';

// Drawings sit inside a 172 x 168 room; the floor starts at y = 138
const ROOMS = {
  Electrical: (
    <>
      <path d="M62 0v30" /><path d="M48 30h28l-6 12H54z" fill={W} />
      <path d="M48 36C26 30 14 34 16 40s18 6 34 2M76 36c22-6 34-2 32 4s-18 6-34 2" fill={W} />
      <rect x="126" y="62" width="22" height="30" rx="4" fill={W} /><path d="M137 70v10" />
      <path d="M36 138v-26h60v26" fill={W} /><path d="M52 112V96h28v16" fill={LIT} />
    </>
  ),
  'AC repair': (
    <>
      <rect x="34" y="22" width="104" height="34" rx="8" fill={W} /><path d="M46 46h80M120 32h8" />
      <path d="M58 66c-4 8 4 12 0 20M86 66c-4 8 4 12 0 20M114 66c-4 8 4 12 0 20" fill="none" />
      <path d="M22 138v-40" /><path d="M22 108h128v22H22z" fill={W} /><path d="M30 108V98h34v10M150 130v8" fill={W} />
    </>
  ),
  Painting: (
    <>
      <path d="M0 0h96v30c-10 0-8 22-18 22s-6-14-16-14-6 40-18 40-6-30-18-30-8 12-16 12S0 50 0 50z" fill={LIT} stroke="none" />
      <rect x="86" y="62" width="40" height="16" rx="7" fill={W} /><path d="M126 70h10v18h-30v12" fill="none" /><rect x="101" y="100" width="10" height="20" rx="3" fill={W} />
      <path d="M28 138l14-58 14 58M33 118h18M38 98h8" fill="none" />
      <path d="M138 118h22l-3 20h-16z" fill={LIT} />
    </>
  ),
  Plumbing: (
    <>
      <rect x="48" y="20" width="62" height="48" rx="24" fill={W} />
      <path d="M79 92V80h18v6" fill="none" strokeWidth="5" />
      <path d="M97 90c-3 4-4 6-4 8a4 4 0 008 0c0-2-1-4-4-8z" fill={LIT} />
      <path d="M44 104h74c0 14-16 18-37 18s-37-4-37-18z" fill={W} />
      <path d="M81 122v6c0 6 14 4 14 10M130 138v-46h42" fill="none" strokeWidth="4" />
      <circle cx="130" cy="112" r="7" fill={LIT} />
    </>
  ),
  Carpentry: (
    <>
      <path d="M24 44h86M24 78h86" strokeWidth="4" />
      <path d="M32 44V24h10v20M44 44V28h9v16M55 44l8-18 8 3-7 15" fill={W} />
      <path d="M78 78V62h22v16" fill={LIT} />
      <path d="M122 138V82M122 112h30v26M122 112v26" fill="none" strokeWidth="4" />
      <path d="M30 120h56v8H30zM38 128v10M78 128v10" fill={W} /><path d="M46 112h22v8H46zM68 116h14" fill={W} />
    </>
  ),
  Cleaning: (
    <>
      <rect x="22" y="22" width="56" height="62" rx="4" fill={W} /><path d="M50 22v62M22 53h56" />
      <path d="M124 26L102 118" strokeWidth="4" /><path d="M90 116l26 6-8 16H82z" fill={LIT} />
      <path d="M126 108h30l-4 30h-22z" fill={W} /><path d="M128 108c2-16 24-16 26 0" fill="none" />
      <circle cx="136" cy="92" r="5" fill={W} /><circle cx="148" cy="82" r="3.5" fill={W} />
    </>
  ),
};

// A cut-away home at night. With categories, each room links to providers for that service.
export default function House({ categories = [], className }) {
  const byName = Object.fromEntries(categories.map((c) => [c.name, c._id]));
  return (
    <svg viewBox="0 0 560 500" className={className} stroke={LINE} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"
      role={categories.length ? 'group' : 'img'} aria-label={categories.length ? 'Choose a room to find help' : 'A cut-away drawing of a home'}>
      <defs>
        <radialGradient id="floor-light" cx="0.5" cy="1.1" r="0.95">
          <stop offset="0" stopColor="#4c66ff" />
          <stop offset="0.55" stopColor="#2434c8" stopOpacity="0.45" />
          <stop offset="1" stopColor="#2434c8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="halo">
          <stop offset="0" stopColor="#8ea2ff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#5470ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M382 74V30h54v44" fill={W} /><path d="M382 44h54M392 30v-6h34v6" fill="none" />
      <path d="M8 126L280 16l272 110z" fill="#0d0e13" stroke={LIT} strokeWidth="2.5" />
      <circle cx="280" cy="86" r="42" fill="url(#halo)" stroke="none" />
      <circle cx="280" cy="86" r="15" fill="#dfe5ff" stroke="none" />
      {Object.entries(ROOMS).map(([name, art], i) => {
        const room = (
          <>
            <rect width="172" height="168" fill="#0b0c12" />
            <rect className="glow" width="172" height="168" fill="url(#floor-light)" stroke="none" style={{ animationDelay: `${200 + i * 110}ms` }} />
            <path d="M0 138h172" strokeOpacity="0.45" />
            {art}
            <g className="tag" stroke="none">
              <rect x="32" y="142" width="108" height="22" rx="11" fill="#07080d" />
              <text x="86" y="157" textAnchor="middle" fontSize="13" fontWeight="600" fill="#f2f3f7">{name}</text>
            </g>
          </>
        );
        const move = `translate(${22 + (i % 3) * 172} ${126 + Math.floor(i / 3) * 168})`;
        return (
          <g key={name} transform={move}>
            {byName[name]
              ? <Link to={`/providers?category=${byName[name]}`} className="room" aria-label={`${name} providers`}>{room}</Link>
              : <g className="room">{room}</g>}
          </g>
        );
      })}
      <path d="M194 126v336M366 126v336M22 294h516" fill="none" stroke="#2c3150" strokeWidth="3" />
      <path d="M22 126h516v336H22z" fill="none" stroke="#3a4270" strokeWidth="3" />
      <path d="M4 462h552" stroke={LIT} strokeWidth="3" />
    </svg>
  );
}

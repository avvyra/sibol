// Icon set for the redesign: 24px grid, 2.2px round stroke, drawn in the current
// text color. Icons are decorative; the control around them carries the name.
const PATHS = {
  arrowRight: <path d="M4 12h15M13 6l6 6-6 6" />,
  arrowUp: <path d="M12 20V5M6 11l6-6 6 6" />,
  arrowDown: <path d="M12 4v15M6 13l6 6 6-6" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  back: <path d="M20 12H5M11 6l-6 6 6 6" />,
  book: <path d="M12 7c-2-2-5-2.5-8-2v13c3-.5 6 0 8 2 2-2 5-2.5 8-2V5c-3-.5-6 0-8 2v13" />,
  pencil: <path d="M5 19l1-4.5L16.5 4l3.5 3.5L9.5 18 5 19ZM14 6.5l3.5 3.5" />,
  game: <><rect x="2.5" y="7.5" width="19" height="11" rx="5.5" /><path d="M7.5 11v4M5.5 13h4M16 12h.01M18.5 14.5h.01" /></>,
  person: <><circle cx="12" cy="8" r="3.7" /><path d="M4.5 20c.6-4 3.5-6 7.5-6s6.9 2 7.5 6" /></>,
  people: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 19.5c.8-3.5 3.3-5 6.5-5s5.7 1.5 6.5 5M15.5 5.3a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.3 3.6 4.7" /></>,
  clipboard: <><rect x="5" y="4.5" width="14" height="16" rx="2.5" /><path d="M9 4.5V3h6v1.5M8.5 12l2.5 2.5 4.5-5" /></>,
  soundOn: <><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></>,
  soundOff: <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.8h.01" /></>,
  warning: <><path d="M12 4 21 19.5H3z" /><path d="M12 10v4M12 16.8h.01" /></>,
  bulb: <path d="M9 17h6M10 20.5h4M8.5 14.5C7 13.3 6 11.5 6 9.5a6 6 0 0 1 12 0c0 2-1 3.8-2.5 5z" />,
  hand: <path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8c0 4-2.3 6.5-6 6.5-3 0-4.5-1.5-6-4.5l-1.8-3.3c-.8-1.5 1.2-2.7 2.2-1.4z" />,
  chart: <path d="M4 20h16M7 16v-4M12 16V7M17 16v-6" />,
  repeat: <path d="M19.5 8.5V4M19.5 8.5H15M19 8.5A8 8 0 1 0 20 13" />,
  grid: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
  star: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5l1.4 2.8 3.1.5-2.2 2.2.5 3.1-2.8-1.5-2.8 1.5.5-3.1-2.2-2.2 3.1-.5z" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  sparkle: <path d="M12 3l2.2 6.3L20.5 12l-6.3 2.7L12 21l-2.2-6.3L3.5 12l6.3-2.7z" />,
  wave: <path d="M3 9c3-3 6-3 9 0s6 3 9 0M3 15.5c3-3 6-3 9 0s6 3 9 0" />,
  ear: <><path d="M7 9a5 5 0 0 1 10 0c0 3-2.5 4-3 6.5-.4 2-1.5 4-3.5 4A3 3 0 0 1 7.5 17" /><path d="M9.8 9.5a2.3 2.3 0 0 1 4.5 0c0 1.5-1.5 1.8-1.8 3.3" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
  pause: <><circle cx="12" cy="12" r="9" /><path d="M10 9v6M14 9v6" /></>,
  play: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5z" /></>,
  laptop: <><rect x="5" y="5" width="14" height="10" rx="2" /><path d="M2.5 19h19" /></>,
  steps: <path d="M4 19h4.5v-4.5H13V10h4.5V5.5H21" />,
  flame: <path d="M13 3c1 4-1.5 5.5-3.5 8-.8-.8-1-1.8-1-2.8C6 10.5 5 12.8 5 15a7 7 0 0 0 14 0c0-4-2.5-6-3-9-.8 1-1.5 1.5-3-3z" />,
  cap: <><path d="M2.5 9.5 12 5l9.5 4.5L12 14z" /><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5M21.5 9.5V15" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 4 6 4 9s-1 6-4 9c-3-3-4-6-4-9s1-6 4-9z" /></>,
  trophy: <path d="M7.5 4.5h9V10a4.5 4.5 0 0 1-9 0zM7.5 6.5H4V8a3.5 3.5 0 0 0 3.5 3.5M16.5 6.5H20V8a3.5 3.5 0 0 1-3.5 3.5M12 14.5V18M8.5 20h7" />,
  angle: <><path d="M4 19 16 4.5M4 19h16" /><path d="M9.5 19a5.5 5.5 0 0 0-2-4.2" /></>,
  house: <path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6" />,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="m4 8 8 5.5L20 8" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8M16 7l3 3" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5.5l3.5 2" /></>,
  wifiOff: <path d="M3 9.5a13 13 0 0 1 18 0M6.5 13a8 8 0 0 1 11 0M12 17.5v.2M4 3l16 18" />,
  hash: <path d="M4.5 9h15M4.5 15.5h15M9.5 4.5l-2 15M16.5 4.5l-2 15" />,
}

export default function SbIcon({ name, size = 24, className = '' }) {
  return (
    <svg
      className={`sb-icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

// Simple line icons (inline SVG) in the style of the mock-ups.
// They use `currentColor`, so they take the colour of the text around them.

const svg = (body) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  walk: svg('<circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 3v3M7 11l3-3 3 1 2 3 3 1M11 15l1-5"/>'),
  tactile: svg('<path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z"/><path d="M9 9l6 6M15 9l-6 6"/>'),
  light: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  ),
  info: svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-5M12 8h.01"/>'),
  warning: svg('<path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
  check: svg('<circle cx="12" cy="12" r="10"/><path d="M8 12l3 3 5-6"/>'),
  sync: svg('<path d="M21 12a9 9 0 01-15.5 6.2L3 16M3 12a9 9 0 0115.5-6.2L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>'),
  pin: svg('<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  // Direction arrows for the guidance card (in a circle, like the mock-up).
  left: svg('<circle cx="12" cy="12" r="10"/><path d="M12 8l-4 4 4 4M16 12H8"/>'),
  right: svg('<circle cx="12" cy="12" r="10"/><path d="M12 8l4 4-4 4M8 12h8"/>'),
  ahead: svg('<circle cx="12" cy="12" r="10"/><path d="M8 12l4-4 4 4M12 16V8"/>'),
};

export const icon = (name) => ICONS[name] ?? '';

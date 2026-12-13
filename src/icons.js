const icons = {
  sliders:
    '<path d="M4 6h5m5 0h6M4 12h9m5 0h2M4 18h2m5 0h9"/><circle cx="11.5" cy="6" r="2.1"/><circle cx="15.5" cy="12" r="2.1"/><circle cx="8.5" cy="18" r="2.1"/>',
  camera:
    '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h2l1.6-2h5.8l1.6 2h2A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="12.8" r="4"/>',
  expand:
    '<path d="M9 4H5a1 1 0 0 0-1 1v4m11-5h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4M4 15v4a1 1 0 0 0 1 1h4"/>',
  shrink: '<path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/>',
  eyeOff:
    '<path d="M3 3l18 18M9.6 5.3A12 12 0 0 1 22 12a14 14 0 0 1-3 4M6.7 6.7Q3.6 8.5 2 12q5.5 9.6 15.3 5.3M10 10a3 3 0 0 0 4 4"/>',
  eye: '<path d="M2 12C6 3 18 3 22 12 18 21 6 21 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  center:
    '<circle cx="12" cy="12" r="7.8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  reset: '<path d="M3.5 4v5h5M4 9a8 8 0 1 1 .7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  cloud: '<path d="M6.5 18.5A4.5 4.5 0 0 1 6 9.53a6.2 6.2 0 0 1 12.1 1.02 4 4 0 0 1-.1 7.95z"/>',
  sun: '<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  wind: '<path d="M3 8h8a2.6 2.6 0 1 0-2.6-2.6M2 12h16a2.8 2.8 0 1 0-2.8-2.8M4 16h9a2.5 2.5 0 1 1-2.5 2.5"/>',
  quality: '<rect x="3" y="4" width="18" height="13" rx="2.2"/><path d="M8 20h8m-4-3v3"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  play: '<path d="m7 4 13 8-13 8z" fill="currentColor"/>',
  pause: '<path d="M8.6 6v12m6.8-12v12" stroke-linecap="round" stroke-width="3.6"/>',
}
export function icon(key) {
  return `<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">${icons[key]}</svg>`
}

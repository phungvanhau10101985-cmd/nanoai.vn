/** Icon variants for chrome feature buttons. Engine-wide — not per shop. */

type ChromeGlyphKind = string

export const CHROME_GLYPH_IDS = [
  'home',
  'home-door',
  'home-circle',
  'home-line',
  'home-grid',
  'box',
  'box-open',
  'grid-3',
  'layers',
  'package',
  'menu',
  'menu-square',
  'grid-2',
  'layout',
  'apps',
  'percent',
  'tag',
  'badge-percent',
  'megaphone',
  'spark-sale',
  'heart',
  'heart-line',
  'star',
  'bookmark',
  'heart-plus',
  'cart',
  'cart-simple',
  'bag',
  'basket',
  'cart-check',
  'cart-plus',
  'bag-plus',
  'plus-circle',
  'cart-add',
  'plus-square',
  'buy-bag',
  'buy-bag-check',
  'buy-card',
  'buy-zap',
  'buy-hand',
  'spark',
  'spark-star',
  'wand',
  'sparkle-2',
  'shine',
  'clock',
  'clock-history',
  'eye',
  'history',
  'rotate-ccw',
  'chevron-left',
  'arrow-up',
  'arrow-up-circle',
  'chevrons-up',
  'to-top',
  'arrow-bar-up',
  'clipboard',
  'clipboard-list',
  'list',
  'receipt',
  'file-text',
  'truck-box',
  'truck',
  'map',
  'route',
  'package-check',
  'user',
  'user-circle',
  'users',
  'user-round',
  'id-card',
  'pin',
  'map-pin',
  'home-pin',
  'compass',
  'navigation',
  'wallet',
  'wallet-cards',
  'coins',
  'credit-card',
  'banknote',
  'bell',
  'bell-ring',
  'bell-dot',
  'inbox',
  'mail',
  'shield',
  'shield-check',
  'lock-key',
  'key',
  'shield-alert',
  'download',
  'download-cloud',
  'smartphone',
  'save',
  'app-window',
  'phone',
  'phone-call',
  'mail-open',
  'message',
  'headphones',
  'login',
  'log-in-circle',
  'door-open',
  'key-round',
  'user-plus',
  'info',
  'info-circle',
  'alert-circle',
  'book-open',
  'badge-info',
  'help',
  'help-circle',
  'message-circle',
  'life-buoy',
  'help-square',
  'undo',
  'undo-2',
  'refresh',
  'rotate-left',
  'reply',
  'card',
  'card-front',
  'cards',
  'scan-line',
  'nfc',
  'store',
  'store-2',
  'building',
  'shop',
  'warehouse',
  'image',
  'images',
  'camera-frame',
  'gallery',
  'aperture',
  'ruler',
  'ruler-square',
  'maximize',
  'move',
  'scissors',
  'book',
  'book-marked',
  'newspaper',
  'pen-line',
  'library',
  'lock',
  'lock-closed',
  'eye-off',
  'shield-lock',
  'fingerprint',
  'file',
  'file-check',
  'scroll',
  'gavel',
  'file-stack',
  'pen',
  'pen-square',
  'user-pen',
  'settings',
  'sliders',
  'share',
] as const

export type ChromeGlyphId = (typeof CHROME_GLYPH_IDS)[number]

const PATHS: Record<ChromeGlyphId, string> = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/>',
  'home-door': '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  'home-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12 4-4 4 4"/><path d="M9 12v5h6v-5"/>',
  'home-line': '<path d="M4 11 12 4l8 7"/><path d="M6 10.5V20h12v-9.5"/>',
  'home-grid': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  'box-open': '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/>',
  'grid-3': '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  layers: '<path d="m12 2 9 4.5-9 4.5L3 6.5 12 2z"/><path d="m3 12 9 4.5L21 12"/><path d="m3 17.5 9 4.5 9-4.5"/>',
  package: '<path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.29 7 12 12l8.71-5"/><path d="M12 22V12"/>',
  menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  'menu-square': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10"/><path d="M7 12h10"/><path d="M7 16h10"/>',
  'grid-2': '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
  apps: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  percent: '<path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  tag: '<path d="M12 2H2v10l9.3 9.3a1 1 0 0 0 1.4 0L22 12.7a1 1 0 0 0 0-1.4Z"/><circle cx="7" cy="7" r="1.4"/>',
  'badge-percent': '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m15 9-6 6"/><path d="M9 9h.01"/><path d="M15 15h.01"/>',
  megaphone: '<path d="m3 11 18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  'spark-sale': '<path d="M12 3v4"/><path d="M12 17v4"/><path d="m5 6 2.5 2.5"/><path d="m16.5 15.5 2.5 2.5"/><path d="M3 12h4"/><path d="M17 12h4"/><path d="m5 18 2.5-2.5"/><path d="m16.5 8.5 2.5-2.5"/>',
  heart:
    '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  'heart-line': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  star: '<path d="m12 3 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.8 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8Z"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  'heart-plus':
    '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M12 8v6"/><path d="M9 11h6"/>',
  cart: '<path d="M3 4h2l2.2 11h9.6L19 7H7"/><circle cx="10" cy="19" r="1.5"/><circle cx="16" cy="19" r="1.5"/>',
  'cart-simple': '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  basket: '<path d="m5 8 1.5 11h11L19 8"/><path d="M4 8h16"/><path d="M9 8V5a3 3 0 0 1 6 0v3"/>',
  'cart-check':
    '<path d="M3 4h2l2.2 11h9.6L19 7H7"/><circle cx="10" cy="19" r="1.5"/><circle cx="16" cy="19" r="1.5"/><path d="m9 12 1.5 1.5L14 10"/>',
  'cart-plus':
    '<path d="M3 4h2l2.2 11h9.6L19 7H7"/><circle cx="10" cy="19" r="1.5"/><circle cx="16" cy="19" r="1.5"/><path d="M12 8v6"/><path d="M9 11h6"/>',
  'bag-plus':
    '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M12 10v6"/><path d="M9 13h6"/>',
  'plus-circle': '<circle cx="12" cy="12" r="9"/><path d="M12 8v8"/><path d="M8 12h8"/>',
  'cart-add':
    '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57L21 9H6"/><path d="M12 6v6"/><path d="M9 9h6"/>',
  'plus-square': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8"/><path d="M8 12h8"/>',
  'buy-bag': '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  'buy-bag-check':
    '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="m9 13 2 2 4-4"/>',
  'buy-card': '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  'buy-zap': '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  'buy-hand': '<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L8 15"/>',
  spark:
    '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
  'spark-star': '<path d="m12 3 1.8 4.6L18.5 9 14 12.2 15.2 17 12 14.6 8.8 17 10 12.2 5.5 9l4.7-1.4Z"/>',
  wand: '<path d="m15 4-3 3 7 7 3-3z"/><path d="m8 11-5 5 4 4 5-5"/><path d="M5 5v2"/><path d="M3 6h2"/><path d="M19 17v2"/><path d="M18 18h2"/>',
  'sparkle-2': '<path d="M12 3v3"/><path d="M12 18v3"/><path d="m5 6 2 2"/><path d="m17 16 2 2"/><path d="M3 12h3"/><path d="M18 12h3"/><path d="m5 18 2-2"/><path d="m17 8 2-2"/><circle cx="12" cy="12" r="3"/>',
  shine: '<path d="M12 2v4"/><path d="m4.9 4.9 2.8 2.8"/><path d="M2 12h4"/><path d="m4.9 19.1 2.8-2.8"/><path d="M12 18v4"/><path d="m16.3 16.3 2.8 2.8"/><path d="M18 12h4"/><path d="m16.3 7.7 2.8-2.8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'clock-history': '<circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/><path d="M4 4v5h5"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  'chevron-left': '<path d="M15 19l-7-7 7-7"/>',
  'arrow-up': '<path d="m18 15-6-6-6 6"/>',
  'arrow-up-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12 4-4 4 4"/><path d="M12 16V8"/>',
  'chevrons-up': '<path d="m17 18-5-5-5 5"/><path d="m17 11-5-5-5 5"/>',
  'to-top': '<path d="m18 15-6-6-6 6"/><path d="M6 19h12"/>',
  'arrow-bar-up': '<path d="M12 19V7"/><path d="m7 12 5-5 5 5"/><path d="M5 5h14"/>',
  clipboard: '<rect x="8" y="4" width="8" height="4" rx="1"/><path d="M9 4H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/>',
  'clipboard-list':
    '<rect x="8" y="4" width="8" height="4" rx="1"/><path d="M9 4H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/><path d="M9 12h6"/><path d="M9 16h4"/>',
  list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/>',
  'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  'truck-box':
    '<rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 3v5h-7V8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  truck:
    '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  map: '<path d="M14 18V6a2 2 0 0 0-2-2H4"/><path d="m8 18 8-4 8 4V6l-8 4-8-4z"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M12 19h4.5a3.5 3.5 0 0 0 0-7h-8a3.5 3.5 0 0 1 0-7H12"/>',
  'package-check':
    '<path d="m16.5 9.4-9-5.2"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m9 12 2 2 4-4"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 19c1.5-3 4-4.5 7-4.5s5.5 1.5 7 4.5"/>',
  'user-circle': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.2 18.4A6 6 0 0 1 12 15a6 6 0 0 1 5.8 3.4"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  'user-round': '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
  'id-card': '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8.5" cy="12" r="2"/><path d="M14 10h5"/><path d="M14 14h3"/>',
  pin: '<path d="M12 21s7-4.5 7-11a7 7 0 1 0-14 0c0 6.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  'home-pin': '<path d="M12 21s5-3.4 5-8a5 5 0 1 0-10 0c0 4.6 5 8 5 8z"/><path d="m9.5 10.5 2.5-2 2.5 2"/><path d="M10 10.5V13h4v-2.5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3Z"/>',
  navigation: '<path d="m3 11 19-9-9 19-2-8z"/>',
  wallet: '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 12h.01"/><path d="M2 10h20"/>',
  'wallet-cards': '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M16 15h2"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="M16.7 14h.8v4"/>',
  'credit-card': '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  banknote: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01"/><path d="M18 12h.01"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  'bell-ring':
    '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M4 2c-1.3 1.3-2 3-2 5"/><path d="M20 2c1.3 1.3 2 3 2 5"/>',
  'bell-dot':
    '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><circle cx="18" cy="8" r="2"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>',
  'shield-check': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
  'lock-key': '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/><circle cx="12" cy="16" r="1"/>',
  key: '<path d="m15.5 7.5 2.8 2.8"/><circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/>',
  'shield-alert': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  download: '<path d="M12 3v12"/><path d="m8 11 4 4 4-4"/><path d="M4 21h16"/>',
  'download-cloud': '<path d="M12 13v8"/><path d="m8 17 4 4 4-4"/><path d="M20 16.2A5 5 0 0 0 18 7h-1.3A7 7 0 1 0 4 15.2"/>',
  smartphone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M12 18h.01"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>',
  'app-window': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h.01"/><path d="M11 8h.01"/>',
  phone: '<path d="M6 4h4l2 5-2 1a12 12 0 0 0 6 6l1-2 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-2z"/>',
  'phone-call':
    '<path d="M6 4h4l2 5-2 1a12 12 0 0 0 6 6l1-2 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-2z"/><path d="M15 3c1.7.4 3.2 1.5 4.2 3"/><path d="M15 7c.8.3 1.5.8 2 1.5"/>',
  'mail-open': '<path d="M4 8 12 3l8 5v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><path d="m4 8 8 5 8-5"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  headphones: '<path d="M3 14v3a2 2 0 0 0 2 2h1v-7H5a2 2 0 0 0-2 2z"/><path d="M21 14v3a2 2 0 0 1-2 2h-1v-7h1a2 2 0 0 1 2 2z"/><path d="M4 12a8 8 0 0 1 16 0"/>',
  login: '<path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M21 3v18"/>',
  'log-in-circle': '<circle cx="12" cy="12" r="9"/><path d="m10 8 4 4-4 4"/><path d="M8 12h8"/>',
  'door-open': '<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h20"/><path d="M5 20V6a2 2 0 0 1 2-2h3"/><path d="M9 10h.01"/>',
  'key-round': '<circle cx="8" cy="16" r="5"/><path d="m12.5 11.5 8-8"/><path d="m18 6 2 2"/>',
  'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M16 11h6"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  'info-circle': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  'alert-circle': '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  'book-open': '<path d="M12 7v14"/><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H12v18H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M20 19.5v-15A2.5 2.5 0 0 0 17.5 2H12v18h5.5a2.5 2.5 0 0 0 2.5-2.5z"/>',
  'badge-info': '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  'help-circle': '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  'message-circle': '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
  'life-buoy': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m4.9 4.9 4.2 4.2"/><path d="m14.9 14.9 4.2 4.2"/><path d="m14.9 9.1 4.2-4.2"/><path d="m4.9 19.1 4.2-4.2"/>',
  'help-square': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  undo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  'undo-2': '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.4L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.4L3 16"/><path d="M8 16H3v5"/>',
  'rotate-left': '<path d="M2 12A10 10 0 1 0 6 4.3"/><path d="M2 4v6h6"/>',
  reply: '<path d="m9 17-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  'card-front': '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
  cards: '<rect x="6" y="4" width="16" height="12" rx="2"/><path d="M2 8v10a2 2 0 0 0 2 2h14"/>',
  'scan-line': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  nfc: '<path d="M6 8.3a6.1 6.1 0 0 1 0 7.4"/><path d="M9.5 6.2a9.2 9.2 0 0 1 0 11.6"/><path d="M13 4.2a12.2 12.2 0 0 1 0 15.6"/><circle cx="18" cy="12" r="1.4"/>',
  store:
    '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a3 3 0 0 0-6 0v4"/><path d="M2 7h20"/>',
  'store-2': '<path d="M3 9 7 4h10l4 5"/><path d="M4 9v11h16V9"/><path d="M10 22v-6h4v6"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M8 10h.01"/><path d="M16 10h.01"/><path d="M8 14h.01"/><path d="M16 14h.01"/>',
  shop: '<path d="M3 9h18l-1 11H4Z"/><path d="M5 9V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/>',
  warehouse: '<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  images: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M3 8v11a2 2 0 0 0 2 2h11"/><circle cx="10" cy="11" r="1.5"/><path d="m19 16-3-3-4 4"/>',
  'camera-frame':
    '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  gallery: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 14h18"/>',
  aperture: '<circle cx="12" cy="12" r="9"/><path d="m14.3 19.9-1.5-8.4"/><path d="m4.6 11.4 8.4-1.5"/><path d="m9.7 4.1 1.5 8.4"/><path d="m19.4 12.6-8.4 1.5"/>',
  ruler: '<path d="M21 6H3"/><path d="M18 6v12"/><path d="M6 6v12"/><path d="M3 18h18"/><path d="M10 6v3"/><path d="M14 6v3"/>',
  'ruler-square': '<path d="M21 7V3h-4"/><path d="M3 17v4h4"/><path d="M21 3 3 21"/><path d="M7 3h.01"/><path d="M11 3h.01"/><path d="M15 3h.01"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  move: '<path d="M12 2v20"/><path d="m8 6 4-4 4 4"/><path d="m8 18 4 4 4-4"/><path d="M2 12h20"/><path d="m6 8-4 4 4 4"/><path d="m18 8 4 4-4 4"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88"/><path d="M14.47 14.48 20 20"/><path d="M8.12 8.12 12 12"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  'book-marked': '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M12 6v7l2-1.5L16 13V6"/>',
  newspaper: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
  'pen-line': '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  library: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'lock-closed': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  'eye-off':
    '<path d="M10.7 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-2.2 3.2"/><path d="M6.7 6.7C3.8 8.6 2 12 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1"/><path d="m2 2 20 20"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  'shield-lock': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="M9.5 12V11a2.5 2.5 0 0 1 5 0v1"/><rect x="9" y="12" width="6" height="4" rx="1"/>',
  fingerprint:
    '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 14-9.14"/><path d="M20.92 15c.2-1 .08-2.1 0-3"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.54 19a10 10 0 0 0 .16-2.5"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
  'file-check': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/>',
  scroll: '<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/>',
  gavel: '<path d="m14 13-8.4 8.4a1 1 0 0 1-1.4 0l-1.6-1.6a1 1 0 0 1 0-1.4L11 10"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/>',
  'file-stack': '<path d="M14 2H6a2 2 0 0 0-2 2v11"/><path d="M16 6h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-1"/><path d="M10 6H6"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  'pen-square': '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.4 2.6a2.1 2.1 0 1 1 3 3L12 15l-4 1 1-4Z"/>',
  'user-pen': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19.4 11.6a2.1 2.1 0 1 1 3 3L17 20l-4 1 1-4Z"/>',
  settings:
    '<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1.1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9c.3.6.9 1 1.5 1.1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  sliders: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M2 14h4"/><path d="M10 8h4"/><path d="M18 16h4"/>',
  share:
    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5 15.4 17"/><path d="m8.6 10.5 6.8-3.5"/>',
}

const KIND_GLYPHS: Record<string, readonly ChromeGlyphId[]> = {
  home: ['home', 'home-door', 'home-circle', 'home-line', 'home-grid'],
  back: ['chevron-left', 'undo', 'undo-2', 'reply', 'rotate-ccw'],
  products: ['box', 'box-open', 'grid-3', 'layers', 'package'],
  categories: ['menu', 'menu-square', 'grid-2', 'layout', 'apps'],
  sale: ['percent', 'tag', 'badge-percent', 'megaphone', 'spark-sale'],
  wishlist: ['heart', 'heart-line', 'star', 'bookmark', 'heart-plus'],
  'favorite-product': ['heart', 'heart-line', 'star', 'bookmark', 'heart-plus'],
  'favorites-link': ['heart', 'heart-line', 'star', 'bookmark', 'heart-plus'],
  cart: ['cart', 'cart-simple', 'bag', 'basket', 'cart-check'],
  'add-cart': ['cart-plus', 'bag-plus', 'plus-circle', 'cart-add', 'plus-square'],
  'buy-now': ['buy-bag', 'buy-bag-check', 'buy-card', 'buy-zap', 'buy-hand'],
  'try-on': ['spark', 'spark-star', 'wand', 'sparkle-2', 'shine'],
  'recently-viewed': ['clock', 'clock-history', 'eye', 'history', 'rotate-ccw'],
  topup: ['arrow-up', 'arrow-up-circle', 'chevrons-up', 'to-top', 'arrow-bar-up'],
  orders: ['clipboard', 'clipboard-list', 'list', 'receipt', 'file-text'],
  'orders-link': ['clipboard', 'clipboard-list', 'list', 'receipt', 'file-text'],
  'order-tracking': ['truck-box', 'truck', 'map', 'route', 'package-check'],
  account: ['user', 'user-circle', 'users', 'user-round', 'id-card'],
  addresses: ['pin', 'map-pin', 'home-pin', 'compass', 'navigation'],
  wallet: ['wallet', 'wallet-cards', 'coins', 'credit-card', 'banknote'],
  loyalty: ['star', 'badge-percent', 'users', 'id-card', 'spark-sale'],
  affiliate: ['users', 'user-plus', 'share', 'megaphone', 'coins'],
  'affiliate-bank': ['credit-card', 'banknote', 'wallet', 'coins', 'id-card'],
  notifications: ['bell', 'bell-ring', 'bell-dot', 'inbox', 'mail'],
  security: ['shield', 'shield-check', 'lock-key', 'key', 'shield-alert'],
  'install-app': ['download', 'download-cloud', 'smartphone', 'save', 'app-window'],
  contact: ['phone', 'phone-call', 'mail-open', 'message', 'headphones'],
  login: ['login', 'log-in-circle', 'door-open', 'key-round', 'user-plus'],
  register: ['user-plus', 'login', 'door-open', 'user', 'id-card'],
  logout: ['door-open', 'login', 'log-in-circle', 'key-round', 'user'],
  phone: ['phone', 'phone-call', 'headphones', 'message', 'mail'],
  share: ['share', 'megaphone', 'mail', 'spark-sale', 'spark'],
  coupon: ['percent', 'tag', 'badge-percent', 'wallet', 'coins'],
  'lead-form': ['mail', 'mail-open', 'inbox', 'message', 'file-text'],
  about: ['info', 'info-circle', 'alert-circle', 'book-open', 'badge-info'],
  faq: ['help', 'help-circle', 'message-circle', 'life-buoy', 'help-square'],
  shipping: ['truck', 'truck-box', 'map', 'route', 'package-check'],
  returns: ['undo', 'undo-2', 'refresh', 'rotate-left', 'reply'],
  payment: ['card', 'card-front', 'cards', 'scan-line', 'nfc'],
  stores: ['store', 'store-2', 'building', 'shop', 'warehouse'],
  lookbook: ['image', 'images', 'camera-frame', 'gallery', 'aperture'],
  'size-guide': ['ruler', 'ruler-square', 'maximize', 'move', 'scissors'],
  blog: ['book', 'book-marked', 'newspaper', 'pen-line', 'library'],
  privacy: ['lock', 'lock-closed', 'eye-off', 'shield-lock', 'fingerprint'],
  'how-to-buy': ['cart', 'cart-plus', 'bag', 'file-text', 'help-circle'],
  'brand-origin': ['badge-info', 'shield-check', 'store', 'package', 'info'],
  'reviews-policy': ['star', 'file-check', 'message', 'shield', 'file-text'],
  trust: ['shield-check', 'badge-info', 'lock', 'star', 'shield'],
  company: ['building', 'store', 'id-card', 'file-text', 'badge-info'],
  terms: ['file', 'file-check', 'scroll', 'gavel', 'file-stack'],
  'edit-profile': ['pen', 'pen-square', 'user-pen', 'settings', 'sliders'],
}

const CHROME_GLYPH_SET = new Set<string>(CHROME_GLYPH_IDS)

export function isChromeGlyphId(value: unknown): value is ChromeGlyphId {
  return typeof value === 'string' && CHROME_GLYPH_SET.has(value)
}

export function canPickChromeGlyph(kind?: ChromeGlyphKind | null): boolean {
  if (!kind) return false
  return Boolean(KIND_GLYPHS[kind]?.length)
}

export function chromeGlyphsForKind(kind?: ChromeGlyphKind | null): readonly ChromeGlyphId[] {
  if (!kind) return []
  return KIND_GLYPHS[kind] || []
}

export function defaultChromeGlyph(kind?: string | null): ChromeGlyphId | '' {
  return chromeGlyphsForKind(kind)[0] || ''
}

export function normalizeChromeGlyph(kind: string | null | undefined, raw: unknown): ChromeGlyphId | '' {
  const list = chromeGlyphsForKind(kind)
  if (!list.length) return ''
  if (typeof raw === 'string' && list.includes(raw as ChromeGlyphId)) return raw as ChromeGlyphId
  return list[0]
}

/**
 * `3 .5` in a saved path gets glued to `3.5` (the space before a dot-number disappears).
 * The heart then looks like a pin and the try-on spark like a broken hook.
 * A comma is the same SVG separator and survives that glue.
 */
function shieldSvgPathSeparators(markup: string): string {
  return markup.replace(/(\d) (\.\d)/g, '$1,$2')
}

export function chromeGlyphPath(id: ChromeGlyphId): string {
  return shieldSvgPathSeparators(PATHS[id])
}

export function chromeGlyphSvg(id: ChromeGlyphId | '', className = 'pw-shop-nav-icon'): string {
  if (!id || !PATHS[id]) return ''
  return `<svg class="${className}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${chromeGlyphPath(id)}</svg>`
}

/**
 * Saved chrome icons keep `data-pw-chrome-glyph` but the path `d` can be glued.
 * Put the catalog outline back inside that button's icon svg. Idempotent.
 */
export function repairChromeGlyphPathsInHtml(html: string): string {
  if (!html || !html.includes('data-pw-chrome-glyph=')) return html
  return html.replace(
    /data-pw-chrome-glyph=(["'])([a-z0-9-]+)\1([\s\S]{0,1600}?)(<svg\b[^>]*\bpw-shop-nav-icon\b[^>]*>)([\s\S]*?)(<\/svg>)/gi,
    (full, quote: string, id: string, between: string, open: string, inner: string, close: string) => {
      if (/data-pw-chrome-glyph=/.test(between)) return full
      if (!PATHS[id as ChromeGlyphId]) return full
      const canonical = chromeGlyphPath(id as ChromeGlyphId)
      if (inner === canonical) return full
      return `data-pw-chrome-glyph=${quote}${id}${quote}${between}${open}${canonical}${close}`
    },
  )
}

/** JS object literal for the visual-editor iframe script. */
export function chromeGlyphCatalogJs(): string {
  const paths: Record<string, string> = {}
  for (const id of CHROME_GLYPH_IDS) paths[id] = chromeGlyphPath(id)
  return JSON.stringify({
    paths,
    kinds: KIND_GLYPHS,
  })
}

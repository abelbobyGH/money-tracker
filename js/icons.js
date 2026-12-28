// One-colour line icons on a 24-unit grid.

const PATHS = {
  // interface
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  chart: '<path d="M5 20v-7M12 20V5M19 20V10"/>',
  gauge: '<path d="M4.500 18a8.500 8.500 0 1 1 15 0M12 15l4-5"/>',
  palette: '<path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.600 0 2-1 1.600-2.200-.5-1.500.3-2.800 1.900-2.800h2c1.900 0 3-1.300 3-3.300 0-4.900-3.800-8.700-8.500-8.700z"/><path d="M7.500 12h.01M10 7.800h.01M14.800 7.800h.01" stroke-width="2.500"/>',
  eye: '<path d="M3 12c2.500-4 5.500-6 9-6s6.500 2 9 6c-2.500 4-5.500 6-9 6s-6.500-2-9-6z"/><circle cx="12" cy="12" r="2.500"/>',
  shut: '<path d="M3 12c2.500-4 5.500-6 9-6s6.500 2 9 6c-2.500 4-5.500 6-9 6s-6.500-2-9-6zM5 4.500l14 15"/>',
  receipt: '<path d="M6 3.500h12V20.500l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500-2 1.500zM9.500 8h5M9.500 12h5"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.500"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  erase: '<path d="M9 6h11v12H9l-6-6zM12.500 10l4 4M16.500 10l-4 4"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  down: '<path d="M6 9.500l6 6 6-6"/>',
  target: '<circle cx="11" cy="13" r="8"/><circle cx="11" cy="13" r="3.500"/><path d="M11 13l7-7M18 6V3l-3 3v3h3l3-3h-3"/>',
  tag: '<path d="M12.500 4H20v7.500L11.500 20 4 12.500zM16 8h.01"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  more: '<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z"/>',
  repeat: '<path d="M5 11V9.500A2.500 2.500 0 0 1 7.500 7H19M16 4l3 3-3 3M19 13v1.500a2.500 2.500 0 0 1-2.500 2.500H5M8 20l-3-3 3-3"/>',
  flag: '<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>',
  bank: '<path d="M4 9.500L12 4l8 5.500zM6 10v7M10 10v7M14 10v7M18 10v7M4 20h16"/>',
  load: '<path d="M12 4v10M8 10l4 4 4-4M5 17v3h14v-3"/>',
  guide: '<path d="M12 3v18M12 4.500h6l2.500 2.250L18 9h-6M12 11H6l-2.500 2.250L6 15.500h6"/>',
  star: '<path d="M12 4l2.400 5.200 5.600.7-4.100 3.900 1.100 5.600L12 16.600 7 19.400l1.100-5.600L4 9.900l5.600-.7z"/>',
  pencil: '<path d="M5 19l1-4L16 5l3 3L9 18zM13.500 7.500l3 3"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',

  // categories
  food: '<path d="M3 11h18a9 9 0 0 1-6 8.500H9A9 9 0 0 1 3 11zM9 7.500c0-1.500 1-1.500 1-3M14 7.500c0-1.500 1-1.500 1-3"/>',
  basket: '<path d="M4 10h16l-2 10H6zM8 10l3-6M16 10l-3-6"/>',
  bus: '<path d="M5 5h14a1 1 0 0 1 1 1v11H4V6a1 1 0 0 1 1-1zM4 12h16M7 17v2.500M17 17v2.500M8 14.500h.01M16 14.500h.01"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  house: '<path d="M3 12l9-8 9 8M6 10v10h12V10M10 20v-5h4v5"/>',
  bag: '<path d="M5 8h14l1 12H4zM9 11V7a3 3 0 0 1 6 0v4"/>',
  heart: '<path d="M12 20s-8-4.600-8-10.400A4.400 4.400 0 0 1 12 7a4.400 4.400 0 0 1 8 2.600C20 15.400 12 20 12 20z"/>',
  book: '<path d="M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/>',
  ticket: '<path d="M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14 7v2M14 11v2M14 15v2"/>',
  cup: '<path d="M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 9h1.500a2.500 2.500 0 0 1 0 5H17M9 5V3M13 5V3"/>',
  fuel: '<path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M4 20h11M5 11h9M14 12h1.500a1.500 1.500 0 0 1 1.500 1.500V16a1.500 1.500 0 0 0 3 0V9l-3-3"/>',
  plane: '<path d="M3 12l18-8-6 17-4-7zM11 14L21 4"/>',
  phone: '<path d="M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3.500 19a5.500 5.500 0 0 1 11 0M15.500 5.300a3 3 0 0 1 0 5.400M17 14a5.500 5.500 0 0 1 3.500 5"/>',
  work: '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>',
  wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 7l11-3v3M16 13.500h.01"/>',
  gift: '<path d="M5 10h14v10H5zM12 7v13M4 7h16v3H4zM12 7C8 7 7 3 9.500 3S12 7 12 7s0-4 2.500-4S16 7 12 7"/>',
  refund: '<path d="M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9"/>',
  percent: '<path d="M6 18L18 6"/><circle cx="7.500" cy="7.500" r="2"/><circle cx="16.500" cy="16.500" r="2"/>',
  dots: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>',
};

export const CATEGORY_ICONS = [
  'food', 'cup', 'basket', 'bus', 'fuel', 'plane', 'bolt', 'phone', 'house', 'bag', 'heart',
  'book', 'ticket', 'people', 'gift', 'work', 'wallet', 'percent', 'refund', 'dots',
];

export const icon = (name) =>
  `<svg class="icon icon-${name}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name] || PATHS.dots}</svg>`;

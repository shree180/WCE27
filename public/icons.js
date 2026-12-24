// LocalWorks icons, drawn on a 48-unit grid.
// Two materials, like the kitchen: the object is solid, and the part that needs fixing is brass.
//   currentColor = the object · .p = the part · .d = a detail cut into the object
// Movement lives in icons.css: each icon moves the way the real thing fails or works.

const o = {
  tap: `<path d="M8 17h13v9H8a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z"/><path d="M19 17h9a12 12 0 0 1 12 12v3h-9v-2a4 4 0 0 0-4-4h-8Z"/><path d="M14 8h14a2.5 2.5 0 0 1 0 5h-4.500v4h-5v-4H14a2.500 2.500 0 0 1 0-5Z"/><path class="p drip" d="M35.500 34.500c2.200 2.700 3.300 4.500 3.300 6a3.300 3.300 0 0 1-6.600 0c0-1.500 1.100-3.300 3.300-6Z"/>`,
  drain: `<path d="M5 14h38v4a12 12 0 0 1-12 12H17A12 12 0 0 1 5 18Z"/><path d="M20 30h8v4.500a3 3 0 0 0 3 3h9V44h-9.500A9.500 9.500 0 0 1 21 34.500Z"/><path d="M21 5h6v9h-6z"/><circle class="p bub1" cx="17" cy="20" r="3.200"/><circle class="p bub2" cx="25" cy="23.500" r="2.400"/><circle class="p bub3" cx="31" cy="19" r="2"/>`,
  pipe: `<path d="M4 12.500h4.500V29H4a1 1 0 0 1-1-1V13.500a1 1 0 0 1 1-1Z"/><path d="M10.500 15H21a13 13 0 0 1 13 13v9.500H22.500V29A2.500 2.500 0 0 0 20 26.500h-9.500Z"/><path d="M20 39.500h16.500V44a1 1 0 0 1-1 1H21a1 1 0 0 1-1-1Z"/><g class="p spray"><path d="M31.500 13.200 35 6.500a1.700 1.700 0 0 1 3 1.500l-3.600 6.700Z"/><path d="m35.300 17.700 7-3a1.700 1.700 0 0 1 1.300 3.100l-7 3.200Z"/><path d="m36.800 22.900 6.600.7a1.700 1.700 0 0 1-.4 3.400l-6.200-.8Z"/></g>`,
  toilet: `<path d="M8 6h13a2 2 0 0 1 2 2v15H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><path d="M12 25h30a1.500 1.500 0 0 1 1.500 1.700C42.700 33 38 37 32 37.500L33 44H15l1-8c-2.500-2-4-5.500-4-11Z"/><path class="p flush" d="M11 11h7a1.500 1.500 0 0 1 0 3h-7a1.500 1.500 0 0 1 0-3Z"/>`,
  tapNew: `<path d="M5 38h26a2 2 0 0 1 2 2v3H3v-3a2 2 0 0 1 2-2Z"/><path d="M13 36V17a9.500 9.500 0 0 1 19 0v3h-7v-2.500a2.500 2.500 0 0 0-5 0V36Z"/><path class="p turn" d="M37.500 21.500a6.500 6.500 0 0 1 6 8.900 1 1 0 0 1-1.700.2l-2.600-3.400-3.200.4-1.200 3 2.600 3.500a1 1 0 0 1-.6 1.600 6.500 6.500 0 0 1-1.300.1V44h-4.500v-9.700a6.500 6.500 0 0 1 6.500-12.800Z"/>`,
  socket: `<path fill-rule="evenodd" d="M7 9h34a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4Zm24.500 6.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm-5 9.500a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Zm10 0a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Z"/><g class="p rock"><rect x="8.500" y="15" width="9.500" height="18" rx="2"/></g><path class="d" d="M10.800 28h4.900v2h-4.900z"/>`,
  fanCeiling: `<path d="M22 3h4v13h-4z"/><path d="M18 3h12v3.500a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2Z"/><g class="spin3"><path d="M18 21.500 5 18.500a3 3 0 0 0-3.600 2.900v3.200A3 3 0 0 0 5 27.500l13-3Z"/><path d="m30 21.500 13-3a3 3 0 0 1 3.600 2.900v3.200a3 3 0 0 1-3.600 2.900l-13-3Z"/><path d="M21.500 27h5l2.300 14.500a3 3 0 0 1-3 3.500h-3.600a3 3 0 0 1-3-3.500Z"/></g><circle class="p" cx="24" cy="23" r="6.500"/>`,
  light: `<path d="M22.500 3h3v11h-3z"/><path d="M20 13h8v3.200c7.600 1.500 13.400 7.400 14.800 14.800H5.200C6.600 23.600 12.400 17.700 20 16.200Z"/><path class="p glowbulb" d="M17 33.500h14a7 7 0 0 1-14 0Z"/><g class="p rays"><path d="M9.500 36.500 6 41.800a1.500 1.500 0 1 0 2.500 1.700l3.500-5.300a1.500 1.500 0 1 0-2.500-1.700ZM38.500 36.500l3.500 5.300a1.500 1.500 0 1 1-2.500 1.700L36 38.200a1.500 1.500 0 1 1 2.500-1.700Z"/></g>`,
  fan: `<path fill-rule="evenodd" d="M24 2a18 18 0 1 1 0 36 18 18 0 0 1 0-36Zm0 3.600a14.400 14.400 0 1 0 0 28.800 14.400 14.400 0 0 0 0-28.800Z"/><path d="M21.500 38h5v4H33a2 2 0 0 1 2 2v1H13v-1a2 2 0 0 1 2-2h6.500Z"/><g class="p blades"><path d="M24 18.500c-3.800-2.500-4.300-8-.6-11 4.600-.3 6.800 5.300 3 9.700Z"/><path d="M25.300 20.900c4-2 9 .3 9.700 5-2 4.100-8 3.200-9.900-2.300Z"/><path d="M22.600 20.900c.3 4.500-4.200 7.700-8.600 5.900-2.500-3.800 1.200-8.600 6.900-7.500Z"/></g><circle cx="24" cy="20" r="2.600"/>`,
  bell: `<path fill-rule="evenodd" d="M17 5h14a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Zm7 10.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Z"/><circle class="p press" cx="24" cy="24" r="5.600"/><g class="p waves"><path d="M39.700 15.300a1.500 1.500 0 0 1 2.500-1.600 19 19 0 0 1 0 20.600 1.500 1.500 0 0 1-2.500-1.600 16 16 0 0 0 0-17.400ZM8.300 15.300a1.500 1.500 0 0 0-2.500-1.600 19 19 0 0 0 0 20.600 1.500 1.500 0 0 0 2.500-1.600 16 16 0 0 1 0-17.400Z"/></g>`,
  door: `<path fill-rule="evenodd" d="M10 3h28a2 2 0 0 1 2 2v38h4v3H4v-3h4V5a2 2 0 0 1 2-2Zm2 4v36h24V7Z"/><g class="swing"><path d="M14 9.500h18a1.500 1.500 0 0 1 1.500 1.500v32H14Z"/></g><g class="p"><path d="M12 13h5v6h-5zM12 32h5v6h-5z"/><circle class="knob" cx="29" cy="27" r="2.300"/></g>`,
  cupboard: `<path fill-rule="evenodd" d="M5 5h38a2 2 0 0 1 2 2v32a2 2 0 0 1-2 2v3h-5v-3H10v3H5v-3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm20.500 5v26H40V10Z"/><path class="d" d="M7.500 9.500H9V37H7.500zM21 9.500h1.500V37H21z"/><path class="p" d="M17 20.500h2.500v6H17z"/><g class="p hang"><path fill-rule="evenodd" d="M26.500 11H39a1 1 0 0 1 1 1v22a1 1 0 0 1-1 1H26.500a1 1 0 0 1-1-1V12a1 1 0 0 1 1-1Zm2 9v6H31v-6Z"/></g>`,
  chair: `<path d="M11 3h26a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4v5h-5v-5h-8v5h-5v-5h-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 27h32a2 2 0 0 1 2 2v4H6v-4a2 2 0 0 1 2-2Z"/><path d="M9 35h5.500v10H9z"/><path class="p screwin" d="M33.500 35H39v10h-5.500z"/>`,
  shelf: `<path d="M3 26h42v5.500H3z"/><path d="M9 11.500h7V24H9zM17.500 8H23v16h-5.500zM30 14h9l-1.200 10h-6.600Z"/><path class="p drop" d="M9 33.500h5.500v4.200h3a1.500 1.500 0 0 1 0 3h-3V44a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1ZM33.500 33.500H39V44a1 1 0 0 1-1 1h-3.500a1 1 0 0 1-1-1v-3.300h-3a1.500 1.500 0 0 1 0-3h3Z"/>`,
  signal: `<path fill-rule="evenodd" d="M13 3h22a4 4 0 0 1 4 4v34a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm0 4.500v29h22v-29Zm8 31.500v2.500h6V39Z"/><g class="p"><path d="M16 26h4.500v6H16zM21.800 20.500h4.500V32h-4.500zM27.600 13.500h4.500v5h-4.500zM27.600 27h4.500v5h-4.500z"/></g>`,
  table: `<path d="M4 12h40a2 2 0 0 1 2 2v5H2v-5a2 2 0 0 1 2-2Z"/><path d="M7 21h34v5H7z"/><path d="M7 27h6v17H7z"/><g class="p lean"><path d="M35 28h6l3.600 15-5.800 1.400Z"/></g>`,
};

// Controls are drawn as one 2.25px line, so nobody mistakes an action for an object.
const l = {
  search: `<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/>`,
  check: `<path d="m4.500 12.500 5 5 10-11"/>`, x: `<path d="m6 6 12 12M18 6 6 18"/>`, plus: `<path d="M12 5v14M5 12h14"/>`, minus: `<path d="M5 12h14"/>`,
  back: `<path d="m14.500 5-7 7 7 7"/>`, next: `<path d="m9.500 5 7 7-7 7"/>`, down: `<path d="m5 9.500 7 7 7-7"/>`,
  pin: `<path d="M12 21.500s7-6.200 7-11.700a7 7 0 0 0-14 0c0 5.500 7 11.700 7 11.700Z"/><circle cx="12" cy="9.800" r="2.400"/>`,
  clock: `<circle cx="12" cy="12" r="8.750"/><path class="hand" d="M12 7v5l3.300 2"/>`, day: `<path d="M4 6.500h16v13.500H4zM4 10.500h16M8.500 3.500v4M15.500 3.500v4"/>`,
  chat: `<path d="M4 4.500h16v11.500h-8.500L7 20v-4H4Z"/>`, call: `<path d="M7.700 3.500 10 8.300 7.800 10.200a12.500 12.500 0 0 0 6 6l1.900-2.200 4.800 2.300v3.200a1.500 1.500 0 0 1-1.500 1.500C11 21 3 13 3 5a1.500 1.500 0 0 1 1.500-1.500Z"/>`,
  pause: `<path d="M8.500 5v14M15.500 5v14"/>`, star: `<path d="m12 3.500 2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6-4.400-4.200 6-.8Z"/>`,
  receipt: `<path d="M5.500 3.500h13v17l-2.200-1.600-2.200 1.600-2.100-1.600-2.100 1.600-2.200-1.600-2.200 1.600ZM9 8.500h6M9 12.500h6"/>`, lock: `<path d="M5.500 10.500h13v10h-13zM8.500 10.500V7.500a3.500 3.500 0 0 1 7 0v3"/>`,
  user: `<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.8-4 3.800-6 7.500-6s6.700 2 7.500 6"/>`, menu: `<path d="M4 8h16M4 16h16"/>`, undo: `<path d="M8.500 4.500 4 9l4.500 4.500M4.500 9H14a5.500 5.500 0 0 1 0 11h-4"/>`,
  eye: `<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="3"/>`, eyeOff: `<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM4 20 20 4"/>`,
};
export const icon = (name, size = o[name] ? 48 : 22) => o[name]
  ? `<svg class="ob ob-${name}" viewBox="0 0 48 48" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">${o[name]}</svg>`
  : `<svg class="ln" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${l[name]}</svg>`;

// Every repair in the catalogue has its own object. A repair someone describes themselves gets its trade's.
const pictures = {__proto__: null,
  'Leaking tap': 'tap', 'Blocked drain': 'drain', 'Pipe repair': 'pipe', 'Toilet repair': 'toilet', 'Tap installation': 'tapNew',
  'Switch or socket repair': 'socket', 'Fan installation': 'fanCeiling', 'Light fitting': 'light', 'Fan repair': 'fan', 'Doorbell repair': 'bell',
  'Door repair': 'door', 'Cupboard repair': 'cupboard', 'Furniture assembly': 'chair', 'Shelf installation': 'shelf', 'Furniture repair': 'table',
};
const byTrade = {Plumbing: 'pipe', Electrical: 'socket', Carpentry: 'door'};
export const repairIcon = (task, trade, size) => icon(pictures[task] ?? byTrade[trade] ?? 'door', size);

const paths: Record<string, string> = {
  sound: "M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8M18 4q8 8 0 16",
  mute: "M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6",
  gear: "M9 5l1-3h4l1 3 2 1 3-.4 2 3.6-2.1 2V13l2.1 2-2 3.5-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5L2 15l2-2v-2L2 9l2-3.5 3 .5z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0",
  down: "m6 9 6 6 6-6",
  next: "m9 5 7 7-7 7",
  prev: "m15 5-7 7 7 7",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  pin: "M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M18.5 18.5 20 20M4 20l1.5-1.5M18.5 5.5 20 4",
  flag: "M4 22V4C10-1 14 8 22 3v11c-7 5-12-4-18 1",
  watch: "M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 5V1M9 1h6m4 6 2-2m-9 9 4-4",
  users:
    "M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2M18 4q6 4 0 8m2 3q4 1 3 6",
  tune: "M2 6h5m4 0h11M2 12h12m4 0h4M2 18h3m4 0h13M7 4h4v4H7zm7 6h4v4h-4zM5 16h4v4H5z",
  key: "M2 5h20v14H2z M5 9h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2M5 12h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2M8 15h8",
  check: "m5 12 4 4 10-10",
  close: "M5 5l14 14M5 19 19 5",
  pause: "M8 4v16M16 4v16",
  camera: "M2 6h5l2-3h6l2 3h5v14H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  cloud: "M6 17C0 17 1 9 6 9a6 6 0 0 1 12 0c6 0 6 8 0 8M9 19l-1 2m6-2-1 2",
  moon: "M21 15A10 10 0 0 1 9 3a10 10 0 1 0 12 12",
  full: "M8 3H3v5M16 3h5v5M3 16v5h5m8 0h5v-5",
  shrink: "M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5",
  restart: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
};
export function icon(name: string, size = 21) {
  return `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/>${name === "flag" ? '<path fill="currentColor" stroke="none" d="M4 4q2-1.6 4.5-1v5.5q2.5 0 4.5 1V4q2 .7 4.5.6v5.5q2.5 0 4.5-1.6V14q-2 1.6-4.5 1.6v-5.5q-2 .1-4.5-.6V15q-2.5-.8-4.5-1V8.5Q6 8 4 9.5Z"/>' : ""}</svg>`;
}
export const helmet = `<svg viewBox="0 0 44 44" width="42" height="42" aria-hidden="true"><defs><linearGradient id="silver" x2=".4" y2="1"><stop stop-color="white"/><stop offset=".5" stop-color="#eee"/><stop offset="1" stop-color="#70757e"/></linearGradient></defs><path fill="url(#silver)" d="M5 27C3 4 30 0 37 17l-15 1q-3 1 0 5l6 3 10-1 1 8c-7 4-15 4-31 0Z"/><path fill="#18191a" d="M19 16h18l1 8-12 1-6-3Z"/><path fill="#f32" d="m6 26 11 1 8 3 13-2v3L24 33 7 29ZM8 16l5-5 18 2-9 2z"/><circle cx="18" cy="21" r="2.5" fill="#222"/><path fill="#666" d="m25 18 10-1 1 2-10 2z"/></svg>`;
// A compact hand-drawn alphabet for the three mode titles.
const glyph: Record<string, string> = {
  Q: "M14 0H44Q58 0 58 15V82L63 100H41L40 95H14Q0 95 0 80V15Q0 0 14 0M23 18V77H35V18Z",
  U: "M0 0H23V77H35V0H58V80Q58 95 43 95H15Q0 95 0 80Z",
  I: "M0 0H23V95H0Z",
  C: "M15 0H43Q58 0 58 15V37H35V19H23V76H35V57H58V80Q58 95 43 95H15Q0 95 0 80V15Q0 0 15 0",
  K: "M0 0H23V37L37 0H62L42 45 63 95H37L23 54V95H0Z",
  R: "M0 0H44Q58 0 58 14V38Q58 47 49 49Q58 51 58 60V95H35V59H23V95H0ZM23 18V40H35V18Z",
  A: "M13 0H50L64 95H40L38 78H24L22 95H0ZM26 60H36L31 16Z",
  E: "M0 0H51V19H23V37H47V56H23V76H51V95H0Z",
  T: "M0 0H55V20H39V95H16V20H0Z",
  M: "M0 0H30L37 48 45 0H74V95H54V43L45 95H29L20 43V95H0Z",
  L: "M0 0H23V76H49V95H0Z",
  P: "M0 0H44Q58 0 58 14V51Q58 65 44 65H23V95H0ZM23 18V46H35V18Z",
  Y: "M0 0H24L32 37 41 0H65L43 61V95H20V61Z",
};
export function display(s: string) {
  let x = 0;
  const paths = [...s.toUpperCase()]
    .map((k) => {
      const pos = x;
      x +=
        ((
          {
            I: 23,
            M: 74,
            T: 55,
            L: 49,
            E: 51,
            A: 64,
            Y: 65,
            " ": 17,
          } as Record<string, number>
        )[k] || 58) + 5;
      return k === " "
        ? ""
        : `<path transform="translate(${pos})" d="${glyph[k]}"/>`;
    })
    .join("");
  return `<svg role="img" aria-label="${s}" viewBox="-1 -1 ${x + 16} 102"><g fill="currentColor" fill-rule="evenodd" transform="translate(17 0) skewX(-10)">${paths}</g></svg>`;
}

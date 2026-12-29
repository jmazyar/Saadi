// html.js — small helpers for making HTML, used by every page.
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** A number in the digits of the language, without separators. */
export const num = (n, lang) => (lang === "fa" ? n.toLocaleString("fa", { useGrouping: false }) : String(n));

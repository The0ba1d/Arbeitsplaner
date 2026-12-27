// Einstellungen dieses Geräts. Sie gehören nicht zum Spielstand und wandern deshalb nicht mit in die Cloud.
const KEY = 'ebbe-und-fund-opt';
const start = { lang: '', ton: { alles: 1, musik: 1, effekte: 1, meer: 1 }, tasten: {}, namen: {}, ruetteln: true, umkehren: false, kamera: 1, maus: 1, ego: false, figur: 'ole', erfolge: [] };
let alt = null; try { alt = JSON.parse(localStorage.getItem(KEY)); } catch { /* privat surfen */ }
export const neu = !alt; // erster Start mit dieser Fassung
export const opt = { ...start, ...alt, ton: { ...start.ton, ...alt?.ton }, tasten: { ...alt?.tasten }, namen: { ...alt?.namen }, erfolge: Array.isArray(alt?.erfolge) ? alt.erfolge : [] };
export const merke = () => { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch { /* dann eben nur bis zum Schließen */ } };

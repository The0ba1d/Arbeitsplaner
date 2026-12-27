// Spieldaten: alles, was man zum Balancing anfassen will, steht hier.
import { tx, dez, lang, uebersetzt } from './sprache.js';

export const REGIONS = [
  { id: 'bucht', name: 'Leuchtturmbucht', sub: 'Hier fängt alles an', x: 0, z: 0, r: 62, h: 2.2, amp: 0.7,
    level: 0, cost: 0, sand: '#fae6c6', sand2: '#f2d3a8', fog: '#ffffff' },
  { id: 'watt', name: 'Wattwiesen', sub: 'Priele, Pfützen und Seeglas', x: 0, z: -135, r: 78, h: -3, amp: 0.7,
    level: -5.4, cost: 150, sand: '#e2c7a4', sand2: '#c9a884', fog: '#fff1dc' },
  { id: 'koralle', name: 'Korallengarten', sub: 'Ein Riff auf dem Trockenen', x: 150, z: -180, r: 82, h: -8.5, amp: 1.2,
    level: -11.4, cost: 3500, sand: '#f7cdb6', sand2: '#eeaf9c', fog: '#ffdfe0' },
  { id: 'kelp', name: 'Kelpwald', sub: 'Hoch wie Häuser, weich wie Moos', x: -160, z: -200, r: 85, h: -14.5, amp: 1.7,
    level: -18, cost: 110000, sand: '#a9b07a', sand2: '#7f9566', fog: '#dcf3cf' },
  { id: 'wrack', name: 'Wrackfriedhof', sub: 'Hier schlafen alte Schiffe', x: 15, z: -310, r: 90, h: -22, amp: 1.5,
    level: -25.8, cost: 1.2e7, sand: '#b3a79b', sand2: '#8d8a8d', fog: '#d3dfe8' },
  { id: 'tiefe', name: 'Leuchttiefe', sub: 'Wo das Meer sein Licht versteckt', x: 200, z: -360, r: 95, h: -31, amp: 2.0,
    level: -36.5, cost: 7e8, sand: '#a596cc', sand2: '#8375b4', fog: '#b7a7f0' },
];

export const FULLMOON_COST = 6e10;

// Fundstücke. region = Heimatgebiet, w = Häufigkeit, hp = Zähigkeit
export const ITEMS = [
  { id: 'holz', name: 'Treibholz', region: 0, v: 1, hp: 1, w: 3 },
  { id: 'muschel', name: 'Muschel', viele: 'Muscheln', region: 0, v: 3, hp: 1.4, w: 2 },
  { id: 'glas', name: 'Seeglas', region: 1, v: 8, hp: 2.4, w: 3 },
  { id: 'bernstein', name: 'Bernstein', region: 1, v: 20, hp: 3.4, w: 1.6 },
  { id: 'koralle', name: 'Korallenbruch', region: 2, v: 55, hp: 6, w: 3 },
  { id: 'perle', name: 'Riesenperle', viele: 'Riesenperlen', region: 2, v: 150, hp: 9, w: 1.4 },
  { id: 'kelp', name: 'Kelpknolle', viele: 'Kelpknollen', region: 3, v: 360, hp: 15, w: 3 },
  { id: 'ammonit', name: 'Ammonit', viele: 'Ammoniten', region: 3, v: 950, hp: 21, w: 1.5 },
  { id: 'zahnrad', name: 'Messingrad', viele: 'Messingräder', region: 4, v: 2500, hp: 36, w: 3 },
  { id: 'truhe', name: 'Seemannstruhe', viele: 'Seemannstruhen', region: 4, v: 7000, hp: 52, w: 1.2 },
  { id: 'kristall', name: 'Leuchtkristall', viele: 'Leuchtkristalle', region: 5, v: 17000, hp: 85, w: 3 },
  { id: 'mondstein', name: 'Mondstein', viele: 'Mondsteine', region: 5, v: 50000, hp: 130, w: 1.3 },
  { id: 'gold', name: 'Goldmuschel', region: -1, v: 0, hp: 0.5, w: 0 }, // nur bei Springflut
];
export const IT = Object.fromEntries(ITEMS.map((d, i) => [d.id, i]));
export const GOLD = IT.gold;

export const TOOLS = [
  { id: 'pfoten', name: 'Pfoten', desc: 'Weich, flink, immer dabei.', power: 2.2, radius: 2.4, cost: 0 },
  { id: 'rechen', name: 'Strandrechen', desc: 'Zieht ganze Bahnen durch den Sand.', power: 4.6, radius: 2.8, cost: 45 },
  { id: 'kescher', name: 'Kescher', desc: 'Fischt auch aus Prielen.', power: 10, radius: 3.2, cost: 900 },
  { id: 'sauger', name: 'Strandsauger', desc: 'Saugt alles an, was nicht festgewachsen ist.', power: 24, radius: 3.7, cost: 22000 },
  { id: 'magnet', name: 'Ankermagnet', desc: 'Selbst Truhen kommen freiwillig mit.', power: 58, radius: 4.2, cost: 600000 },
  { id: 'mondsauger', name: 'Mondsog', desc: 'Ein Stück Gezeitenkraft für unterwegs.', power: 150, radius: 4.8, cost: 2.2e7 },
];

export const VEHICLES = [
  { id: 'wagen', name: 'Bollerwagen', desc: 'Zieht sich fast von allein. Mehr Platz, etwas mehr Tempo.', speed: 1.2, cap: 25, radius: 1, power: 1, cost: 220 },
  { id: 'buggy', name: 'Dünenbuggy', desc: 'Dicke Reifen, dicke Ladefläche.', speed: 2.0, cap: 80, radius: 1.1, power: 1.2, cost: 6500 },
  { id: 'gleiter', name: 'Wattgleiter', desc: 'Luftkissen. Fährt über Watt und Wasser.', speed: 2.6, cap: 240, radius: 1.2, power: 1.5, cost: 240000, hover: true },
  { id: 'krabbler', name: 'Krabbler', desc: 'Sechs Beine, zwei Scheren, ein Fahrersitz.', speed: 2.4, cap: 900, radius: 1.4, power: 2.4, cost: 9e6 },
];

export const UPGRADES = [
  { id: 'tasche', name: 'Größerer Rucksack', desc: 'Mehr Platz für Fundstücke', base: 20, mul: 1.55, max: 30, eff: l => 20 * Math.pow(1.21, l) + l * 6, fmt: v => tx('{0} Plätze', Math.floor(v)) },
  { id: 'stiefel', name: 'Gummistiefel', desc: 'Schneller zu Fuß und am Steuer', base: 35, mul: 1.9, max: 12, eff: l => 1 + l * 0.07, fmt: v => tx('+{0} % Tempo', Math.round((v - 1) * 100)) },
  { id: 'kraft', name: 'Kräftige Pfoten', desc: 'Fundstücke lösen sich schneller', base: 30, mul: 1.62, max: 30, eff: l => Math.pow(1.17, l), fmt: v => '×' + dez(v.toFixed(2)) },
  { id: 'weite', name: 'Langer Arm', desc: 'Größerer Sammelkreis', base: 70, mul: 2.3, max: 12, eff: l => 1 + l * 0.04, fmt: v => tx('+{0} % Radius', Math.round((v - 1) * 100)) },
  { id: 'handel', name: 'Handelsgeschick', desc: 'Der Markt zahlt besser', base: 120, mul: 1.95, max: 25, eff: l => 1 + l * 0.12, fmt: v => tx('+{0} % Preis', Math.round((v - 1) * 100)) },
  { id: 'flut', name: 'Reiche Strömung', desc: 'Neues wird schneller angespült', base: 90, mul: 2.1, max: 12, eff: l => 1 + l * 0.2, fmt: v => tx('+{0} % Nachschub', Math.round((v - 1) * 100)) },
  { id: 'band', name: 'Schnelle Bänder', desc: 'Förderbänder laufen flotter', base: 200, mul: 2.2, max: 12, region: 1, eff: l => 1 + l * 0.16, fmt: v => tx('+{0} % Tempo', Math.round((v - 1) * 100)) },
  { id: 'sammler', name: 'Fleißige Sammler', desc: 'Sammler graben mehr aus', base: 350, mul: 1.95, max: 24, region: 1, eff: l => Math.pow(1.18, l), fmt: v => tx('×{0} Ausbeute', dez(v.toFixed(2))) },
];

// Bauteile. Jedes Bauteil ist ein Feld, durch das Ware laufen kann.
export const BUILD = [
  { id: 'belt', name: 'Förderband', desc: 'Ziehen zum Verlegen, kreuzt andere Bänder', cost: 2, mul: 1, region: 0 },
  { id: 'hopper', name: 'Trichter', desc: 'Leert deinen Rucksack aufs Band', cost: 40, mul: 1.5, region: 0 },
  { id: 'collector', name: 'Sammler', desc: 'Gräbt von selbst. Auf Fundstellen dreifach', cost: 220, mul: 1.24, region: 1 },
  { id: 'splitter', name: 'Weiche', desc: 'Verteilt abwechselnd auf alle Bänder', cost: 80, mul: 1.1, region: 1 },
  { id: 'washer', name: 'Waschanlage', desc: 'Sauber verkauft sich besser', cost: 600, mul: 1.7, region: 1, mult: 1.5, flag: 1 },
  { id: 'balloon', name: 'Ballonpost', desc: 'Verkauft vor Ort, zahlt 70 %', cost: 2400, mul: 1.9, region: 2, pay: 0.7 },
  { id: 'polisher', name: 'Polierwerk', desc: 'Bringt alles zum Glänzen', cost: 14000, mul: 1.7, region: 2, mult: 2, flag: 2 },
  { id: 'packer', name: 'Packstation', desc: 'Mit Schleife ist es ein Geschenk', cost: 380000, mul: 1.7, region: 3, mult: 2.5, flag: 4 },
  { id: 'cross', name: 'Kreuzung', desc: 'Entsteht von selbst', cost: 8, mul: 1, region: 0, hidden: true }, // neue Bauteile immer hinten anhängen: Spielstände merken sich die Nummer
];
export const BD = Object.fromEntries(BUILD.map(b => [b.id, b]));
export const COLLECTOR_RATE = 0.45;
export const SPOT_BONUS = 3;

// Besondere Funde: drei pro Gebiet, jeder gibt dauerhaft +4 % auf alle Verkäufe
export const FINDS = [
  { r: 0, name: 'Flaschenpost', text: '„Wer das liest: Die Winde klemmt. Kräftig ziehen, der Mond ist geduldig.“' },
  { r: 0, name: 'Linker Gummistiefel', text: 'Größe 41. Der rechte muss auch irgendwo sein.' },
  { r: 0, name: 'Messingkompass', text: 'Zeigt nicht nach Norden, sondern nach Hause.' },
  { r: 1, name: 'Versteinertes Croissant', text: 'Vielleicht auch eine Schnecke. Museum sagt: Croissant.' },
  { r: 1, name: 'Zweite Flaschenpost', text: '„Je näher der Mond, desto weiter das Meer. So einfach ist das.“' },
  { r: 1, name: 'Seepferdchen-Brosche', text: 'Jemand hat sie sehr vermisst. Jetzt vermisst sie niemand mehr.' },
  { r: 2, name: 'Singende Muschel', text: 'Kann genau ein Lied. Es ist ein gutes Lied.' },
  { r: 2, name: 'Korallenkrone', text: 'Passt nur Krebsen. Und Ottern mit Selbstvertrauen.' },
  { r: 2, name: 'Taucherhelm', text: 'Innen klebt ein Zettel: „Nicht ohne Frühstück tauchen.“' },
  { r: 3, name: 'Moosbedeckte Uhr', text: 'Geht zweimal am Tag richtig, und zwar bei Ebbe.' },
  { r: 3, name: 'Dritte Flaschenpost', text: '„Im Kelp ist es still. Ich glaube, die Pflanzen hören zu.“' },
  { r: 3, name: 'Geschnitzter Otter', text: 'Sieht dir verblüffend ähnlich.' },
  { r: 4, name: 'Schiffsglocke „Henriette“', text: 'Ein Schlag, und alle Möwen drehen sich um.' },
  { r: 4, name: 'Logbuch', text: 'Letzter Eintrag: „Nur kurz angelegt. Schöner Ort. Wir bleiben.“' },
  { r: 4, name: 'Rechter Gummistiefel', text: 'Größe 41. Endlich.' },
  { r: 5, name: 'Glühende Laterne', text: 'Brennt seit hundert Jahren und findet das völlig normal.' },
  { r: 5, name: 'Letzte Flaschenpost', text: '„Du hast es bis hierher geschafft. Schau mal nach oben. Er freut sich.“' },
  { r: 5, name: 'Mondsplitter', text: 'Warm. Und ein kleines bisschen schwerelos.' },
];
export const FIND_BONUS = 0.04;

// Koop: Mantelfarbe je Platz (Grundfarbe, Saum, Lichtkante)
export const COATS = [['#ffc53d', '#f0a41f', '#ffd766'], ['#ff7a66', '#d9503f', '#ffa08f'], ['#35bdb0', '#1d8c89', '#74dccf'], ['#a78bea', '#7c5fc9', '#c9b6fa']];

// Tore zwischen den Gebieten, Index ist das Gebiet dahinter. Geliefert wird Ware aus dem Gebiet davor
export const TORE = [null,
  { name: 'Fluttor', waren: { 0: 40, 1: 25 }, auf: 'Das Fluttor ist offen', sub: 'Die Wattwiesen gehören jetzt zu deinem Strand' },
  { name: 'Dornenkorallen', waren: { 2: 200, 3: 100 }, auf: 'Die Dornen blühen auf', sub: 'Der Weg in den Korallengarten ist frei' },
  { name: 'Kelpvorhang', waren: { 4: 800, 5: 350 }, auf: 'Der Vorhang geht auf', sub: 'Der Weg in den Kelpwald ist frei' },
  { name: 'Schiffsrumpf', waren: { 6: 5000, 7: 2200 }, auf: 'Die Ankerkette ist gerissen', sub: 'Der Weg in den Wrackfriedhof ist frei' },
  { name: 'Nebelwand', waren: { 8: 20000, 9: 8000 }, auf: 'Der Nebel weicht', sub: 'Der Weg in die Leuchttiefe ist frei' },
];

// Ziele. check(s, g) → [ist, soll]
export const QUESTS = [
  { t: 'Sammle Treibholz und Muscheln', d: 'Lauf einfach darüber. Ole macht den Rest.', at: null, reward: 10, c: s => [s.stat.collected, 8] },
  { t: 'Verkaufe am Fischmarkt', d: 'Stell dich vor den Stand mit der gestreiften Markise.', at: 'markt', reward: 10, c: s => [s.stat.sold, 8] },
  { t: 'Kaufe den Strandrechen', d: 'In der Werkstatt unter „Werkzeuge“.', at: 'werkstatt', reward: 15, c: s => [s.tool, 1] },
  { t: 'Hol den Mond ein Stück näher', d: 'An der Mondwinde am Leuchtturm. Das Meer weicht zurück.', at: 'winde', reward: 60, c: s => [s.moon, 1] },
  { t: 'Öffne das Fluttor im Norden', d: 'Bring 40 Treibholz und 25 Muscheln zur Kiste am Tor.', at: 'tor', reward: 120, c: s => [s.tor, 1] },
  { t: 'Baue einen Trichter und ein Band', d: 'Führe das Band zu einer gelben Marktrampe und verkaufe so 20 Stücke.', at: 'rampe', reward: 200, c: s => [s.stat.beltSold, 20] },
  { t: 'Stelle einen Sammler auf eine Fundstelle', d: 'Die Strudel im Sand. Dort gräbt er dreimal so schnell.', at: 'spot', reward: 400, c: (s, g) => [g.countSpotCollectors(), 1] },
  { t: 'Setz dich ans Steuer', d: 'Kaufe ein Fahrzeug und steig ein.', at: 'garage', reward: 300, c: (s, g) => [g.rides().length ? 1 : 0, 1] },
  { t: 'Leg den Korallengarten frei', d: 'Zieh den Mond heran und liefere Seeglas und Bernstein ans Tor.', at: 'winde', reward: 1500, c: s => [s.tor, 2] },
  { t: 'Veredle 50 Stücke', d: 'Bau eine Waschanlage mitten in ein Band.', at: null, reward: 4000, c: s => [s.stat.refined, 50] },
  { t: 'Finde drei besondere Funde', d: 'Achte auf goldenes Glitzern im Sand.', at: null, reward: 5000, c: s => [s.finds.length, 3] },
  { t: 'Leg den Kelpwald frei', d: 'Der Kelpvorhang im Westen öffnet sich für Korallen und Perlen.', at: 'winde', reward: 20000, c: s => [s.tor, 3] },
  { t: 'Verdiene 2.000 Taler pro Sekunde', d: 'Mehr Sammler, mehr Veredelung, schnellere Bänder.', at: null, reward: 100000, c: (s, g) => [Math.floor(g.income()), 2000] },
  { t: 'Leg den Wrackfriedhof frei', d: 'Hinter dem alten Schiffsrumpf ragen schon Masten auf.', at: 'winde', reward: 6e5, c: s => [s.tor, 4] },
  { t: 'Steig in den Krabbler', d: 'Man gewöhnt sich an das Klappern.', at: 'garage', reward: 1.5e6, c: (s, g) => [g.rides().includes('krabbler') ? 1 : 0, 1] },
  { t: 'Leg die Leuchttiefe frei', d: 'Der letzte Vorhang des Meeres ist aus Nebel.', at: 'winde', reward: 5e7, c: s => [s.tor, 5] },
  { t: 'Finde alle 18 besonderen Funde', d: 'Das Fundbuch zeigt, wo noch etwas fehlt.', at: null, reward: 1e9, c: s => [s.finds.length, 18] },
  { t: 'Bring den Großen Vollmond', d: 'Alles beginnt von vorn, nur schöner.', at: 'winde', reward: 0, c: s => [s.pearls, 1] },
];

uebersetzt(REGIONS, 'name', 'sub'); uebersetzt(ITEMS, 'name', 'viele'); for (const l of [TOOLS, VEHICLES, UPGRADES, BUILD]) uebersetzt(l, 'name', 'desc'); uebersetzt(FINDS, 'name', 'text'); uebersetzt(TORE, 'name', 'auf', 'sub'); uebersetzt(QUESTS, 't', 'd');

export function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 10 && n % 1 > 0.05) return dez(n.toFixed(1));
  if (n < 1e5) return Math.floor(n).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
  const u = lang === 'de' ? [[1e15, ' Brd.'], [1e12, ' Bio.'], [1e9, ' Mrd.'], [1e6, ' Mio.'], [1e3, ' Tsd.']] : [[1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (const [k, s] of u) if (n >= k) {
    const v = n / k;
    return dez(v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + s;
  }
}

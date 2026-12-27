// Spielfiguren zur Auswahl. Nur Daten, die Modelle stehen in m-ole.js und m-ole-*.js.
import { uebersetzt } from './sprache.js';

export const FIGUREN = uebersetzt([
  { id: 'ole', name: 'Ole', art: 'Otter', desc: 'Kennt jede Pfütze beim Vornamen und den Südwester nur von unten.' },
  { id: 'fine', name: 'Fine', art: 'Füchsin', desc: 'Hört das Gras wachsen und findet, was darunter liegt.' },
  { id: 'pelle', name: 'Pelle', art: 'Papageitaucher', desc: 'Hat den Koffer gepackt und die Kappe auf. Der Abflug ist morgen.' },
  { id: 'mika', name: 'Mika', art: 'Katze', desc: 'Mag keine nassen Pfoten, aber alles, was aus dem Meer kommt.' },
  { id: 'rosa', name: 'Rosa', art: 'Waschbärin', desc: 'Wirft nichts weg. Irgendwann passt jedes Teil zu irgendwas.' },
  { id: 'knut', name: 'Knut', art: 'Robbe', desc: 'War schon überall und hat unterwegs am liebsten Pause gemacht.' },
], 'art', 'desc');
export const figur = id => FIGUREN.some(f => f.id === id) ? id : 'ole'; // nur bekannte Namen, auch aus dem Netz

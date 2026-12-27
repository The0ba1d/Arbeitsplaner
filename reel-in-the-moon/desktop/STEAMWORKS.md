# Einrichten in Steamworks

Was auf der Steamworks-Seite eingetragen werden muss, sobald das Spiel eine eigene App-ID hat. Die Nummer selbst kommt in `package.json` unter `steamAppId`.

## Name

Deutsch: Ebbe & Fund. Englisch und alle anderen Sprachen: Reel in the Moon.

## Steam Cloud

Das Spiel schreibt selbst über die Cloud-Schnittstelle, Auto-Cloud wird nicht gebraucht. Einzutragen sind nur die Grenzen: 10 MB je Nutzer und 5 Dateien. Benutzt wird eine Datei, `spielstand.json`.

## Steam Input

Vorlage „Gamepad“ wählen. Steam gibt dann jeden Controller und das Steam Deck als Xbox-Controller weiter, und genau den versteht das Spiel (`js/pad.js`).

## Sprachen

Oberfläche: Deutsch und Englisch. Das Spiel übernimmt beim ersten Start die Sprache aus Steam.

## Erfolge

Die API-Namen müssen genau so angelegt werden. Nach der Veröffentlichung nicht mehr ändern. Dazu verlangt Steam je zwei Symbole mit 256 × 256 Pixeln (erreicht und nicht erreicht), die gibt es noch nicht.

| API-Name | Deutsch | Beschreibung | Englisch | Beschreibung |
| --- | --- | --- | --- | --- |
| `SAND_ZWISCHEN_DEN_ZEHEN` | Sand zwischen den Zehen | Sammle 100 Fundstücke. | Sand Between Your Toes | Collect 100 finds. |
| `HAU_RUCK` | Hau ruck! | Zieh den Mond zum ersten Mal heran. | Heave-Ho! | Pull the moon closer for the first time. |
| `TOR_WATT` | Schleuse auf | Öffne das Fluttor. | Open the Floodgate | Open the floodgate. |
| `TOR_KORALLE` | Durch die Blume | Lass die Dornenkorallen aufblühen. | Say It with Flowers | Make the thorn coral bloom. |
| `TOR_KELP` | Vorhang auf | Öffne den Kelpvorhang. | Curtain Up | Open the kelp curtain. |
| `TOR_WRACK` | Alle Mann von Bord | Spreng die Ankerkette am Schiffsrumpf. | All Ashore | Break the anchor chain on the ship's hull. |
| `TOR_TIEFE` | Licht im Nebel | Vertreib die Nebelwand. | Light in the Fog | Drive away the wall of fog. |
| `TOR_SALZ` | Mit einer Prise Salz | Lös das Salzwehr auf. | With a Pinch of Salt | Dissolve the Salt Weir. |
| `TOR_GLUT` | Warme Pfoten | Öffne die Basaltpforte. | Warm Paws | Open the Basalt Gate. |
| `TOR_EIS` | Das Eis ist gebrochen | Schieb den Eisriegel auf. | Breaking the Ice | Push the Ice Bar aside. |
| `TOR_STADT` | Bürgermeister auf Zeit | Öffne das Stadttor. | Acting Mayor | Open the City Gate. |
| `TOR_WAL` | Psst! | Geh zwischen den Walrippen hindurch. | Shh! | Pass between the Whale Ribs. |
| `TOR_MOND` | Am anderen Ende der Leine | Öffne die Mondpforte. | At the Other End of the Line | Open the Moon Gate. |
| `ERSTES_RAD` | Räder statt Pfoten | Kaufe dein erstes Fahrzeug. | Wheels, Not Paws | Buy your first vehicle. |
| `FUHRPARK` | Fuhrpark | Besitze alle vier Fahrzeuge. | Full Fleet | Own all four vehicles. |
| `MONDSOG` | Sog der Gezeiten | Hol dir das beste Werkzeug. | Pull of the Tides | Get the best tool. |
| `LAUFENDES_BAND` | Am laufenden Band | Verkaufe 1.000 Stücke über Förderbänder. | On a Roll | Sell 1,000 pieces by conveyor belt. |
| `FLEISSIGE_HELFER` | Fleißige Helfer | Lass zehn Sammler gleichzeitig graben. | Busy Helpers | Have ten collectors digging at once. |
| `HOCHGLANZ` | Hochglanz | Veredle 1.000 Stücke. | High Gloss | Refine 1,000 pieces. |
| `VON_ALLEM_ETWAS` | Von allem etwas | Sammle jede Ware mindestens einmal. | A Bit of Everything | Collect every kind of goods at least once. |
| `GOLDRAUSCH` | Goldrausch | Sammle 25 Goldmuscheln bei Springflut. | Gold Rush | Collect 25 golden shells during spring tides. |
| `MILLIONAER` | Otter von Welt | Verdiene insgesamt eine Million Taler. | Otter of the World | Earn one million coins in total. |
| `GOLDENE_BAENDER` | Läuft bei dir | Verdiene 10.000 Taler pro Sekunde. | Smooth Running | Earn 10,000 coins per second. |
| `STRANDGUT` | Was ist das denn? | Grabe deinen ersten besonderen Fund aus. | What's This? | Dig up your first special find. |
| `EIN_PAAR` | Endlich ein Paar | Finde beide Gummistiefel, Größe 41. | A Pair at Last | Find both rubber boots, size 41. |
| `MUSEUM` | Reif fürs Museum | Finde alle 36 besonderen Funde. | Museum Piece | Find all 36 special finds. |
| `ZU_ZWEIT` | Pfote in Pfote | Spiele mit mindestens einem Freund. | Paw in Paw | Play with at least one friend. |
| `VIER_OTTER` | Otterbande | Spiele zu viert in einer Welt. | Otter Gang | Play as a group of four in one world. |
| `VOLLMOND` | Großer Vollmond | Lass die Flut alles zurückholen und beginne von vorn. | Great Full Moon | Let the tide take everything back and start over. |

# Ebbe & Fund

Gemütliches 3D-Incremental im Browser. Otter Ole zieht den Mond am Seil näher, das Meer weicht zurück und gibt Gebiet um Gebiet frei. Dort sammelt man Fundstücke, kauft Werkzeuge und Fahrzeuge und baut Förderbänder bis zum Markt.

## Starten

Kein Build nötig, nur ein Webserver (ES-Module laufen nicht über `file://`):

    cd ebbe-und-fund && python3 -m http.server 8000

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/data.js` | Gebiete, Waren, Preise, Ziele. Balancing passiert hier |
| `js/world.js` | Höhenfeld, Fundstellen, feste Orte |
| `js/game.js` | Spielzustand, Sammeln, Förderband-Simulation, Bauen, Figur, Kamera |
| `js/models.js` | Alle 3D-Modelle als Code |
| `js/gfx.js` | Licht, Wasser, Gelände, Himmel, Nachbearbeitung |
| `js/ui.js`, `js/main.js`, `js/audio.js` | Oberfläche, Eingabe und Speichern, Klang |

Der Spielstand liegt in `localStorage` (`ebbe-und-fund-v1`). Neue Bauteile in `BUILD` immer hinten anhängen, weil Spielstände den Index speichern.

`three.js` (MIT) sowie Fredoka und Nunito (OFL) liegen mit Lizenz in `vendor/` und `fonts/`.

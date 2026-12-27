# Ebbe & Fund

Gemütliches 3D-Incremental im Browser. Otter Ole zieht den Mond am Seil näher, das Meer weicht zurück und gibt Gebiet um Gebiet frei. Dort sammelt man Fundstücke, kauft Werkzeuge und Fahrzeuge und baut Förderbänder bis zum Markt.

## Starten

Im Browser, allein: kein Build nötig, nur ein Webserver (ES-Module laufen nicht über `file://`):

    cd ebbe-und-fund && python3 -m http.server 8000

## Zusammen spielen über Steam

Bis zu vier Spieler teilen sich eine Welt, einen Geldbeutel, Werkzeuge und alle Bauten. Jeder hat seinen eigenen Rucksack. Gespeichert wird nur beim Gastgeber.

Steam-Lobbys brauchen die Desktop-Version (Node.js 22 und ein laufender, angemeldeter Steam-Client):

    cd ebbe-und-fund/desktop
    npm install
    npm start                 # direkt spielen
    npm run bauen             # fertige Windows-Version nach desktop/fertig (auch: npm run bauen linux)

Im Spiel „Zusammen spielen“ wählen, Welt öffnen und Freunde über Steam oder mit dem Code einladen.

**App-ID.** In `desktop/package.json` steht `steamAppId: 480`, Valves Test-App „Spacewar“. Damit lässt sich unter Steam-Freunden testen, Steam zeigt dabei „Spacewar“ an. Bei der Test-App muss der Freund das Spiel schon offen haben, wenn er die Einladung annimmt. Für die Veröffentlichung die eigene App-ID aus Steamworks eintragen, neu bauen und `desktop/fertig/…` als Depot hochladen (Startdatei `EbbeUndFund.exe`).

**Ohne Steam testen.** Zwei Fenster desselben Browsers mit `http://localhost:8000/#koop-test` öffnen, eins öffnet die Welt, das andere tritt mit dem Code bei.

**Wie es funktioniert.** Der Gastgeber rechnet die Welt. Gäste bekommen beim Beitritt einen vollständigen Stand und danach nur Ereignisse, jede eigene Änderung ist ein Wunsch an den Gastgeber, den er prüft (`js/net.js`). Neue Aktionen, die den Spielstand ändern, brauchen deshalb einen Befehl in `exec` und, falls sichtbar, ein Ereignis in `apply`. Bei Änderungen am Protokoll `PROTO` erhöhen.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/data.js` | Gebiete, Waren, Preise, Ziele. Balancing passiert hier |
| `js/world.js` | Die eine zusammenhängende Landmasse: Höhenfeld, Küste, weiche Gebietsgrenzen, Fundstellen, feste Orte |
| `js/weg.js` | Wegenetz vom Markt durch alle Gebiete (nur Zierde, bebaubar) |
| `js/game.js` | Spielzustand, Sammeln, Förderband-Simulation, Bauen, Figur, Kamera |
| `js/net.js` | Koop: Gastgeber, Gäste, Übertragung über Steam oder lokal |
| `desktop/` | Desktop-Hülle (Electron) und Verbindung zum Steam-Client |
| `js/models.js` | Sammelpunkt aller 3D-Modelle. Alles ist Code, es gibt keine Modell- oder Bilddateien |
| `js/geo.js`, `js/formen.js`, `js/m-form.js` | Farben, Grundformen, Oberflächenarten `K` |
| `js/m-ole.js`, `js/leben.js`, `js/m-figuren.js` | Ole samt Fell und Bewegung, Tiere, Werkzeuge, Fahrzeuge |
| `js/m-bauten.js`, `js/m-masch.js`, `js/m-fund.js` | Gebäude, Bänder und Maschinen, Fundstücke |
| `js/m-natur.js`, `js/deko.js` | Pflanzen, Steine, Wracks und ihre Verteilung, Priele, Hindernisse |
| `js/gfx.js` | Auflösung und Grafikstufen, Licht, Schatten, Tageslauf, Vorschaubilder |
| `js/knete.js` | Material mit gemalten Oberflächenarten, Schattenfilter, gemeinsame Shader-Werte |
| `js/bild.js` | Nachbearbeitung: Verdeckung, Lichtstrahlen, Tiefenunschärfe, Bloom, Farbstimmung |
| `js/welt.js`, `js/welt-tex.js` | Himmel, Mond, Wolken, Gelände, Wasser und die beim Start gebackenen Muster dafür |
| `js/ui.js`, `js/main.js`, `js/audio.js` | Oberfläche, Eingabe und Speichern, Klang |

Wie das Spiel aussehen soll, steht in `STIL.md`.

## Grafikstufen

| Stufe | Auflösung | Dazu |
| --- | --- | --- |
| Schnell | reduziert | sparsame Modelle, ohne Nachbearbeitung |
| Mittel | mittlere Pixeldichte | Nachbearbeitung |
| Schön | volle Bildschirmauflösung, bis 9 Mio. Bildpunkte | Fell, feine Schatten, Verdeckung, Lichtstrahlen |
| Kino | bis 1,5-fach über der Bildschirmauflösung je Achse, höchstens 16 Mio. Bildpunkte | Schatten mit 8192, dichteres Fell |

Ohne eigene Wahl beginnt das Spiel mit „Schön“ (kleine Bildschirme: „Mittel“) und senkt die Stufe, wenn es ruckelt.

Der Spielstand liegt in `localStorage` (`ebbe-und-fund-v1`). Neue Bauteile in `BUILD` immer hinten anhängen, weil Spielstände den Index speichern.

`three.js` (MIT) sowie Fredoka und Nunito (OFL) liegen mit Lizenz in `vendor/` und `fonts/`.

## Eine Welt

Alle Gebiete liegen auf einem Höhenfeld ohne Ladepausen. `edge()` legt eine gemeinsame Küste darum, `mix()` lässt die Gebiete mit geschlängelten Grenzen ineinander übergehen. `altHoehe()` ist die Karte von früher. Aus ihr werden nur noch die festen Plätze von Hindernissen und Fundstellen gelost, damit sie sich nicht verschieben. Bauteile aus alten Spielständen, die nicht mehr passen, erstattet das Spiel beim Laden. Wer Höhen oder Grenzen ändert, erhöht `PROTO` in `js/net.js`, sonst rechnen Koop-Spieler mit verschiedenen Welten.

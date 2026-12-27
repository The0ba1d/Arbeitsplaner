# Reel in the Moon

Auf Deutsch heißt das Spiel „Ebbe & Fund“. Beide Schriftzüge stehen in `NAME` in `js/sprache.js`.

Gemütliches 3D-Incremental im Browser. Otter Ole (oder eine von fünf anderen Figuren) zieht den Mond am Seil näher, das Meer weicht zurück und gibt nacheinander zwölf Gebiete frei. Dort sammelt man Fundstücke, kauft Werkzeuge und Fahrzeuge und baut Förderbänder bis zum Markt.

## Starten

Im Browser, allein: kein Build nötig, nur ein Webserver (ES-Module laufen nicht über `file://`):

    cd reel-in-the-moon && python3 -m http.server 8000

## Zusammen spielen über Steam

Bis zu vier Spieler teilen sich eine Welt, einen Geldbeutel, Werkzeuge und alle Bauten. Jeder hat seinen eigenen Rucksack. Gespeichert wird nur beim Gastgeber.

Steam-Lobbys brauchen die Desktop-Version (Node.js 22 und ein laufender, angemeldeter Steam-Client):

    cd reel-in-the-moon/desktop
    npm install
    npm start                 # direkt spielen
    npm run bauen             # fertige Windows-Version nach desktop/fertig (auch: npm run bauen linux)

Im Spiel „Zusammen spielen“ wählen, Welt öffnen und Freunde über Steam oder mit dem Code einladen.

**App-ID.** In `desktop/package.json` steht `steamAppId: 480`, Valves Test-App „Spacewar“. Damit lässt sich unter Steam-Freunden testen, Steam zeigt dabei „Spacewar“ an. Bei der Test-App muss der Freund das Spiel schon offen haben, wenn er die Einladung annimmt. Für die Veröffentlichung die eigene App-ID aus Steamworks eintragen, neu bauen und `desktop/fertig/…` als Depot hochladen (Startdatei `ReelInTheMoon.exe`).

**Ohne Steam testen.** Zwei Fenster desselben Browsers mit `http://localhost:8000/#koop-test` öffnen, eins öffnet die Welt, das andere tritt mit dem Code bei.

**Wie es funktioniert.** Der Gastgeber rechnet die Welt. Gäste bekommen beim Beitritt einen vollständigen Stand und danach nur Ereignisse, jede eigene Änderung ist ein Wunsch an den Gastgeber, den er prüft (`js/net.js`). Neue Aktionen, die den Spielstand ändern, brauchen deshalb einen Befehl in `exec` und, falls sichtbar, ein Ereignis in `apply`. Bei Änderungen am Protokoll `PROTO` erhöhen.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/data.js` | Gebiete, Waren, Preise, Ziele. Balancing passiert hier |
| `js/world.js` | Die eine zusammenhängende Landmasse: Höhenfeld, Küste, weiche Gebietsgrenzen, Fundstellen, feste Orte |
| `js/weg.js` | Wegenetz vom Markt durch alle Gebiete (nur Zierde, bebaubar) |
| `js/grenze.js` | Wände auf den Gebietsgrenzen, Lage der Tore und Kisten, Sperrregeln (reine Mathematik) |
| `js/tor.js`, `js/m-tor.js` | Tore, Kisten, Nebel und Bojen in der Szene und ihre Modelle |
| `js/game.js` | Spielzustand, Sammeln, Förderband-Simulation, Bauen, Figur, Kamera |
| `js/sprache.js`, `js/en.js` | Deutsch und Englisch, der deutsche Satz ist der Schlüssel |
| `js/opt.js`, `js/tasten.js`, `js/pad.js` | Einstellungen des Geräts, Tastenbelegung, Controller |
| `js/erfolge.js`, `js/wolke.js` | Erfolge und Abgleich mit der Steam Cloud |
| `js/net.js` | Koop: Gastgeber, Gäste, Übertragung über Steam oder lokal |
| `desktop/` | Desktop-Hülle (Electron) und Verbindung zum Steam-Client |
| `js/models.js` | Sammelpunkt aller 3D-Modelle. Alles ist Code, es gibt keine Modell- oder Bilddateien |
| `js/geo.js`, `js/formen.js`, `js/m-form.js` | Farben, Grundformen, Oberflächenarten `K` |
| `js/figuren.js`, `js/m-ole*.js` | Wählbare Figuren: Liste, gemeinsamer Körperbau samt Bewegung, je Figur eine Datei, Arme für die Egoperspektive |
| `js/leben.js`, `js/m-figuren.js` | Tiere, Werkzeuge, Fahrzeuge |
| `js/gebiet-a.js`, `js/gebiet-b.js` | Tor, Wahrzeichen, Bewuchs und Waren der Gebiete 6 bis 8 und 9 bis 11 |
| `js/soil-a.js`, `js/soil-b.js` | Bodenmuster dieser Gebiete |
| `js/luft.js` | Teilchen in der Luft je Gebiet: Schnee, Funken, Glitzer |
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

Der Spielstand liegt in `localStorage` (`ebbe-und-fund-v1`). Der alte Name in den Schlüsseln, im Paketnamen und in der Lobby-Kennung bleibt, sonst fände das Spiel vorhandene Spielstände nicht mehr. Neue Bauteile in `BUILD` immer hinten anhängen, weil Spielstände den Index speichern.

`three.js` (MIT) sowie Fredoka und Nunito (OFL) liegen mit Lizenz in `vendor/` und `fonts/`.

## Figuren und Blick

Die Figur ist nur Aussehen und eine Einstellung des Geräts (`opt.figur`), sie steht nicht im Spielstand. Im Koop geht sie mit der Anmeldung zum Gastgeber und von dort an alle. Eine neue Figur braucht einen Eintrag in `FIGUREN` und eine Datei `js/m-ole-….js`.

Taste V (Controller: rechter Stick gedrückt, Handy: Augenknopf) wechselt in die Egoperspektive, das Mausrad ganz heran und wieder heraus ebenfalls. Beim Bauen und auf der Karte zeigt das Spiel immer die Außenansicht. `game.cam.ego` ist der Wunsch, `game.cam.e` der weiche Übergang von 0 bis 1.

## Texte, Eingabe, Steam

**Texte.** Jeder sichtbare Satz läuft durch `tx('…')` und braucht eine Zeile in `js/en.js`. Fehlende Übersetzungen sammelt `fehlend` in `js/sprache.js`. Was Koop-Spieler einander schicken, bleibt deutsch und wird erst beim Empfänger übersetzt.

**Eingabe.** Tasten stehen in `AKTIONEN` (`js/tasten.js`), Knöpfe in `js/pad.js`. Welches Zeichen auf einem Knopf steht, sagt `taste()`. Menüs brauchen für den Controller nichts Eigenes: Er springt zum nächsten Knopf in der gedrückten Richtung.

**Steam.** Erfolge, Cloud und Bildschirmtastatur laufen über `desktop/steam.cjs`. Was in Steamworks einzutragen ist, steht in `desktop/STEAMWORKS.md`. Wurde auf zwei Geräten getrennt weitergespielt, fragt das Spiel beim Start, welcher Stand gilt.

## Ein neues Gebiet

Eintrag in `REGIONS`, zwei Waren am Ende von `ITEMS`, drei Funde in `FINDS`, ein Tor in `TORE`, dazu Modelle und Bodenmuster. Der Platz `wz` gehört dem Wahrzeichen. Danach `PROTO` erhöhen.

## Tore

Ein neues Gebiet braucht zwei Schritte: Der Mond legt es trocken (`s.moon`, kostet Taler), danach öffnet eine Lieferung Ware aus dem Gebiet davor das Tor (`s.tor`, Mengen in `TORE` in `js/data.js`). Geliefert wird an der Kiste neben dem Tor, zu Fuß oder mit Förderbändern von jeder Seite. `s.lager` ist der Stand der laufenden Lieferung. Alles, was freigeschaltet heißt, hängt an `s.tor`, nur Wasserstand und trockene Fläche hängen an `s.moon`.

Gesperrt ist immer die ganze Fläche mit `regionAt > s.tor` (`gesperrt()`), die Wand davor ist nur der sichtbare Teil. Deshalb gibt es keine Stelle zum Überspringen, auch nicht mit dem Wattgleiter übers Meer. Wer Ole an eine neue Stelle setzt, prüft vorher `gesperrt()`. Nach dem Öffnen bleiben die Wände stehen, durch geht es an den Toren. Bänder über eine offene Grenze machen sich ihre Lücke selbst (`luecke()`). Spielstände ohne `tor` gelten als offen bis zum erreichten Mond.

## Eine Welt

Alle Gebiete liegen auf einem Höhenfeld ohne Ladepausen. `edge()` legt eine gemeinsame Küste darum, `mix()` lässt die Gebiete mit geschlängelten Grenzen ineinander übergehen. `altHoehe()` ist die Karte von früher. Aus ihr werden nur noch die festen Plätze von Hindernissen und Fundstellen gelost, damit sie sich nicht verschieben. Bauteile aus alten Spielständen, die nicht mehr passen, erstattet das Spiel beim Laden. Wer Höhen oder Grenzen ändert, erhöht `PROTO` in `js/net.js`, sonst rechnen Koop-Spieler mit verschiedenen Welten.

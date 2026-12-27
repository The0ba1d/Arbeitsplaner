# Bildsprache

Ziel: ein moderner, warmer Animationsfilm-Look mit gemalten Oberflächen und sehr hoher Schärfe. Eigene Figuren und eigene Welt, nichts aus bestehenden Filmen übernehmen.

## Formen
- Klare Silhouetten, die auch klein lesbar sind. Große, mittlere und kleine Formen mischen, Anteile übertreiben: dicke Basis, schmale Spitze, leichte Schräglage.
- Nichts ist gerade oder gleichmäßig. Geschwungene Linien, runde, breite Kanten, kleine Unregelmäßigkeiten.
- Rundungen dürfen aus der Nähe keine Ecken zeigen.

## Farbe und Licht
- Warmes Licht, kühle Schatten (blau-violett, nie grau oder schwarz). Satte Farben im Licht, ruhige Flächen dazwischen.
- Jede Fläche hat einen Verlauf: unten dunkler und kühler, oben heller und wärmer.
- Dünnes lässt Licht durch: Blätter, Segel, Quallen, Ohren. Kanten bekommen ein weiches Gegenlicht.
- Wichtiges (Ole, Fundstücke, Maschinen) hebt sich durch Helligkeit und Sättigung vom Boden ab.

## Oberflächen
Jedes Bauteil trägt seine Oberflächenart (`k: K.fell` usw., `js/geo.js`). Wie sie aussieht, entscheidet allein das Material in `js/gfx.js`. Muster sind gemalt, nicht fotografisch: weiche Maserung, breite Pinselstriche, wenig Rauschen.

## Regeln
- Alles entsteht im Code, keine Bilddateien.
- Hindernisse (Lage und Radius) bleiben unverändert, sonst passen Spielstände und Koop-Welten nicht mehr zusammen. Neuer Bewuchs benutzt einen eigenen Zufallsgenerator und ist nie fest.
- `quality.level`: 0 schnell, 1 mittel, 2 schön, 3 Kino. Teures gehört hinter eine Stufe, Stufe 0 muss auf einem Handy laufen.

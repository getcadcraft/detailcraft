---
title: Fehlerbehebung
summary: Was die Meldungen von DetailCraft bedeuten und was zu tun ist, von einer fehlenden 3D-Ansicht bis zu Anschlüssen, die sich nicht bauen lassen.
keywords: Problem, Fehler, funktioniert nicht, Hilfe, beheben, Meldung, abgelehnt, WebGL, leer, Warnung, nicht möglich, Problem
from: a5dc1615
---

Die meisten Ablehnungen werden in der Statusleiste unten am Bildschirm oder im Reiter {{ui:Probleme}} erklärt. Lesen Sie diese zuerst. Die Meldungen unten sind so zitiert, wie DetailCraft sie anzeigt.

## Die 3D-Ansicht fehlt

**„Dieser Browser konnte keine 3D-Grafik (WebGL) starten. Modell, Berichte und Exporte funktionieren weiterhin.“**

Der Browser konnte WebGL nicht starten, die 3D-Grafik, mit der DetailCraft zeichnet.

1. Aktualisieren Sie den Browser auf die neueste Version.
2. Schalten Sie die Hardwarebeschleunigung ein und starten Sie den Browser neu (siehe unten).
3. Aktualisieren Sie Ihren Grafiktreiber oder probieren Sie einen anderen Browser. Remote-Desktops und virtuelle Maschinen haben oft kein WebGL.
4. Inzwischen können Sie weiterarbeiten: Stäbe mit dem Formular {{ui:Nach Raster hinzufügen}} setzen, die Berichte lesen und exportieren. Nur das Klicken in der Ansicht braucht WebGL.

:::chromium
Um die Hardwarebeschleunigung einzuschalten, öffnen Sie **Einstellungen, System** und aktivieren **Grafikbeschleunigung verwenden, wenn verfügbar**, dann starten Sie neu.
:::

:::firefox
Um die Hardwarebeschleunigung einzuschalten, öffnen Sie **Einstellungen, Allgemein, Leistung**, deaktivieren **Empfohlene Leistungseinstellungen verwenden** und aktivieren **Hardwarebeschleunigung verwenden, wenn verfügbar**. Starten Sie Firefox neu.
:::

:::safari
Safari hat WebGL standardmäßig eingeschaltet. Aktualisieren Sie macOS, wenn die Ansicht immer noch nicht startet, und prüfen Sie, ob keine Erweiterung es blockiert.
:::

Mehr unter [Browser und Computer](common:browsers).

## Klicken in der Ansicht tut nichts

- **Kein Schnittpunkt in der Nähe des Klicks.** Setzwerkzeuge rasten nur auf Rasterschnittpunkte ein. Ein Klick abseits jedes Punktes tut nichts. Gehen Sie näher heran, bis der Punkt aufleuchtet.
- **Das Werkzeug ist {{ui:Wählen}}, und Sie haben auf einen leeren Bereich geklickt.** Das hebt die Auswahl auf.
- **Sie haben gezogen.** Ein Drücken und Loslassen, die mehr als einige Pixel auseinanderliegen, ist ein Ziehen: Es dreht oder verschiebt die Ansicht.
- **Das Teil ist abgeschnitten.** In {{ui:Grundriss}} und {{ui:Ansicht}} ist Stahl außerhalb des Schnitts ausgeblendet und lässt sich nicht anklicken. Wechseln Sie zu {{ui:3D}}.
- **Der Schnittpunkt liegt auf der falschen Ebene.** In {{ui:3D}} können sich Schnittpunkte mehrerer Ebenen auf dem Bildschirm überlappen. Der Klick nimmt den nächsten. Verwenden Sie {{ui:Grundriss}} oder {{ui:Ansicht}}.

## Meldungen beim Setzen

| Meldung | Was zu tun ist |
|---|---|
| Für die Stütze gibt es keine Ebene oberhalb von Ebene 2, die sie erreichen könnte. Fügen Sie zuerst eine Ebene hinzu. | Fügen Sie in {{ui:Ebenen}} eine Ebene hinzu oder klicken Sie auf eine tiefere Ebene |
| Wählen Sie für das andere Ende einen anderen Schnittpunkt. | Sie haben zweimal denselben Punkt angeklickt |
| Die beiden Enden sind derselbe Punkt. | In {{ui:Nach Raster hinzufügen}} sind die Auswahlen „Von“ und „Bis“ gleich |
| Fügen Sie links Rasterlinien hinzu, um Stäbe zu setzen. | Das Modell hat in einer Richtung keine Rasterlinien |
| Unbekanntes Profil „…“ | Das Profil ist nicht im Katalog oder unter den eigenen Profilen des Modells. Wählen Sie eines aus der Liste |
| Geben Sie eine Zahl ein. | Ein Zahlenfeld wurde leer gelassen oder enthält Text |

## Anschlüsse lassen sich nicht bauen

### „Dieser Träger trifft nicht auf eine Stützenlinie.“

Kopfplatten brauchen das Trägerende genau auf der Linie einer senkrechten Stütze, zwischen deren Unter- und Oberkante (auf 1 mm genau). Prüfen Sie die {{ui:Enden (x, y, z mm)}} des Trägers und die Position der Stütze.

### „Dieser Träger trifft auf einen Stützensteg oder in einem Winkel“

Oder im Reiter {{ui:Probleme}}: „Träger, die an einen Stützensteg anschließen, sind noch nicht umgesetzt: Drehen Sie die Stütze um 90° oder verwenden Sie einen anderen Anschluss.“

Der Träger schließt an den Stützensteg an. Wählen Sie die Stütze und stellen {{ui:Drehung (°)}} auf 90, dann versuchen Sie es erneut. Schiefe Anschlüsse sind nicht umgesetzt.

### „Kopfplatten werden nur für waagerechte Träger gebaut (dieser Träger ist geneigt).“

Beide Enden des Trägers müssen auf derselben Höhe liegen.

### „Kopfplatten brauchen den Träger aufrecht (Drehung 0).“

Stellen Sie die {{ui:Drehung (°)}} des Trägers wieder auf 0.

### „Kopfplatten brauchen einen I-Profil-Träger.“ / „Kopfplatten brauchen eine I-Profil-Stütze.“

Nur I-Profile (W, IPE, HEA, HEB oder ein eigenes I-Profil) erhalten Kopfplatten.

### „Das Trägerende liegt nicht mehr auf der Stützenlinie.“

Sie haben den Träger oder die Stütze nach dem Hinzufügen des Anschlusses verschoben. Verschieben Sie es zurück oder löschen Sie den Anschluss.

### „Anschlüsse schneiden dieses Bauteil auf nichts zurück.“

Die Anschlüsse an beiden Enden schneiden den Stab weiter zurück, als er lang ist, zum Beispiel ein sehr kurzer Träger zwischen zwei tiefen Stützen. Prüfen Sie die Enden des Stabs und die Blechdicke.

### „Keine anderen Anschlüsse wie dieser … sind ohne Anschluss.“

{{ui:Ähnlich}} kopiert nur auf Anschlüsse mit demselben Trägerprofil, demselben Stützenprofil und derselben Anschlussart (Träger an einen Flansch), die noch keinen Anschluss haben.

### „Beide Enden haben schon Anschlüsse.“ / „Diese Stütze hat schon eine Fußplatte.“

Wählen Sie den vorhandenen Anschluss, um ihn zu ändern, oder löschen Sie ihn zuerst.

## Warnungen im Reiter „Probleme“

Warnungen verhindern nicht, dass ein Anschluss oder ein Fundament gebaut wird. Sie bitten Sie, es zu prüfen. Die Rand- und Abstandswarnungen verwenden die Mindestwerte aus EN 1993-1-8 Tabelle 3.3 (Rand 1.2 × Loch, Teilung 2.2 × Loch, Wurzelmaß 2.4 × Loch). Wenn Ihr Projekt andere Regeln verwendet, trifft die Warnung möglicherweise nicht zu. DetailCraft bemisst keine Anschlüsse.

„ein Loch liegt außerhalb des Bauteilendes“ bedeutet, dass das x eines Lochs kleiner als 0 oder größer als die Schnittlänge ist. Denken Sie daran, dass x ab dem Schnittbeginn gemessen wird, nachdem Anschlüsse das Bauteil zurückgeschnitten haben.

## Fundamentänderungen werden abgelehnt

| Meldung | Was zu tun ist |
|---|---|
| Die Überdeckung lässt in diesem Fundament keinen Platz für Stäbe. | Machen Sie das Fundament größer oder die Überdeckung kleiner |
| Das Fundament ist für zwei Lagen Stäbe innerhalb der Überdeckung zu flach. | Machen Sie es tiefer oder verringern Sie die Überdeckung |
| Die Anschlussstäbe passen nicht mit 75 mm Überdeckung in das Fundament. | Weniger Anschlussstäbe, engerer Abstand oder ein größeres Fundament |
| Der Stababstand muss 50–1000 mm betragen. | Geben Sie einen Abstand in diesem Bereich ein |
| Die Länge muss 300–50000 mm betragen. | Fundamentgrößen haben Grenzen: Länge und Breite 300 bis 50000, Tiefe 150 bis 10000 |

## Raster und Ebenen werden abgelehnt

| Meldung | Was zu tun ist |
|---|---|
| Nummerierte Raster: Geben Sie einen Abstand zwischen jedem Linienpaar an (4). | Zählen Sie Ihre Lücken: Fünf Linien brauchen vier Abstände |
| Buchstabenraster: Abstände müssen positive Millimeter sein. | Keine Nullen, negativen Werte oder Text |
| Nummerierte Raster: Rasterbeschriftungen müssen verschieden sein. | Zwei Linien haben dieselbe Beschriftung |
| Höchstens 60 Rasterlinien in jeder Richtung. | Teilen Sie das Modell auf |
| Behalten Sie mindestens eine Ebene. | Sie haben jede Ebenenzeile entfernt |
| Jede Ebene braucht einen Namen. / Zwei Ebenen heißen „…“. | Geben Sie jeder Ebene einen anderen Namen |

## Öffnen einer Datei schlägt fehl

| Meldung | Ursache |
|---|---|
| DetailCraft öffnet eigene Modelle (.detailcraft oder eine ältere .detailcraft.json). IFC-Import ist noch nicht umgesetzt. | Die Datei ist keine `.detailcraft`- oder `.json`-Datei |
| Dies ist kein DetailCraft-Modell (kein JSON). | Die Datei ist beschädigt oder eine andere JSON-Datei |
| Dies ist kein DetailCraft-Modell. | Eine JSON-Datei eines anderen Programms |
| Dieses Modell wurde von einer neueren DetailCraft-Version gespeichert (Format 2). | Öffnen Sie es in der neueren DetailCraft-Version, die es gespeichert hat |
| Diese Datei ist zu groß für ein DetailCraft-Modell. | Über 50 MB |

Wenn eine Datei mit Warnungen wie „2 Stäbe waren ungültig und wurden weggelassen.“ geöffnet wird, ist der Rest des Modells in Ordnung. Überschreiben Sie das Original nicht, bevor Sie geprüft haben, was weggelassen wurde.

## Exporte

| Meldung | Ursache |
|---|---|
| Noch nichts zu exportieren. | {{ui:IFC}} mit einem leeren Modell |
| Keine I-Profil- oder Blechteile, für die NC-Dateien geschrieben werden könnten. | Im Modell nur U-Profile, Winkel oder Rohre |
| Nicht geschrieben (bisher nur I-Profile und Bleche): … | Diese Positionsnummern sind keine I-Profile oder Bleche. Die übrigen wurden geschrieben |
| Keine Fundamente, daher keine Bewehrung zu planen. | {{ui:Biegeliste}} ohne Fundamente |
| … Zeichen außerhalb der PDF-Schrift wurden als „?“ gedruckt. | Der Modellname oder eine Güte enthält Zeichen, die der PDF-Schrift fehlen |

{{ui:Werkstattzeichnung}} ist ausgegraut: Das Modell hat noch keine Bauteile.

## Downloads erscheinen nicht

Jedes Speichern und jeder Export ist ein Browser-Download. Prüfen Sie die Downloadliste Ihres Browsers. Wenn der Browser vor dem Herunterladen mehrerer Dateien fragt oder Downloads von dieser Seite blockiert, erlauben Sie sie. In Safari prüfen Sie die Downloadschaltfläche in der Symbolleiste.

## Tasten tun nichts

- Der Cursor steht in einem Text- oder Zahlenfeld: Werkzeugtasten und {{key:Delete}} werden dort ignoriert, damit Sie tippen können. Drücken Sie {{key:Tab}} oder klicken Sie auf die Ansicht.
- Ein Dialog ist offen: Schließen Sie ihn zuerst.
- Der Browser hat die Tastatur (zum Beispiel die Adressleiste): Klicken Sie in DetailCraft.
- {{key:Ctrl+Shift+F}} verwendet Ctrl, selbst auf einem Mac.

## Offline-Probleme

Die Schaltfläche {{ui:Für Offline speichern}} in der App-Leiste zeigt an, in welchem Zustand die Offline-Kopie ist. Wie das Speichern funktioniert: [Offline arbeiten](common:offline).

| Die Schaltfläche zeigt | Was es bedeutet | Was zu tun ist |
|---|---|---|
| {{ui:Für Offline speichern}} | Noch keine Offline-Kopie in diesem Browser | Wählen Sie sie, während Sie online sind |
| Speichern 5 von 20 | Das Speichern läuft | Warten Sie auf {{ui:Offline bereit}}; lassen Sie den Tab offen |
| {{ui:Offline bereit}} | DetailCraft, seine 3D-Ansicht, jeder Export und diese Hilfe funktionieren ohne Verbindung | Nichts. Klicken Sie darauf für {{ui:Erneut speichern (neueste Version holen)}} oder {{ui:Offline-Kopie entfernen}} |
| {{ui:Speichern nicht möglich}} | Einige Dateien wurden nicht heruntergeladen | Prüfen Sie Ihre Verbindung und klicken Sie darauf, um es erneut zu versuchen |
| {{ui:Offline nicht verfügbar}} | Dieses Fenster kann keine Offline-Kopie speichern: Private Fenster und einige verwaltete Computer blockieren es | Verwenden Sie ein normales Fenster oder arbeiten Sie online |

Wenn Sie offline sind und die Schaltfläche nicht {{ui:Offline bereit}} anzeigt, laden oder schließen Sie den Tab nicht. Was geladen wurde, funktioniert weiter. Speichern Sie Ihr Modell mit {{key:Mod+S}} und warten Sie, bis Sie wieder online sind.

## Nicht gespeicherte Arbeit

Wenn der Browser fragt, ob Sie die Seite verlassen wollen, hat DetailCraft nicht gespeicherte Änderungen. Wählen Sie, auf der Seite zu bleiben, und drücken Sie dann {{key:Mod+S}}. Solange das Modell Änderungen hat, die Sie nicht gespeichert haben, behält DetailCraft eine Kopie in diesem Browser. Wenn der Tab oder der Browser stoppt, bevor Sie speichern, fragt DetailCraft beim nächsten Öffnen **Ihre Arbeit wiederherstellen?**: die Kopie wiederherstellen oder verwerfen. Siehe [Ihre Arbeit wiederherstellen](common:recover).

## Immer noch festgefahren

Notieren Sie, was Sie getan haben, und die genaue Meldung, und teilen Sie es uns über die [Supportseite](https://getcadcraft.com/support) mit.

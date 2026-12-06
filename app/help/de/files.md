---
title: Dateien öffnen, speichern und exportieren
summary: Die DetailCraft-Modelldatei, jeder Export, den sie schreibt, wohin die Dateien gehen und was sich je nach Browser und Verbindung unterscheidet.
keywords: öffnen, speichern, exportieren, herunterladen, Datei, json, ifc, nc1, dstv, csv, pdf, zip, Formate, importieren
from: f3d41ad6
---

DetailCraft hat eine eigene Datei, das Modell, und fünf Exporte. Jedes Speichern und jeder Export ist ein Download. Nichts wird hochgeladen, und nichts wird auf einem Server gespeichert.

## Die Modelldatei

{{ui:Schließen}} in der Gruppe {{ui:Datei}} schließt das geöffnete Modell und fragt vorher nach, wenn nicht gespeicherte Änderungen vorliegen. Ein neues Modell (Raster 1–3 × A–B, zwei Ebenen) tritt an seine Stelle.

Ein DetailCraft-Modell wird als `<name>.detailcraft` gespeichert (ältere Versionen speicherten `<name>.detailcraft.json`; diese Dateien öffnen sich genauso und enthalten dasselbe), wobei `<name>` der Modellname im Bereich {{ui:Modell}} ist. Es enthält die Raster, Ebenen, Stäbe (mit ihren Löchern und Ausklinkungen), Anschlüsse und deren Einstellungen, Fundamente und Ihre eigenen Profile.

Bauteile, Positionsnummern, Schrauben, Schweißnähte und Bewehrungsstäbe werden nicht gespeichert: DetailCraft berechnet sie jedes Mal neu aus dem Modell, wenn es sich öffnet. Deshalb ist eine Modelldatei klein.

### Speichern

1. Geben Sie einen Namen im Feld {{ui:Name}} oben im Bereich {{ui:Modell}} ein.
2. Wählen Sie {{ui:Speichern}} in der Gruppe {{ui:Datei}} oder drücken Sie {{key:Mod+S}}.
3. Der Browser lädt `<name>.detailcraft` herunter. Die Statusleiste zeigt „Gespeichert … (heruntergeladen)“, und der Punkt am Anfang des Browser-Tab-Titels verschwindet.

Jedes Speichern ist ein neuer Download. Der Browser überschreibt die geöffnete Datei nicht; je nach Einstellung fügt er dem Namen eine Nummer hinzu, etwa `Rahmen (1).detailcraft`, oder fragt, wo gespeichert werden soll. Behalten Sie eigene Versionen, indem Sie die Downloads umbenennen.

:::chromium
Chrome und Edge speichern in Ihrem Downloadordner, es sei denn, **Vor dem Herunterladen nach dem Speicherort fragen** ist in den Download-Einstellungen des Browsers aktiviert. Aktivieren Sie es, wenn Sie jedes Mal einen Ordner und einen Dateinamen wählen möchten.
:::

:::firefox
Firefox speichert in Ihrem Downloadordner oder fragt jedes Mal, wenn **Immer nach dem Speicherort fragen** in den Einstellungen aktiviert ist.
:::

:::safari
Safari speichert in Ihrem Downloadordner. Um den Ordner zu ändern, öffnen Sie **Safari, Einstellungen, Allgemein, Speicherort für Dateidownloads**.
:::

### Öffnen

1. Wählen Sie {{ui:Öffnen}} in der Gruppe {{ui:Datei}} oder drücken Sie {{key:Mod+O}}.
2. Wählen Sie eine `.detailcraft`-Datei (oder eine ältere `.detailcraft.json`).

Oder ziehen Sie die Datei aus dem Ordner ({{pick:mac=Finder|windows=File Explorer|linux=Ihr Dateimanager}}) und legen Sie sie auf der Ansicht ab. Die Ansicht zeigt „Ein DetailCraft-Modell zum Öffnen hier ablegen“, solange Sie ziehen.

Wenn das geöffnete Modell nicht gespeicherte Änderungen hat, fragt DetailCraft vorher: {{ui:Abbrechen}}, {{ui:Änderungen verwerfen}} oder {{ui:Zuerst speichern}}.

DetailCraft prüft jedes Feld einer Datei, bevor es sie verwendet. Was nicht verwendbar ist, wird weggelassen, und die Statusleiste sagt, was, zum Beispiel „2 Stäbe waren ungültig und wurden weggelassen.“ Ein von einer neueren DetailCraft-Version gespeichertes Modell wird mit einer Meldung abgelehnt, statt halb richtig geöffnet zu werden.

### Was sich öffnen lässt

Eigene Modelldateien (`.detailcraft` oder eine ältere `.json`, bis 50 MB) und IFC-Dateien (`.ifc`, IFC2X3 oder IFC4, bis 200 MB). Eine IFC-Datei, die mit {{ui:IFC importieren}} geöffnet oder hereingeholt wird, wird zu einem neuen Modell aus ihren Trägern, Stützen, Stäben, Blechen, Rastern und Ebenen, mit den darin geschnittenen Löchern und Ausklinkungen und ihren Schrauben als lose Schrauben. Ein Bericht listet auf, was weggelassen wurde. Siehe [IFC-Export](topic:ifc-export#import). DWG, DXF oder das Modell eines anderen Detaillierungsprogramms kann DetailCraft noch nicht öffnen; ein Versuch zeigt „DetailCraft öffnet eigene Modelle (.detailcraft oder eine ältere .detailcraft.json) und IFC-Dateien (.ifc).“

## Verlorene Arbeit, zuletzt verwendete Dateien, die Desktop-App

- Solange das Modell Änderungen hat, die Sie nicht gespeichert haben, behält DetailCraft eine Kopie in diesem Browser. Wenn der Tab oder der Browser stoppt, bevor Sie speichern, fragt DetailCraft beim nächsten Öffnen **Ihre Arbeit wiederherstellen?**: die Kopie wiederherstellen oder verwerfen. Siehe [Ihre Arbeit wiederherstellen](common:recover).
- Zuletzt geöffnete Modelle erscheinen auf dem Startbildschirm, wenn der Browser DetailCraft erlaubt, sie erneut zu öffnen. Klicken Sie eines an, um es erneut zu öffnen.
- In der Desktop-App schreibt {{ui:Speichern}} das Modell in die geöffnete Datei zurück (im Browser lädt es eine Kopie herunter). Ein Doppelklick auf ein DetailCraft-Modell oder eine IFC-Datei öffnet sie in DetailCraft.

## Exporte

Alle Exporte verwenden den Modellnamen. Wählen Sie sie in der Gruppe {{ui:Ausgabe}}.

| Schaltfläche | Datei | Inhalt |
|---|---|---|
| {{ui:IFC}} | `<name>.ifc` | IFC4: Geschosse, Raster, jedes Stahlbauteil als Profilextrusion mit Löchern und Ausklinkungen, Baugruppen, Schrauben und Ankerstangen, Fundamente und jeden Bewehrungsstab. Siehe [IFC exportieren](topic:ifc-export). |
| {{ui:NC-Dateien}} | `<name> NC.zip` | Eine DSTV-`.nc1`-Datei je Positionsnummer. Siehe [NC-Dateien an die Werkstatt senden](topic:nc-export). |
| {{ui:Stückliste}} | `<name> BOM.csv` | Drei Tabellen in einer Datei: Bauteile, Baugruppen sowie Schrauben und Ankerstangen. Siehe [Positionsnummern und Stückliste](topic:marks-and-bom). |
| {{ui:Biegeliste}} | `<name> bending schedule.csv` | Jede Stabmarke der Bewehrung in den Fundamenten. Siehe [Fundamente und Bewehrung](topic:footings-and-rebar). |
| {{ui:Werkstattzeichnung}} | `<name> <mark>.pdf` | `<name> Shop drawings.pdf` enthält ein Blatt je Positionsnummer; {{ui:PDF herunterladen}} lädt das angezeigte Blatt herunter (A3, sofern Sie keine andere Größe gewählt haben). Siehe [Werkstattzeichnungen erstellen](topic:shop-drawings). |
| {{ui:Zeichnungen}} | `<name> drawings.pdf`, `<name> <sheet>.pdf`; `<name> <sheet>.dwg` oder `.dxf`, mehrere in `<name> drawings DWG.zip` (oder `DXF.zip`) | Die Pläne, Ansichten und Montagezeichnungen in der gewählten Blattgröße; DWG und DXF in voller Größe, 1 Einheit = 1 mm auf dem Papier. Siehe [Übersichts- und Montagezeichnungen](topic:drawings). |

### Hinweise zu den CSV-Dateien

- Sie beginnen mit einer Byte-Order-Markierung, damit Tabellenkalkulationen Akzente richtig lesen.
- Eine Zelle, die mit `=`, `+`, `-` oder `@` beginnt (und keine reine Zahl ist), erhält einen vorangestellten Apostroph, damit eine Tabellenkalkulation sie nie als Formel ausführt.
- Längen sind in Millimetern und Gewichte in Kilogramm angegeben.

### Hinweise zur PDF

Text in der PDF verwendet die Standardschrift Helvetica. Zeichen, die sie nicht enthält (außerhalb des westeuropäischen Zeichensatzes), werden als „?“ gedruckt, und die Statusleiste zeigt an, wie viele es sind.

## Einheiten

DetailCraft arbeitet durchgehend in Millimetern: Raster, Ebenen, Koordinaten, Profile, Löcher und jeder Export. Profilnamen behalten ihre veröffentlichte Form (W12x50 ist eine US-Bezeichnung, auch wenn die Abmessungen in mm angegeben sind). Eine Eingabe in Zoll gibt es noch nicht.

## Online und offline

Öffnen, Speichern und Exportieren laufen alle im Browser ab. Daher funktionieren sie gleich, mit oder ohne Verbindung, sobald DetailCraft geladen ist.

Um DetailCraft später ohne Verbindung zu nutzen, wählen Sie {{ui:Für Offline speichern}} in der App-Leiste, solange Sie online sind. Die Schaltfläche zählt hoch („Speichern 3 von 20“) und zeigt dann {{ui:Offline bereit}}. Die gespeicherte Kopie enthält die 3D-Grafikbibliothek (etwa 2,6 MB) und diese Hilfe. Sobald sie gespeichert ist, funktionieren also die 3D-Ansicht, jeder Export und die Hilfe offline. Details und was weiterhin eine Verbindung braucht: [Offline arbeiten](common:offline).

:::offline
Sie sind offline. Wenn die App-Leiste {{ui:Offline bereit}} anzeigt, funktionieren Öffnen, Speichern und Exportieren wie gewohnt. Falls nicht, lassen Sie diesen Tab offen, laden Sie ihn nicht neu, bis Sie wieder online sind, und speichern Sie Ihr Modell jetzt.
:::

Cloud-Speicherung ist noch nicht verfügbar, und es gibt noch keine Desktop-Versionen. Sichern Sie Ihre `.detailcraft`-Dateien so, wie Sie jede andere Arbeitsdatei sichern. Mehr unter [Wohin Ihre Dateien gelangen](common:your-files).

## Nicht gespeicherte Arbeit

DetailCraft hält das Modell nur im geöffneten Tab. Wenn Sie den Tab oder den Browser mit nicht gespeicherten Änderungen schließen oder neu laden, fragt der Browser, ob die Seite verlassen werden soll; der Wortlaut stammt vom Browser selbst. Speichern Sie oft mit {{key:Mod+S}}.

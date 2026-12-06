---
title: Erste Schritte mit DetailCraft
summary: Was DetailCraft heute leistet, wie Sie es öffnen und ein erstes Modell von den Rastern bis zu einer Werkstattzeichnung in zehn Minuten erstellen.
keywords: Start, erstes Modell, Einführung, Stahldetaillierung, Bewehrung, Schnellstart, Lernprogramm, Überblick
from: d51cc711
---

DetailCraft ist die App für Stahl- und Bewehrungsdetaillierung in der CadCraft-Familie. Sie erstellen ein 3D-Modell eines Stahlrahmens auf Rastern und Ebenen, verbinden es und erhalten, was die Werkstatt braucht: Bauteil- und Positionsnummern, eine Stückliste, Werkstattzeichnungen einzelner Bauteile, DSTV-NC-Dateien, ein IFC-Modell und eine Biegeliste für die Fundamente.

Dies ist eine frühe Version. Sie erledigt eine kurze Liste von Aufgaben sorgfältig, statt alles auf einmal. Lesen Sie [Was noch nicht umgesetzt ist](topic:not-built-yet), bevor Sie echte Arbeit darum herum planen.

## Was es heute leistet

- Raster und Ebenen, die Sie in Millimetern eingeben.
- Stützen, Träger, Aussteifungen und Bleche aus veröffentlichten Profilkatalogen (AISC W, S, C, L, HSS und Pipe; europäische IPE, HEA, HEB und UPN; britische UB, UC, PFC, EA, UEA, SHS, RHS und CHS), dazu Ihre eigenen parametrischen Profile.
- Zwei Anschlüsse: eine geschraubte Kopfplatte von einem Träger an einen Stützenflansch und eine Stützenfußplatte mit vier Ankerstangen. Jeder kann auf jede ähnliche Verbindung kopiert werden.
- Löcher und Ausklinkungen, nach Position eingegeben.
- Rechteckige Einzelfundamente mit unterer Matte und Anschlussstäben.
- Bauteil- und Positionsnummern, die sich nach jeder Änderung selbst aktualisieren.
- Exporte: IFC4, DSTV-NC-Dateien (I-Profile und Bleche), Stückliste als CSV, Biegeliste als CSV und eine Werkstattzeichnung als PDF eines Bauteils.

## DetailCraft öffnen

1. Öffnen Sie DetailCraft in einem Desktop-Browser: Chrome, Edge, Firefox oder Safari. Siehe [Browser und Computer](common:browsers).
2. Warten Sie, bis der Bildschirm gefüllt ist. Die Statusleiste unten sagt: „Bereit. Öffnen Sie das Beispiel oder legen Sie Raster und Ebenen fest und beginnen Sie mit dem Platzieren von Stäben.“

Die Modellansicht braucht 3D-Grafik (WebGL). Wenn in der Mitte des Bildschirms „Dieser Browser konnte keine 3D-Grafik (WebGL) starten“ steht, siehe [Fehlerbehebung](topic:troubleshooting#the-3d-view-is-missing).

:::note
Ihre Modelle bleiben auf Ihrem Computer. Das Öffnen eines Modells liest es im Browser, und Speichern lädt eine Datei herunter. Nichts wird hochgeladen. Cloud-Speicherung ist noch nicht verfügbar. Siehe [Wohin Ihre Dateien gelangen](common:your-files). Um DetailCraft später ohne Verbindung zu nutzen, wählen Sie einmal, während Sie online sind, {{ui:Für Offline speichern}} in der App-Leiste. Siehe [Offline arbeiten](common:offline).
:::

:::offline
Sie sind offline. DetailCraft funktioniert ohne Verbindung nur, wenn es vorher für die Offline-Nutzung gespeichert wurde: Die Schaltfläche {{ui:Für Offline speichern}} in der App-Leiste zeigt dann {{ui:Offline bereit}}. Siehe [Offline arbeiten](common:offline).
:::

## Zuerst das Beispiel ansehen

Der schnellste Weg, zu sehen, was DetailCraft erstellt, ist der Beispielrahmen.

1. Wählen Sie {{ui:Beispiel}} in der Gruppe {{ui:Datei}} der Symbolleiste.
2. Die Ansicht zeigt einen Rahmen mit zwei Feldern: sechs Stützen mit Fußplatten, vier Träger mit Kopfplatten, eine Aussteifung und sieben Fundamente mit Bewehrung.
3. Klicken Sie auf einen Träger. Der Bereich {{ui:Eigenschaften}} rechts zeigt seine Positionsnummer, Schnittlänge, Gewicht und die Löcher, die die Kopfplatten erzeugt haben.
4. Öffnen Sie den Reiter {{ui:Stückliste}} unten, um jede Positionsnummer mit Anzahl und Gewicht zu sehen.

Die Anleitung [Den Beispielrahmen erkunden](topic:sample-model) geht ihn Stück für Stück durch.

## Ihr erstes Modell

Ein neues Modell hat bereits die Raster 1 bis 3 mal A bis B mit 6000 mm Abstand und zwei Ebenen: Ebene 1 auf 0 und Ebene 2 auf 4000.

1. Wählen Sie {{ui:Neu}}. Wenn das aktuelle Modell Änderungen hat, fragt DetailCraft, ob sie zuerst gespeichert werden sollen.
2. Wählen Sie {{ui:Grundriss}} über der Ansicht. Die Ebenenliste daneben wählt Ebene 1.
3. Wählen Sie {{ui:Stütze}} in der Symbolleiste oder drücken Sie {{key:C}}.
4. Klicken Sie auf den Rasterschnittpunkt A/1. Eine Stütze W12x50 erscheint von Ebene 1 bis Ebene 2. Die Statusleiste sagt, wo sie gesetzt wurde.
5. Klicken Sie auf B/1, A/2 und B/2, um drei weitere zu setzen.
6. Wählen Sie Ebene 2 in der Ebenenliste und dann {{ui:Träger}} oder drücken Sie {{key:B}}.
7. Klicken Sie auf A/1, dann auf A/2. Ein Träger W16x26 verbindet die beiden Stützenköpfe, seine Oberkante Stahl liegt auf der Ebene.
8. Drücken Sie {{key:Esc}}, um zu {{ui:Wählen}} zurückzukehren, und klicken Sie dann auf den Träger.
9. Wählen Sie {{ui:Kopfplatten}} in der Gruppe {{ui:Anschlüsse}}. Beide Enden erhalten eine geschraubte Kopfplatte, der Träger wird zum Einpassen zurückgeschnitten, und die erste Kopfplatte ist nun ausgewählt.
10. Klicken Sie noch einmal auf den Träger.
11. Wählen Sie {{ui:Werkstattzeichnung}} in der Gruppe {{ui:Ausgabe}}. Eine Vorschau der Werkstattzeichnung des Trägers öffnet sich. Wählen Sie {{ui:PDF herunterladen}}.
12. Drücken Sie {{key:Mod+S}}, um das Modell zu speichern. Der Browser lädt `Untitled.detailcraft` herunter.

Benennen Sie das Modell im Feld {{ui:Name}} oben links um, bevor Sie speichern, damit die Datei und jeder Export seinen Namen tragen.

## Wo es weitergeht

- [Ein Rundgang durch den Bildschirm](topic:workspace)
- [Raster und Ebenen einrichten](topic:grids-and-levels)
- [In der 3D-Ansicht navigieren](topic:navigate-3d), mit Maus, Trackpad oder Touchscreen
- [Umstieg von anderer Detaillierungssoftware](topic:coming-from), wenn Sie ein großes Detaillierungspaket kennen
- [Diese Hilfe verwenden](common:help)

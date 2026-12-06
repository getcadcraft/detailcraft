---
title: In der 3D-Ansicht navigieren
summary: Drehen, verschieben und zoomen mit Maus, Trackpad oder Touchscreen und wann stattdessen Grundriss und Ansicht verwendet werden.
keywords: Orbit, drehen, verschieben, zoomen, navigieren, Ansicht, Kamera, Trackpad, Touch, Grundriss, Ansicht, einpassen, Maus
from: f3734c22
---

Die Ansicht hat drei Modi, die in der Ansichtsleiste darüber gewählt werden: {{ui:3D}}, {{ui:Grundriss}} und {{ui:Ansicht}}. Die Maustasten tun in 3D etwas anderes als in Grundriss und Ansicht. Lesen Sie daher beide Tabellen.

## In 3D

:::mouse
| Ziel | So geht's |
|---|---|
| Ums Modell drehen | Mit der linken Taste ziehen |
| Verschieben | Mit der rechten Taste ziehen, oder {{key:Shift}} halten und mit der linken Taste ziehen |
| Zoomen | Am Rad drehen, oder mit der mittleren Taste (Rad gedrückt) nach oben und unten ziehen |
| Ein Bauteil wählen | Anklicken (ein Klick, der sich um weniger als einige Pixel bewegt) |
| Das ganze Modell ansehen | Die Schaltfläche Einpassen am rechten Ende der Ansichtsleiste |
:::

:::touch
| Ziel | So geht's |
|---|---|
| Ums Modell drehen | Mit einem Finger ziehen |
| Verschieben | Mit zwei Fingern ziehen |
| Zoomen | Mit zwei Fingern zusammenziehen |
| Ein Bauteil wählen | Antippen |
| Das ganze Modell ansehen | Die Schaltfläche Einpassen am rechten Ende der Ansichtsleiste |
:::

Der Ansichtswürfel oben rechts (unter der Ansichtsleiste) dreht sich mit dem Modell: Klicken Sie auf eine Fläche, Kante oder Ecke, um von dort zu schauen. Ziehen Sie ihn zum Drehen, oder klicken Sie auf seine Hausschaltfläche, um zum Start zurückzukehren. Siehe [Der Ansichtswürfel](topic:view-cube).

Das Modell dreht sich um die Mitte der Ansicht, und das Rad zoomt zur Mitte der Ansicht, nicht zum Zeiger. Um eine Ecke genau anzusehen, verschieben Sie sie zuerst in die Mitte und zoomen dann.

## In Grundriss und Ansicht

Diese Ansichten blicken gerade auf das Modell und lassen sich nicht drehen.

:::mouse
| Ziel | So geht's |
|---|---|
| Verschieben | Mit der linken oder der rechten Taste ziehen |
| Zoomen | Am Rad drehen, oder mit der mittleren Taste nach oben und unten ziehen |
| Ein Bauteil wählen | Anklicken |
:::

:::touch
| Ziel | So geht's |
|---|---|
| Verschieben | Mit einem Finger ziehen |
| Zoomen | Mit zwei Fingern zusammenziehen (Ziehen mit zwei Fingern verschiebt ebenfalls) |
| Ein Bauteil wählen | Antippen |
:::

## Auf einem Mac-Trackpad

:::mac
- **Zoomen:** mit zwei Fingern nach oben oder unten wischen, oder zusammenziehen. Beides erreicht die Ansicht als Zoomen.
- **Drehen (3D):** Trackpad drücken und mit einem Finger ziehen. Wenn Sie Tippen zum Klicken verwenden, funktioniert auch Doppeltippen und Ziehen, sofern Ziehen in **Systemeinstellungen, Bedienungshilfen, Zeigesteuerung, Trackpad-Optionen** aktiviert ist.
- **Verschieben (3D):** {{key:Shift}} halten und ziehen. Auch das Halten von {{key:Ctrl}} oder {{key:Mod}} beim Ziehen verschiebt. Ein Zwei-Finger-Klick ist ein Rechtsklick, aber Ziehen damit ist auf einem Trackpad umständlich.
- **Verschieben (Grundriss und Ansicht):** einfach ziehen.
- Eine Magic Mouse hat keine mittlere Taste: Verwenden Sie zum Verschieben das Ziehen mit {{key:Shift}} und zum Zoomen einen Wisch auf ihrer Oberfläche.
:::

Mehr über Rechtsklick und Verschieben ohne Maus: [Tasten, Mäuse und Trackpads](common:keys).

## Grundriss und Ansicht erleichtern das Setzen

In {{ui:3D}} können sich Schnittpunkte auf verschiedenen Ebenen auf dem Bildschirm überlagern, und ein Klick geht zum nächsten Punkt. In {{ui:Grundriss}} und {{ui:Ansicht}} lassen sich nur die Punkte der Ebene oder Rasterlinie wählen, auf die Sie schauen.

1. Wählen Sie {{ui:Grundriss}} und dann eine Ebene in der Liste neben den Schaltflächen. Die Ansicht blickt auf diese Ebene hinunter; alles mehr als 1.5 m darüber wird abgeschnitten.
2. Oder wählen Sie {{ui:Ansicht}} und dann eine Buchstabenrasterlinie („Raster A“, „Raster B“ …). Die Ansicht blickt geradewegs auf diese Linie. Nur Stahl innerhalb ihrer Tiefe wird angezeigt (je 1 m zu jeder Seite, sofern Sie nicht [eine andere Tiefe festlegen](topic:elevation-depth)). Ein Feld {{ui:Höhe}} erscheint in der Ansichtsleiste.

Ansichten gibt es nur auf Buchstabenrasterlinien. Um an einer Linie nummerierter Raster zu arbeiten (einem Rahmen von A bis B), verwenden Sie {{ui:3D}} oder setzen Sie durch Eingabe im Formular {{ui:Nach Raster hinzufügen}}. Siehe [Stützen, Träger und Aussteifungen setzen](topic:place-members#place-by-grid-without-clicking).

## Auswählen

- Klicken Sie auf ein Bauteil, um es zu wählen. Es erhält die Hervorhebungsfarbe, und der Bereich {{ui:Eigenschaften}} zeigt es an.
- Klicken Sie auf leeren Raum oder drücken Sie {{key:Esc}}, um die Auswahl aufzuheben.
- Stahl hat Vorrang vor Beton: Ein Klick auf eine Stütze in einem durchsichtigen Fundament wählt die Stütze. Klicken Sie auf das Fundament abseits der Stütze oder auf eine seiner Bewehrungen, um das Fundament zu wählen.
- Ein Klick auf eine Schraube oder eine Kopfplatte wählt ihren Anschluss.
- In Grundriss und Ansicht lassen sich abgeschnittene Bauteile nicht anklicken.
- Halten Sie {{key:Shift}} (oder {{key:Ctrl}} oder {{key:Mod}}) und klicken Sie, um ein Bauteil zur Auswahl hinzuzufügen oder daraus zu entfernen. {{key:Mod+A}} wählt alles aus. Eine Fensterauswahl (einen Kasten aufziehen) gibt es noch nicht. Was Sie mit mehreren tun können: [Kopieren, Einfügen und Duplizieren](topic:copy-paste).

Sie können auch aus Listen wählen: Klicken Sie auf eine Marke in {{ui:Positionsnummern}} links, auf eine Positionsnummer im Reiter {{ui:Stückliste}} oder auf {{ui:Wählen}} neben einer Zeile in {{ui:Probleme}}.

## Wenn die Ansicht falsch aussieht

- Modell verloren? Wählen Sie die Schaltfläche Einpassen.
- Die Ansicht ist leer oder grau mit einer Meldung zu WebGL: Siehe [Fehlerbehebung](topic:troubleshooting#the-3d-view-is-missing).
- Alles funktioniert ohne die 3D-Ansicht, außer dem Klicken darin: Die Bereiche, Berichte und Exporte laufen alle, und {{ui:Nach Raster hinzufügen}} setzt Stäbe durch Eingabe.

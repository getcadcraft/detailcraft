---
title: Menüs, Tasten und Maus
summary: Wählen Sie einen Menüstil, der zu Ihrer bisherigen Arbeitsweise passt, geben Sie jedem Befehl eine eigene Taste, verschieben Sie Befehle zwischen Menüband-Registerkarten und legen Sie fest, was das Rad und die Maustasten tun.
keywords: Menüstil, Menüs, Menüband, Symbolleiste, Befehlszeile, Tastenkürzel, Shortcuts, Tasten, anpassen, neu belegen, Maus, Rad, umkehren, Zoomrichtung, mittlere Taste, rechte Taste, verschieben, Drehen, exportieren, importieren, Umstieg, vertraut, Klassisches Zeichnen, Stahlbau-Menüband
from: b388f564
---

Die Befehle von DetailCraft sind gleich, wie Sie sie erreichen. Ein **Menüstil** bestimmt nur, wo sie auf dem Bildschirm stehen, wie sie dort heißen und mit welchen Tasten sie laufen. Wählen Sie einen unter {{ui:Einstellungen}} ({{key:Mod+,}}) › {{ui:DetailCraft}} › {{ui:Menüs, Tasten und Maus}}. Die Änderung wirkt sofort, und dieser Browser merkt sie sich.

## Die drei Stile

| Stil | Was Sie bekommen |
|---|---|
| {{ui:DetailCraft}} | Die eigene Symbolleiste von DetailCraft ({{ui:Datei}}, {{ui:Bearbeiten}}, {{ui:Platzieren}}, {{ui:Anschlüsse}}, {{ui:Ausgabe}}) und ihre Einzeltasten: {{key:V}} wählen, {{key:B}} Träger, {{key:C}} Stütze, {{key:R}} Aussteifung, {{key:P}} Blech, {{key:F}} Fundament, {{key:S}} Treppe. Der Start. |
| {{ui:Klassisches Zeichnen}} | Für Leute, die Befehle eingeben: ein kleines Menüband ({{ui:Start}}, {{ui:Ansicht}}, {{ui:Ausgabe}}) und eine Befehlszeile. Geben Sie BEAM, COLUMN, BRACE, PLATE, FOOTING, STAIR, ENDPLATE, BASEPLATE, SHEARTAB, SPLICE, GUSSET, U (Rückgängig), ZOOM, PLAN, 3D, DRAWINGS, NC oder HELP ein und drücken Sie {{key:Enter}}. {{key:Enter}} bei leerer Eingabe wiederholt den letzten Befehl, {{key:Esc}} löscht sie. Beginnen Sie überall zu tippen, und die Buchstaben gehen an die Befehlszeile. Die mittlere Taste verschiebt die Ansicht. In 3D drehen {{key:Shift}} und die mittlere Taste das Modell, und ein Ziehen mit links oder rechts tut nichts. |
| {{ui:Stahlbau-Menüband}} | Registerkarten, so wie Stahldetaillierungsprogramme sie anordnen: {{ui:Modellierung}} (Stäbe, Beton, Treppen), {{ui:Detaillierung}} (Anschlüsse), {{ui:Bearbeiten}}, {{ui:Zeichnungen}} (Zeichnungen und Berichte), {{ui:Fertigung}} (NC-Dateien, IFC) und {{ui:Ansicht}}, mit einem Menü {{ui:Datei}} und Schnellschaltflächen rechts. Die Einzeltasten bleiben. Die mittlere Taste verschiebt die Ansicht. In 3D dreht die linke Taste das Modell. |

Jeder Stil behält {{key:Mod+Z}}, {{key:Mod+Y}}, {{key:Mod+S}}, {{key:Mod+O}}, {{key:Mod+C}}, {{key:Mod+X}}, {{key:Mod+V}}, {{key:Mod+Shift+V}}, {{key:Mod+D}} und {{key:Mod+A}}. Die Menübänder enthalten außerdem die Schaltflächen {{ui:3D}}, {{ui:Grundriss}}, {{ui:Ansicht}} und {{ui:Einpassen}} der Ansichtsleiste.

:::tip
Eine Taste, die zum eigenen Layout von DetailCraft gehört, aber in Ihrem Stil einem anderen Befehl zugewiesen ist, tut nichts. Die Statuszeile sagt, wohin ihr Befehl gewandert ist („In Mein Stahlbau-Menüband ist Stütze Ctrl+Alt+C“). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} und die Pfeiltasten behalten immer ihre Bedeutung. Solange ein Stab halb gesetzt ist oder eine Kopie dem Zeiger folgt, gehören Buchstaben DetailCraft.
:::

## Was der Stilwechsel ändert

Ein Stil ändert mehr als nur die Position der Schaltflächen. Er kann auch Ihre Tastenkürzel und das ändern, was die Maustasten tun. Unter den Stilkarten listet {{ui:Einstellungen}} auf, was der gewählte Stil bewirkt: was auf dem Bildschirm steht, was ein Ziehen in 3D tut, welche Tasten verschieben, das Rad und die Tastatur. Das Bildschirmlayout unter {{ui:Einstellungen}} › {{ui:Allgemein}} › Layout ist eine eigene Wahl. Ein Layout mit „Ribbon“ im Namen ist nicht dasselbe wie ein Menübandstil.

:::tip
**Ein Linksziehen dreht das 3D-Modell nicht mehr?** {{ui:Klassisches Zeichnen}} tut das mit Absicht, wie die Programme, denen es folgt. In diesem Stil halten Sie {{key:Shift}} und ziehen mit der mittleren Taste, um zu drehen, oder Sie verwenden den Ansichtswürfel. Um das Drehen mit der linken Taste zurückzubekommen, wählen Sie den eigenen Stil der App (die erste Karte), oder klicken Sie auf {{ui:Anpassen…}}, öffnen {{ui:Maus}} und stellen die linke Taste unter {{ui:Ziehen in den 3D-Ansichten}} auf Drehen.
:::

## Eigenen Stil erstellen

1. Wählen Sie den Stil, der Ihren Wünschen am nächsten kommt, und klicken Sie auf {{ui:Anpassen…}}.
2. Suchen Sie unter {{ui:Tasten und Menüs}} einen Befehl (das Suchfeld hilft). Klicken Sie auf {{ui:Taste hinzufügen}} und drücken Sie die Taste oder zwei Tasten nacheinander für ein Zweibuchstabenkürzel. Klicken Sie auf eine Taste, um sie zu entfernen.
3. Bei einem Menüband verschiebt {{ui:Wo er steht}} den Befehl in eine andere Registerkarte und Gruppe, in das Menü {{ui:Datei}} oder zu {{ui:Nur Tasten}}.
4. Unter {{ui:Maus}} legen Sie das Rad, die Tasten, die den Grundriss und die Ansichten verschieben, und was jede Taste in der 3D-Ansicht tut, fest.
5. Geben Sie dem Stil einen Namen und klicken Sie auf {{ui:Speichern}}.

Das Speichern eines eingebauten Stils macht eine eigene Kopie („Mein Stahlbau-Menüband“). Der eingebaute Stil ändert sich nie. Eine Taste, die zwei Befehlen zugewiesen ist, wird rot angezeigt und muss behoben werden, bevor Sie speichern können.

## Maus

- **Mausrad**: {{ui:Nach oben scrollen vergrößert}} (der Start) oder {{ui:Nach oben scrollen verkleinert}}, und wie schnell. Ein Trackpad-Zusammenziehen zoomt immer in die Richtung, in der sich Ihre Finger bewegen.
- **Grundriss und Ansichten verschieben mit**: der mittleren Taste, der rechten Taste oder beiden. Mit dem Werkzeug {{ui:Wählen}} zeichnet die linke Taste immer ein Auswahlfenster.
- **Ziehen in der 3D-Ansicht**: {{ui:Eigene je Ansicht}} behält die Schaltflächen von DetailCraft (links dreht, Mitte zoomt, rechts verschiebt). Oder Sie stellen jede Taste auf Drehen, Verschieben, Zoomen oder nichts. {{key:Shift}} mit einer Taste, die dreht oder verschiebt, tauscht die beiden.

## Mitnehmen

{{ui:Exportieren}} speichert den verwendeten Stil als kleine Datei `.ccinput.json`. {{ui:Importieren…}} fügt eine hinzu, von einem anderen Computer oder aus dem Team. Eine importierte Datei kann nur auf Befehle von DetailCraft verweisen: Alles andere darin wird weggelassen und in der Statuszeile gezählt. {{ui:Diesen Stil löschen}} entfernt einen eigenen.

:::note
Diese Einstellungen bleiben in diesem Browser. {{ui:Diesen Stil in jeder App verwenden}} unter den Stilkarten lässt jede App im passenden Stil öffnen (eigene Symbolleiste, Menüband oder Klassisches Zeichnen), mit den Änderungen, die Sie in jeder App gemacht haben. DetailCraft hat keinen Menüleistenstil: Wenn für alle Apps die Menüleiste einer anderen App gewählt ist, behält DetailCraft seine eigene Symbolleiste.
:::

Siehe auch: [Tasten und Mausaktionen](topic:keyboard) · [DetailCraft-Einstellungen](topic:settings) · [Umstieg von anderer Detaillierungssoftware](topic:coming-from)

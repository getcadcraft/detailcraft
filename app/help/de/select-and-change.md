---
title: Auswahl per Fenster, Verschieben, Drehen, Spiegeln, viele ändern
summary: Ein Fenster ziehen, um auszuwählen, ausgewählte Teile ziehen, um sie zu verschieben, die Auswahl (oder eine Kopie davon) verschieben, drehen oder spiegeln, oder Profil, Material, Position oder Drehung vieler Stäbe auf einmal ändern.
keywords: Lasso, Zaun, freihändige Auswahl, ziehen, Drag and Drop, durch Ziehen verschieben, Fang, Fenster, Kreuzen, Kastenauswahl, Ziehauswahl, viele wählen, verschieben, drehen, spiegeln, Kopie, viele ändern, mehrere Stäbe, Profil, Material, Position, Drehung, variiert, Rasterlinie
from: 3898a008
---

Jeder dieser Schritte ist ein Rückgängig-Schritt: Ein {{key:Mod+Z}} nimmt alles zurück.

## Mit einem Fenster auswählen

- In {{ui:Grundriss}} und {{ui:Ansicht}} ziehen Sie mit der linken Taste von einer leeren Stelle aus. In {{ui:3D}} halten Sie {{key:Shift}} und ziehen (ein einfaches Ziehen dreht das Modell).
- Ziehen Sie **nach rechts** für ein Fenster: Es nimmt alles, was vollständig innen liegt, mit einer durchgezogenen Kante.
- Ziehen Sie **nach links** für ein Kreuzungsfenster: Es nimmt alles, was es berührt, gestrichelt dargestellt.
- Halten Sie {{key:Shift}} beim Beginn des Ziehens, um zur Auswahl hinzuzufügen, statt sie zu ersetzen.
- Ein Grundriss oder eine Ansicht bietet nur an, was sie zeigt: Teile, die über dem Grundriss abgeschnitten sind, oder die weiter vom Raster der Ansicht entfernt liegen als ihre [Tiefe](topic:elevation-depth) (1 m, sofern Sie nichts anderes festlegen), werden nicht erfasst.
- {{key:Esc}} während des Ziehens verwirft das Fenster.

### Lasso

Wählen Sie unter {{ui:Ziehen zum Wählen}} in den [DetailCraft-Einstellungen](topic:settings) **Lasso**, dann zeichnet dasselbe Ziehen eine freihändige Linie statt eines Rechtecks.

- Seine erste seitliche Bewegung entscheidet, wie es auswählt: **nach rechts** alles, was vollständig innen liegt (durchgezogene Linie), **nach links** alles, was es berührt (gestrichelt).
- Drücken Sie während des Ziehens {{key:Space}}, um zwischen innen, berührend und **Zaun** zu wechseln. Der Zaun ist eine offene Linie, die alles nimmt, was sie kreuzt (gepunktet, orange).
- {{key:Shift}} zum Hinzufügen und {{key:Esc}} zum Verwerfen funktionieren wie beim Fenster.

:::touch
Auf einem Touchscreen verschiebt ein Finger den Grundriss und die Ansicht wie bisher. Wählen Sie Teile durch Antippen aus.
:::

Im {{ui:Grundriss}} und in der {{ui:Ansicht}} verschieben Sie mit der rechten oder mittleren Taste, während das Werkzeug {{ui:Wählen}} aktiv ist.

## Teile durch Ziehen verschieben

1. Wählen Sie zuerst die Teile aus (Klick, {{key:Shift}}+Klick oder ein Fenster).
2. Drücken Sie auf einem der ausgewählten Teile und ziehen Sie. Die ganze Auswahl bewegt sich. Eine gestrichelte Umrisslinie zeigt, wohin sie geht.
3. Lassen Sie los, um sie abzusetzen. {{key:Esc}}, bevor Sie loslassen, legt alles zurück.

- In {{ui:3D}} und {{ui:Grundriss}} bewegen sich die Teile über die Ebene. Halten Sie in {{ui:3D}} beim Beginn des Ziehens {{key:Mod}}, um sie stattdessen nach oben und unten zu bewegen.
- In der {{ui:Ansicht}} bewegen sie sich innerhalb der Ansicht: entlang der Rasterlinie und nach oben und unten.
- Das Teil, das Sie halten, rastet auf einem Rasterschnittpunkt ein, wenn sein Ende weniger als einige Pixel davon entfernt ist. Der Schnittpunkt leuchtet dann auf, und die Statusleiste nennt ihn. Sonst geht das Verschieben in 10-mm-Schritten.
- Drücken auf einem nicht ausgewählten Teil dreht oder verschiebt weiterhin die Ansicht. Ein Ziehen verschiebt also nie versehentlich etwas.
- Das Ziehen ist ein Rückgängig-Schritt, wie {{ui:Verschieben}}. Anschlüsse folgen ihren Stäben.

## Eine Eigenschaft bei vielen Stäben ändern

Wählen Sie zwei oder mehr Stäbe. Unter **Bei allen ändern** im Bereich {{ui:Eigenschaften}}:

- {{ui:Profil}}, {{ui:Position}}: für die Träger, Stützen und Aussteifungen darunter.
- {{ui:Blechdicke (mm)}} und {{ui:Blechbreite (mm)}}: für die Bleche.
- {{ui:Material}} und {{ui:Drehung (°)}}: für alle.

Ein Feld zeigt **Variiert**, wenn die Stäbe nicht übereinstimmen. Wählen oder tippen Sie einen Wert, und jeder Stab, auf den er zutrifft, übernimmt ihn. Die Statusleiste sagt, wie viele geändert wurden und wie viele ihren eigenen Wert behalten haben.

Zahlenfelder im Bereich {{ui:Eigenschaften}} nehmen auch eine Berechnung an: `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. Eine Berechnung, die nicht gelesen werden kann, wird abgelehnt, und die Statusleiste sagt, wo der Fehler liegt.

## Verschieben, drehen oder spiegeln

Wählen Sie Stäbe und Fundamente (auch ein einzelnes funktioniert), dann verwenden Sie **Verschieben, drehen, spiegeln** im Bereich {{ui:Eigenschaften}}. Anschlüsse werden nicht eigens verschoben: Sie folgen ihren Stäben. Wenn Sie einen Träger verschieben, aber nicht seine Stütze, sagt die Statusleiste, wie viele Anschlüsse jetzt ein verschobenes Teil mit einem nicht verschobenen verbinden. [Probleme](topic:troubleshooting) sagt, ob sie nicht mehr passen.

- **Verschieben:** Geben Sie x, y und z in Millimetern ein und wählen Sie {{ui:Verschieben}}. Oder wählen Sie {{ui:Zwei Punkte wählen}} (oder drücken Sie {{key:M}}): Klicken Sie auf den Rasterschnittpunkt, von dem aus verschoben wird, und dann auf den Zielpunkt. Eine gestrichelte Umrisslinie folgt dem Zeiger.
- **Drehen im Grundriss:** Geben Sie den Winkel ein (gegen den Uhrzeigersinn, von oben gesehen) und wählen Sie, um was gedreht wird: die Mitte der Auswahl oder einen Rasterschnittpunkt. Stützen drehen sich mit dem Rahmen.
- **Spiegeln:** Wählen Sie eine Rasterlinie als Spiegelachse. Das Spiegelbild ist dasselbe Profil, anders herum gedreht: Ein I-Profil behält seine Flansche, ein U-Profil zeigt in die andere Richtung (oben und unten tauschen), und Löcher und Ausklinkungen gehen mit dem Teil mit.
- Setzen Sie den Haken bei **Original behalten (Kopie erstellen)**, um die Auswahl dort zu lassen und eine Kopie zu verschieben, zu drehen oder zu spiegeln. Ihre Anschlüsse kommen mit, wenn {{ui:Kopfplatten und Fußplatten mit ihren Stäben kopieren}} in den [DetailCraft-Einstellungen](topic:settings) aktiviert ist.

Drehen erfolgt um eine vertikale Linie, und Spiegeln liegt in einer vertikalen Ebene. Ebenen bleiben daher waagerecht und Fundamente aufrecht.

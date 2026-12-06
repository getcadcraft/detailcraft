---
title: IFC exportieren zur Koordination
summary: Eine IFC-4.3- oder IFC4-Datei des gesamten Modells schreiben, mit Stahl, Schrauben, Fundamenten und Bewehrung, zum Teilen mit Architekten, Ingenieuren und anderer Software.
keywords: ifc, ifc4, ifc 4.3, ifc4x3, IFC-Version, ifc2x3, BIM, exportieren, importieren, IFC importieren, Löcher, Schrauben, lose Schrauben, Öffnungen, Verbindungsmittel, Koordination, Modellaustausch, step, openBIM, Kollision, Betrachter
from: 04c2af1a
---

Der IFC-Export schreibt das gesamte Modell als eine IFC-Datei, IFC 4.3 oder IFC4, die BIM-Software und IFC-Betrachter öffnen können.

## Exportieren

1. Wählen Sie {{ui:IFC}} in der Gruppe {{ui:Ausgabe}}.
2. Wählen Sie die {{ui:IFC-Version}}: {{ui:IFC 4.3 (ADD2)}} oder {{ui:IFC4 (ADD2 TC1)}}. Die zuletzt gewählte ist hervorgehoben.
3. Der Browser lädt `<name>.ifc` herunter. Bei IFC4 sagt die Statusleiste, was hineingekommen ist, zum Beispiel „IFC4 exportiert: 25 Bauteile, 88 Verbindungsmittel, 7 Fundamente, 132 Bewehrungsstäbe.“

IFC 4.3 wird zuerst als IFC4 geschrieben und dann mit jedem Wert gegen das Schema 4.3 geprüft und auf 4.3 umgestellt. Nichts wird ohne Hinweis weggelassen: Hat die Umstellung etwas anzumerken, zeigt die Statusleiste, wie viele Hinweise es gibt, und die ersten wenigen.

Hat das Modell keine Bauteile, Fundamente oder Bewehrungsstäbe, sagt die Statusleiste „Noch nichts zu exportieren.“

## Was in der Datei steht

| In DetailCraft | In der IFC-Datei |
|---|---|
| Jede Ebene | Ein Geschoss (IfcBuildingStorey), unter einem Projekt, Gelände und Gebäude |
| Raster | Ein IfcGrid mit seinen Achsen und Beschriftungen |
| Stützen, Träger, Aussteifungen | IfcColumn, IfcBeam, IfcMember (Aussteifung), jeweils eine Extrusion einer Standard-Profilform mit ihren echten Abmessungen |
| Bleche, Kopfplatten, Fußplatten | IfcPlate |
| Löcher und Ausklinkungen | Öffnungen (IfcOpeningElement), aus dem Bauteil geschnitten |
| Ein Stab und seine geschweißten Bleche | Eine Baugruppe (IfcElementAssembly), mit der Montagemarke gekennzeichnet |
| Schrauben und Ankerstangen | IfcMechanicalFastener mit Durchmesser und Länge |
| Fundamente | IfcFooting (Einzelfundament), mit dem Betontext als Material |
| Jeder Bewehrungsstab | IfcReinforcingBar mit seiner Stabmarke, Durchmesser, Fläche und Länge, entlang seiner echten Mittellinie mit echten Bögen an den Biegungen geführt |

Die Kennzeichnung jedes Bauteils ist seine Positionsnummer. Jedes Element trägt außerdem einen Eigenschaftssatz „DetailCraft“ mit seinen Marken, dem Profil und dem Gewicht. Jedes Element liegt im höchsten Geschoss am oder unter seinem tiefsten Punkt. Materialien werden nach Güte gruppiert.

## Stabile IDs für erneute Exporte

Die IFC-ID (GlobalId) jedes Elements wird aus dem Modellnamen und der eigenen ID des Elements im Modell berechnet. Exportieren Sie dasselbe Modell zweimal, stimmen die IDs überein, sodass Software, die Versionen vergleicht, erkennen kann, was sich geändert hat.

:::warning
Eine Umbenennung des Modells ändert jede ID. Behalten Sie den Modellnamen zwischen den Herausgaben eines Projekts bei.
:::

## Prüfen

Die IFC-Dateien von DetailCraft werden in der Testsuite von einem unabhängigen IFC-Leser wieder eingelesen. Programme unterscheiden sich darin, wie sie IFC lesen. Öffnen Sie die Datei daher in der Software Ihres Teams, bevor Sie sich darauf verlassen. Die App BimCraft von CadCraft öffnet IFC-Dateien ebenfalls.

## Noch nicht

- Anschlüsse, Fundamente und Bewehrung aus einer IFC-Datei übernehmen. {{ui:IFC importieren}} übernimmt Träger, Stützen, Stäbe, Bleche, Raster, Ebenen, Löcher, Ausklinkungen und Schrauben und listet auf, was weggelassen wurde.
- Analytische oder statische Berechnungsdaten.
- Alles andere als die IFC4-Referenzansicht.

## Import

{{ui:IFC importieren}} in der Gruppe {{ui:Datei}} (oder das Ablegen einer `.ifc`-Datei auf der Ansicht) erstellt ein neues Modell aus einer IFC2X3- oder IFC4-Datei:

- **Träger, Stützen, Stäbe (Aussteifungen) und Bleche**, deren Körper ein extrudiertes Profil ist, das DetailCraft kennt, passend zum Katalog oder als eigenes Profil übernommen; **Raster** und **Ebenen** aus Raster und Geschossen der Datei.
- **Löcher:** jede runde Öffnung (IfcOpeningElement), die ein übernommenes Bauteil durchbricht, rechtwinklig zu einer der Flächen des Bauteils: Steg oder Flansche eines I- oder U-Profils, die Wände eines Rohrs, eine Platte, die Schenkel eines Winkels. Ein Loch durch beide Wände eines Rohrs wird nur einmal übernommen.
- **Ausklinkungen:** eine rechteckige Öffnung, die von einem Ende aus die volle Breite eines I- oder U-Profils einnimmt, von oben nach unten oder von unten nach oben.
- **Schrauben:** jedes IfcMechanicalFastener oder IfcFastener, mit Durchmesser, Länge, Güte und Art (Schraube oder Ankerstange), als **lose Schraube**. Lose Schrauben erscheinen in der Ansicht, der Stückliste und dem IFC-Export und bleiben an ihrem Ort, wenn Sie Stäbe verschieben. Der Bereich {{ui:Eigenschaften}} zählt bei nichts Ausgewähltem die losen Schrauben und hat {{ui:Lose Schrauben entfernen}} für den Fall, dass Sie stattdessen Anschlüsse hinzufügen.

Der Bericht listet alles Übrige nach Klasse mit dem Grund für das Weglassen auf: Wände und Decken, Fundamente und Bewehrungsstäbe, Langlöcher, Löcher in runden Rohren, Anschlüsse (eine IFC-Datei enthält deren Bleche und Schrauben, nicht die Regel, die sie erzeugt hat).

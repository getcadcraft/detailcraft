---
title: Übersichts- und Montagezeichnungen
summary: Pläne, Ansichten und eine Montagezeichnung je Montagemarke aus dem Modell erstellen, auf Blättern von A4 bis A1 oder ANSI B bis D, mit Revisionsbuchstaben herausgeben und als PDF, DWG oder DXF herunterladen.
keywords: verdeckte Linien, Ausblenden verdeckter Linien, gestrichelt, Revisionswolke, Wolken, Revisionsdreieck, Ankerschraubenplan, Ankerstangen, Stangenliste, Fußplattenliste, Abstecken, herausgeben, Revision, Rev, Revisionstabelle, erneut herausgeben, Herausgabeprotokoll, Transmittal, dwg, dxf, CAD-Datei, Zeichnungen exportieren, Zeichnungen, Übersicht, Montage, Plan, Ansicht, Montagezeichnung, Blattgröße, Papiergröße, A4, A3, A2, A1, ANSI B, ANSI C, ANSI D, Tabloid, 11 x 17, 22 x 34, pdf, drucken, Maßstab, Schriftfeld, Modellreferenz
from: 79c5b0db
---

Wählen Sie {{ui:Zeichnungen}} in der Gruppe {{ui:Ausgabe}}. DetailCraft erstellt den gesamten Satz aus dem Modell, so wie es jetzt ist. Nichts wird gespeichert: Ändern Sie das Modell, öffnen Sie {{ui:Zeichnungen}} erneut, und der Satz wird neu erstellt.

## Was im Satz enthalten ist

- **Pläne**, einer je Ebene, die etwas enthält, Blick von oben.
- **Ansichten**, eine je Rasterlinie mit den Bauteilen innerhalb ihrer Tiefe davon: je 1 m zu jeder Seite, sofern Sie nicht [eine andere Tiefe festlegen](topic:elevation-depth). Das Blatt nennt die Tiefe unter seinem Titel.
- **Der Ankerschraubenplan**, wenn das Modell Fußplatten enthält: jede Fußplatte von oben gesehen mit ihrer Stütze und den Ankerstangen, die Raster mit ihren Maßen, ein typisches Detail jedes Stangenmusters (BP1, BP2 …) mit dem Stangenabstand und den Randabständen, und zwei Listen: die Ankerstangen nach Positionsnummer (R1, R2 …: Menge, Durchmesser, Länge, Überstand über der Platte, Einbindetiefe, Güte) und die Fußplatten nach Raster (Stütze, Muster, Platte, Stangen, Oberkante Platte). Eine Stütze außerhalb des Rasters wird über ihre Koordinaten eingeordnet.
- **Montagezeichnungen**, eine je Montagemarke: Vorder-, Draufsicht und Endansicht, kettenförmige Maße zu Löchern und Plattenkanten, die Teileliste, lose Schrauben und Stangen sowie Hinweise zu Schweiß- und Lochnähten. Jede geschweißte Platte hat in der Vorderansicht ein Kehlnahtsymbol (AWS A2.4): Der Pfeil zeigt auf die Verbindung, das Dreieck unter der Bezugslinie bedeutet die Pfeilseite, die Zahl links davon ist die Schweißnahtgröße in mm, und ein Kreis dort, wo der Pfeil auf die Linie trifft, bedeutet ringsum.

**Verdeckte Linien.** Pläne und Ansichten lassen die Linien eines Bauteils weg, wo ein Bauteil, das ganz vor ihm liegt, es verdeckt (ein Träger, von vorn gesehen hinter einer Stütze). Montagezeichnungen zeichnen eine Platte gestrichelt, wo das Hauptbauteil sie verdeckt: hinter dem Steg in der Vorderansicht (von der −u-Seite des Bauteils gesehen), unter dem oberen Flansch in der Draufsicht. Bauteile in gleicher Tiefe oder mit überlappender Tiefe werden beide voll gezeichnet.

Jedes Blatt hat ein Schriftfeld mit der Zeichnungsnummer, dem Maßstab, dem Modellnamen, dem Datum, der Blattnummer mit der Blattgröße und der Modellreferenz: einem Code aus dem gespeicherten Modell, damit ein Ausdruck dem Modell zugeordnet werden kann, aus dem er stammt.

## Blattgröße wählen

Wählen Sie die Größe in der Liste oben im Fenster {{ui:Zeichnungen}}: {{ui:A4}}, {{ui:A3}}, {{ui:A2}}, {{ui:A1}}, {{ui:ANSI B}} (11 × 17 in), {{ui:ANSI C}} (17 × 22 in) oder {{ui:ANSI D}} (22 × 34 in). Jedes Blatt ist quer. Der Satz wird sofort auf der neuen Größe neu erstellt, und dieselbe Größe gilt für Werkstattzeichnungen. Sie steht auch in den [DetailCraft-Einstellungen](topic:settings#drawings), und dieser Browser merkt sie sich.

- Ein größeres Blatt zeichnet in einem größeren Maßstab. Die Maßstäbe sind immer Normmaßstäbe (1:10, 1:20, 1:25, 1:50, 1:100 und so weiter).
- Die Schrift bleibt auf jedem Blatt gleich groß, damit sie beim Drucken lesbar bleibt.
- Auf einem kleinen Blatt kann eine lange, schmale Montage über ihre Tiefe einen größeren Maßstab bekommen als über ihre Länge. Der Ansichtstitel nennt dann beide Maßstäbe, und die Maße haben Vorrang.

## Zeichnungen herausgeben und Revisionen

Die Zeile über der Vorschau zeigt, in welchem Stand das angezeigte Blatt ist: **Noch nicht herausgegeben**, **Rev B, herausgegeben … ; seitdem unverändert** oder, in Rot, **Seit Rev B geändert: muss neu herausgegeben werden**. Die Blattliste kennzeichnet herausgegebene Blätter mit ihrer Revision und die, die neu herausgegeben werden müssen.

- Geben Sie an, wofür die Herausgabe gedacht ist (sie beginnt mit „Für die Fertigung herausgegeben“), und wählen Sie {{ui:Dieses Blatt herausgeben}}, oder {{ui:Geänderte Blätter herausgeben}} für jedes Blatt, das neu ist oder seit der letzten Herausgabe geändert wurde.
- Die erste Herausgabe eines Blattes ist Revision A, dann B, C und so weiter (I und O werden übersprungen).
- Das Schriftfeld zeigt die Zeichnungsnummer mit ihrer Revision („A-B1  rev B“), und eine Revisionstabelle daneben listet die neuesten Herausgaben auf: Revision, Datum und Beschreibung. Auf einem kleinen Blatt erscheinen so viele, wie hineinpassen.
- Ein Blatt „ändert sich“, wenn sich das darauf Gezeichnete ändert: ein verschobener Stab, ein neues Loch, eine neu nummerierte Position. Das Datum, die Blattanzahl und die Revisionstabelle selbst zählen nicht. Eine Änderung der Blattgröße ändert jedes Blatt.
- Das Herausgabeprotokoll wird in der Modelldatei gespeichert, und eine Herausgabe ist ein Rückgängig-Schritt. Die [KISS-Datei](topic:kiss-export) enthält die neueste Revision jeder Zeichnung.

### Revisionswolken

Ab der zweiten Herausgabe eines Blattes wird jedes Bauteil oder Fundament, das sich geändert hat, in einer Revisionswolke mit einem Revisionsdreieck gezeichnet, das den Buchstaben trägt.

- Solange sich ein Blatt seit seiner letzten Herausgabe geändert hat, zeigen die Wolken, was sich seitdem geändert hat, mit der kommenden Revision im Dreieck (Rev B herausgegeben und geändert: die Dreiecke zeigen C).
- Sobald Sie es herausgeben, bleiben die Wolken auf dem Blatt dieser Revision, wie in einem gedruckten Satz, bis sich das Blatt erneut ändert.
- Jedes Blatt zeichnet Wolken nur für Änderungen, die es zeigt. Pläne und Ansichten zeichnen keine Löcher oder Ausklinkungen, daher wolken sie einen Stab, der verschoben, gedreht oder in der Größe geändert wurde oder dessen Positionsnummer sich geändert hat. Montagezeichnungen und der Ankerschraubenplan wolken auch neue oder verschobene Löcher und Ausklinkungen.
- Eine neu nummerierte Position zählt: Wenn eine Änderung einen Träger zu einer neuen Montage macht, werden die Träger, deren Position hochgezählt hat (B1 zu B2), auf Plänen und Ansichten mit Wolken versehen.
- Ein gelöschtes Bauteil hinterlässt nichts, das mit Wolken versehen werden könnte.
- Blätter, die vor Einführung der Revisionswolken herausgegeben wurden (DetailCraft 0.4), beginnen ab ihrer nächsten Herausgabe mit Wolken.
- Wolken sind in den PDF-, DXF- und DWG-Downloads enthalten und zählen selbst nie als Änderung.

## Herunterladen

Wählen Sie das Format in der Liste neben den Schaltflächen und dann {{ui:Dieses Blatt}} für das angezeigte Blatt oder {{ui:Alle Blätter}} für den gesamten Satz.

- **PDF**: zum Drucken oder Versenden. {{ui:Alle Blätter}} erstellt ein PDF mit einer Seite je Blatt, jede Seite in der gewählten Größe.
- **DWG** im Format 2018, 2013, 2010, 2007, 2004 oder 2000: zum Öffnen der Blätter in einem CAD-Programm. Wählen Sie für ein älteres Programm ein älteres Format.
- **DXF (R12)**: die Version, die fast jedes CAD-Programm öffnet.

Ein DWG- oder DXF-Blatt wird in voller Größe gezeichnet: Eine Zeichnungseinheit ist auf dem Papier ein Millimeter, daher druckt es im Maßstab 1:1, und jede Ansicht behält den Maßstab, den ihr Titel nennt. Jeder Stift ist eine eigene Ebene: DC-OUTLINE, DC-THICK, DC-THIN, DC-HIDDEN, DC-CENTER, DC-GRID und so weiter, mit seiner Linienstärke (DWG) und seinen Strichen. Wörter sind Text im Textstil DetailCraft (Arial). Maße sind die Linien und Zahlen, die Sie sehen, keine Bemaßungsobjekte. {{ui:Alle Blätter}} legt die DWG- oder DXF-Dateien in eine ZIP-Datei, eine Datei je Blatt.

:::note
DXF R12 hat keine Linienstärken und keine Füllungen: Die Ebenen behalten ihre Namen, daher legen Sie die Stifte beim Plotten nach Ebene fest, und gefüllte Formen fehlen (die Statusleiste zeigt, wie viele).
:::

Drucken Sie mit 100 % (keine Option „Auf Seite anpassen“) auf Papier derselben Größe, wenn die angegebenen Maßstäbe gelten sollen.

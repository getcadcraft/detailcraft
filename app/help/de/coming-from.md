---
title: Umstieg von anderer Detaillierungssoftware
summary: Wie sich die Gewohnheiten eines umfassenden Detaillierungspakets auf DetailCraft abbilden und welche Unterschiede erfahrene Detaillierer überraschen.
keywords: Umstieg, migrieren, vertraut, Arbeitsablauf, Vergleich, Unterschiede, Nummerierung, Bauteile, Katalog, Zeichnungen, Gewohnheiten
from: febdada4
---

Wenn Sie in Tekla Structures detaillieren, wird Ihnen das meiste in DetailCraft vertraut vorkommen: Raster, Ebenen, Profile aus einem Katalog, Bauteile und Baugruppen, Anschlüsse, Nummerierung, NC-Dateien, IFC. Der Umfang ist aber ganz anders: Tekla Structures ist ein vollständiges Produktionssystem, DetailCraft ist eine kleine, frühe Browser-App, die einige Aufgaben durchgängig erledigt. Diese Seite zeigt, wo sich Ihre Gewohnheiten übertragen lassen und wo nicht.

:::tip
Wenn Ihre Hände das Menüband von Tekla Structures kennen, wählen Sie unter {{ui:Einstellungen}} › {{ui:DetailCraft}} › {{ui:Menüs, Tasten und Maus}} den Menüstil {{ui:Stahlbau-Menüband}}: die Registerkarten Modellierung, Detaillierung, Bearbeiten, Zeichnungen, Fertigung und Ansicht, und die mittlere Taste verschiebt die Ansicht. Wenn Sie von AutoCAD kommen und gern Befehle eingeben, fügt {{ui:Klassisches Zeichnen}} eine Befehlszeile hinzu (BEAM, COLUMN, ENDPLATE, ZOOM …). Siehe [Menüs, Tasten und Maus](topic:menus-keys-and-mouse).
:::

## Kurzübersicht

| Gewohnt aus | In DetailCraft |
|---|---|
| Raster mit Koordinaten in einem Rasterdialog anlegen | {{ui:Raster}} im linken Bereich: Beschriftungen und Abstände zwischen den Linien, keine absoluten Koordinaten. Nummerierte Linien verlaufen in die eine Richtung, Buchstabenlinien in die andere |
| Ebenen als Z-Koordinaten des Rasters | Eine eigene Liste {{ui:Ebenen}} mit Name und Höhe je Zeile, die mit {{ui:Ebenen übernehmen}} übernommen wird |
| Punkte beliebig mit Fang wählen | Klicks rasten nur auf Rasterschnittpunkte ein. Punkte abseits des Rasters werden in {{ui:Enden (x, y, z mm)}} eines Stabs eingetragen |
| Die Befehle für Stütze, Träger und Blech | {{ui:Stütze}} ({{key:C}}), {{ui:Träger}} ({{key:B}}), {{ui:Aussteifung}} ({{key:R}}), {{ui:Blech}} ({{key:P}}), {{ui:Fundament}} ({{key:F}}) |
| Dialog mit den Bauteileigenschaften (Doppelklick auf ein Bauteil) | Ein Klick genügt: Der Bereich {{ui:Eigenschaften}} rechts ist immer aktiv. Es gibt keinen Dialog und keine Schaltfläche Ändern oder Übernehmen |
| Position auf der Ebene, Drehung und Tiefeneinstellungen | {{ui:Position}} (Oberkante Stahl, mittig oder unten auf der Linie) und {{ui:Drehung (°)}}. Keine gesonderten horizontalen Versätze |
| Der Profilkatalog | Eine feste Liste mit 2,311 veröffentlichten Größen (AISC W, S, C, L, HSS, Pipe; europäische IPE, HEA, HEB, UPN; britische UB, UC, PFC, EA, UEA, SHS, RHS, CHS sowie kaltgeformte Hohlprofile), dazu parametrische Bleche und Ihre eigenen Querschnitte aus {{ui:Eigenes Profil}} |
| Materialkatalog | Sieben Güten in einer Liste: A992, A36, A572 Gr 50, A500 Gr C, S235, S275, S355 |
| Anwenden einer Anschlusskomponente und ihres Dialogs | Träger wählen, {{ui:Kopfplatten}} wählen. Die Einstellungen erscheinen im Bereich {{ui:Eigenschaften}}. Es gibt nur zwei Anschlüsse: Kopfplatte an den Stützenflansch und Fußplatte |
| Automatischer Anschluss oder Kopieren einer Verbindung auf ähnliche Anschlüsse | Anschluss wählen, {{ui:Auf ähnliche anwenden (n)}} wählen |
| Nummerierung mit Serien und Startnummern | Kein Befehl: Die {{ui:Positionsnummern}} aktualisieren sich nach jeder Änderung selbst, mit festen Präfixen c, b, br, p und C, B, BR, P |
| Schraub- und Lochdialoge | Löcher werden nach Fläche und Position eingegeben. Schrauben entstehen nur aus Anschlüssen |
| Schneid-, Anpass- und Polygonschnitt-Werkzeuge | Ausklinkungen (oben oder unten, an jedem Ende) nur an I-Profilen. Anschluss-Ausklinkungen entstehen automatisch |
| Berichte und Vorlagen | Drei feste Berichte in Registerkarten unten und CSV-Downloads |
| Zeichnungserstellung und Zeichnungsliste | Eine Werkstattzeichnung je Positionsnummer, alle auf einmal erstellt, als Vorschau angezeigt und dann als ein PDF oder Blatt für Blatt heruntergeladen. Nichts wird gespeichert oder bearbeitet |
| NC-Datei-Export | {{ui:NC-Dateien}}: eine DSTV-Datei je Positionsnummer, nur I-Profile und Bleche, gezippt |
| IFC-Export | {{ui:IFC}}: IFC4 des gesamten Modells, mit Bewehrung |
| Bewehrung in jedem Betonbauteil | Bewehrung nur in rechteckigen Einzelfundamenten, mit US-Stabgrößen, mit unterer Matte und Anschlussstäben |
| Modell in einem Projektordner, mehrere Benutzer | Eine Datei `.detailcraft`, die Sie herunterladen. Einzelbenutzer, auf Ihrem Computer |
| Rückgängig-Verlauf | {{key:Mod+Z}} und {{key:Mod+Y}}, bis zu 200 Schritte, bis Sie ein anderes Modell öffnen oder beginnen |

## Unterschiede, über die Umsteiger häufig stolpern

### Positionsnummern ändern sich selbst

Es gibt keinen Nummerierungsschritt. Die Positionsnummern werden nach jeder Änderung neu berechnet und sind daher immer aktuell, sie können sich aber auch neu nummerieren: Fügen Sie eine Stütze hinzu, kann aus dem gestrigen c3 nun c4 werden. Es gibt keinen „Nummerierungsverlauf“, der alte Nummern behält. Vollenden Sie das Modell, dann exportieren Sie Stückliste, NC-Dateien und Werkstattzeichnungen gemeinsam aus einer gespeicherten Datei.

### Die mittlere Maustaste zoomt; sie verschiebt nicht

In der 3D-Ansicht gilt: Ziehen mit der linken Taste dreht, Ziehen mit der rechten Taste verschiebt die Ansicht, das Mausrad zoomt, und Ziehen mit der mittleren Taste zoomt ebenfalls. Halten Sie {{key:Shift}} beim Ziehen mit der linken Taste, verschiebt das die Ansicht ebenfalls. Das Mausrad zoomt zur Mitte der Ansicht, nicht zum Mauszeiger. Es gibt keine Auswahl eines Drehpunkts: Das Modell dreht sich um die Mitte der Ansicht. Siehe [In der 3D-Ansicht navigieren](topic:navigate-3d).

### Stützen zeigen standardmäßig in eine Richtung

Bei Drehung 0 verlaufen die Flansche einer Stütze entlang der Richtung der nummerierten Raster. Träger, die zwischen Buchstabenlinien verlaufen, schließen an den Steg an, und Kopfplatten werden dort abgelehnt („Träger, die an einen Stützensteg anschließen, sind noch nicht umgesetzt“). Drehen Sie diese Stützen um 90°, bevor Sie Anschlüsse hinzufügen.

### Ansichten nur auf Buchstabenlinien

{{ui:Ansicht}} blickt nur entlang der Buchstabenlinien des Rasters. Es gibt keine Ansichten entlang der nummerierten Linien, keine gespeicherten Ansichten und keine Arbeitsebenen. Verwenden Sie {{ui:3D}} oder {{ui:Nach Raster hinzufügen}} für Rahmen auf nummerierten Linien.

### Auswählen, Kopieren und Verschieben

Wählen Sie mehrere Bauteile mit {{key:Shift}}+Klick oder {{key:Mod+A}} und kopieren, ausschneiden, einfügen (auf einem Rasterschnittpunkt, mit einem eingegebenen Versatz oder an gleicher Position) und duplizieren Sie sie, einschließlich der Anschlüsse ([Kopieren, Einfügen und Duplizieren](topic:copy-paste)). Es gibt keine Fensterauswahl, keinen Auswahlfilter, kein Verschieben, Spiegeln oder Anordnen. Eigenschaften ändern Sie je Stab einzeln im Bereich {{ui:Eigenschaften}}.

### Raster ziehen Stäbe nicht mit

Stäbe behalten ihre Koordinaten, wenn Sie den Rasterabstand ändern; nichts wandert mit den Rasterlinien mit. Ändern Sie das Raster, bevor Sie Stahl setzen, oder bearbeiten Sie danach die Endkoordinaten jedes Stabs.

### Anschlüsse werden nicht bemessen

Die beiden Anschlüsse setzen Bleche, Löcher, Schrauben und Schweißnähte nach den Zahlen, die Sie angeben. Es gibt keine Bemessungsprüfung jeder Art, nur Warnungen zu Rand- und Abstandsmaßen (aus EN 1993-1-8 Tabelle 3.3).

### Löcher werden in der 3D-Ansicht nicht ausgeschnitten

Löcher erscheinen als dunkle Stopfen. Sie sind in den NC-Dateien, den Werkstattzeichnungen und der IFC-Datei echte Löcher. Ausklinkungen werden in der Ansicht geschnitten.

### Gewichte sind Bruttogewichte

Das Stahlgewicht zieht Löcher oder Ausklinkungen nicht ab, und das Schraubengewicht ist nicht enthalten.

### Nur Millimeter

Alles wird in Millimetern eingegeben und angezeigt, auch bei AISC-Profilen. Profilnamen behalten ihre veröffentlichte Form (W12x50, HSS6x6x1/4).

### Keine Zeichnungen zu verwalten

Es gibt keine Zeichnungsliste, keinen Zeichnungseditor und keine Übersichts- oder Montagezeichnungen. Eine Werkstattzeichnung wird auf Anforderung erstellt und heruntergeladen. Um sie zu ändern, ändern Sie das Modell und erstellen die Zeichnung neu.

### Es läuft in einem Browser

Speichern lädt eine Datei herunter. Tastenkürzel, die der Browser für sich behält, können nicht verwendet werden. Ihre Modelle verlassen Ihren Computer nie: siehe [Wohin Ihre Dateien gelangen](common:your-files).

## Was Sie weiterhin in Ihrer bisherigen Software erledigen sollten

Heute eignet sich DetailCraft für kleine Rahmen, zum Prüfen einer Idee, zum Unterrichten sowie für NC-Dateien und Werkstattzeichnungen bei einfachen Träger- und Stützenarbeiten. Komplexe Anschlüsse, Übersichtszeichnungen, Montagezeichnungen, Projekte mit mehreren Benutzern und alles, was unter [Was noch nicht umgesetzt ist](topic:not-built-yet) steht, bearbeiten Sie weiterhin in der Software, die Sie jetzt verwenden.

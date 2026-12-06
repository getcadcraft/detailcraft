---
title: Ein Rundgang durch den Bildschirm
summary: Jede Leiste, jeder Bereich und jeder Reiter in DetailCraft nach seinem Namen auf dem Bildschirm und wofür er da ist.
keywords: Bildschirm, Layout, Symbolleiste, Bereiche, Eigenschaften, Statusleiste, Berichte, Oberfläche, UI, Reiter
from: fb2d9153
---

DetailCraft füllt das Browserfenster unter der App-Leiste. Von oben nach unten: die Symbolleiste, dann drei Spalten (der Bereich {{ui:Modell}}, die Ansicht, der Bereich {{ui:Eigenschaften}}), dann die Berichtsreiter, dann die Statusleiste.

## Die App-Leiste

Die schmale Leiste ganz oben gehört zur CadCraft-Website, nicht zum Modell. Sie zeigt den App-Namen und die Version, einen Link zu {{ui:Info zu DetailCraft}}, {{ui:Hilfe}} (oder {{key:F1}}) für diese Hilfe, {{ui:Für Offline speichern}}, die Schaltfläche für den Bildschirmmodus und den Umschalter {{ui:Papier}} / {{ui:Modell}}.

- {{ui:Für Offline speichern}} hält DetailCraft, seine 3D-Ansicht und diese Hilfe in Ihrem Browser, damit es ohne Verbindung öffnet. Nach dem Speichern zeigt sie {{ui:Offline bereit}}. Klicken Sie dann darauf für {{ui:Erneut speichern (neueste Version holen)}} oder {{ui:Offline-Kopie entfernen}}. Siehe [Offline arbeiten](common:offline).
- {{ui:Papier}} gibt einen hellen Bildschirm und {{ui:Modell}} einen dunklen. Die 3D-Ansicht folgt sofort; an Ihrem Modell ändert sich nichts.
- Die Schaltfläche für den Bildschirmmodus und {{key:Ctrl+Shift+F}} wechseln zwischen normal, Vollbild und Vollbild mit ausgeblendeten Leisten. {{key:Ctrl+Shift+F}} verwendet auf jedem Computer die Ctrl-Taste, auch auf dem Mac. Bei ausgeblendeten Leisten zeigen Sie an den oberen Bildschirmrand (oder tippen darauf), um sie zurückzuholen. {{key:Esc}} verlässt das Vollbild.

## Die Symbolleiste

Die Symbolleiste hat fünf Gruppen; {{ui:Datei}} und {{ui:Bearbeiten}} kommen zuerst. In einem Layout mit Werkzeugzeilen, einem Werkzeugkasten oder Werkzeugsätzen folgt eine Gruppe {{ui:Ansicht}}. Fahren Sie über eine Schaltfläche, um zu sehen, was sie tut und welche Taste sie hat.

| Gruppe | Schaltflächen | Was sie tun |
|---|---|---|
| {{ui:Datei}} | {{ui:Neu}}, {{ui:Öffnen}}, {{ui:IFC importieren}}, {{ui:Speichern}}, {{ui:Beispiel}} | Ein Modell beginnen, eine gespeicherte `.detailcraft`-Datei (oder eine ältere `.detailcraft.json`) oder eine IFC-Datei öffnen, eines speichern oder den Beispielrahmen öffnen |
| {{ui:Platzieren}} | {{ui:Wählen}}, {{ui:Träger}}, {{ui:Stütze}}, {{ui:Aussteifung}}, {{ui:Blech}}, {{ui:Fundament}}, {{ui:Treppe}} | Das Werkzeug, das der nächste Klick in der Ansicht verwendet |
| {{ui:Anschlüsse}} | {{ui:Kopfplatten}}, {{ui:Fußplatte}}, und unter {{ui:Mehr}}: {{ui:Anschlusslaschen}}, {{ui:Stoß}}, {{ui:Knotenblech}}, {{ui:Ähnlich}} | Einen Anschluss zum gewählten Träger, zur Stütze oder Aussteifung hinzufügen, oder den gewählten Anschluss auf jede ähnliche Verbindung kopieren |
| {{ui:Bearbeiten}} | {{ui:Rückgängig}}, {{ui:Wiederholen}}, {{ui:Kopieren}}, {{ui:Einfügen}}, {{ui:Mehr}} | Schritte vor und zurück durch die Änderungen gehen, die Auswahl kopieren und einfügen. {{ui:Mehr}} öffnet ein Menü mit {{ui:Ausschneiden}}, {{ui:Kopieren}}, {{ui:Einfügen}}, {{ui:An gleicher Position einfügen}}, {{ui:Duplizieren}}, {{ui:Löschen}}, {{ui:Alles auswählen}} und {{ui:Auswahl aufheben}}, jeweils mit seiner Taste |
| {{ui:Ausgabe}} | {{ui:IFC}}, {{ui:NC-Dateien}}, {{ui:Stückliste}}, {{ui:Werkstattzeichnung}}, {{ui:Zeichnungen}}, und unter {{ui:Mehr}}: {{ui:Biegeliste}}, {{ui:Gewichtsbericht nach Phase}}, {{ui:KISS-Datei für Fertigungssoftware}} | Einen Export herunterladen oder die Zeichnungsblätter öffnen |

Schaltflächen und Menüpunkte, die gerade nicht funktionieren können, sind ausgegraut. Ein Hinweis über der Schaltfläche sagt, warum. {{ui:Kopfplatten}} braucht einen gewählten Träger, {{ui:Fußplatte}} eine gewählte Stütze, {{ui:Ähnlich}} einen gewählten Anschluss, {{ui:Werkstattzeichnung}} ein Modell mit Bauteilen, {{ui:Kopieren}} einen gewählten Stab oder ein Fundament und {{ui:Einfügen}} etwas Kopiertes. Siehe [Kopieren, Einfügen und Duplizieren](topic:copy-paste).

## Der Bereich Modell (links)

- {{ui:Modell}}: der Modellname {{ui:Name}}. Er benennt jede Datei, die Sie speichern oder exportieren.
- {{ui:Raster}}: die Rasterlinien und ihre Abstände sowie {{ui:Raster übernehmen}}. Siehe [Raster und Ebenen einrichten](topic:grids-and-levels).
- {{ui:Ebenen}}: eine Zeile je Ebene (Name und Höhe in mm), {{ui:Ebene hinzufügen}} und {{ui:Ebenen übernehmen}}.
- {{ui:Eigenes Profil}}: einen eigenen parametrischen Querschnitt erstellen. Geschlossen, bis Sie es öffnen.
- {{ui:Positionsnummern}}: jede Positionsnummer im Modell mit ihrem Profil, ihrer Länge und Anzahl. Klicken Sie auf eine Marke, um das erste Bauteil mit ihr zu wählen.

{{ui:Raster}}, {{ui:Ebenen}} und {{ui:Eigenes Profil}} klappen sich ein: Klicken Sie auf ihre Überschriften.

## Die Ansicht (Mitte)

Die Ansicht zeigt das Modell in 3D. Darüber hat die Ansichtsleiste drei Schaltflächen und eine Liste:

- {{ui:3D}}: frei um das Modell drehen.
- {{ui:Grundriss}}: geradewegs auf eine Ebene hinunterschauen. Eine Liste der Ebenen erscheint neben den Schaltflächen. Alles mehr als 1.5 m über der Ebene wird abgeschnitten, damit Sie die Ebene deutlich sehen und anklicken können.
- {{ui:Ansicht}}: geradewegs auf eine Buchstabenrasterlinie schauen (Raster A, Raster B …). Eine Liste der Buchstabenraster erscheint. Nur der Stahl innerhalb ihrer Tiefe wird gezeigt (je 1 m zu jeder Seite, sofern Sie nichts anderes festlegen: {{ui:Höhe}} in der Ansichtsleiste). Siehe [Die Tiefe einer Ansicht festlegen](topic:elevation-depth).
- Die Einpassen-Schaltfläche am rechten Ende der Ansichtsleiste zoomt, damit das ganze Modell sichtbar ist.

Kleine Punkte markieren jeden Rasterschnittpunkt auf jeder Ebene. Solange ein Setzwerkzeug aktiv ist, leuchtet der Punkt auf, der dem Zeiger am nächsten ist, und die Statusleiste nennt ihn, zum Beispiel „A/2 auf Ebene 1“. Farben unterscheiden die Bauteiltypen: Stützen, Träger, Aussteifungen und Bleche haben jeweils eine eigene Farbe, Schrauben und Stangen eine weitere, Fundamente sind durchsichtig und Bewehrung wird als Röhren gezeichnet. Löcher erscheinen als dunkle Stopfen, Ausklinkungen sind geschnitten.

Wie Sie drehen, verschieben und zoomen: [In der 3D-Ansicht navigieren](topic:navigate-3d).

Ist das Modell leer, zeigt die Ansicht eine kurze Liste „Ein Modell beginnen“. Sie können auch eine gespeicherte Modelldatei irgendwo auf der Ansicht ablegen, um sie zu öffnen.

## Der Bereich Eigenschaften (rechts)

Was dieser Bereich zeigt, hängt davon ab, was Sie tun, und seine Überschrift sagt, was: „Modell“, „Träger platzieren“, „Träger b2“, „Kopfplattenanschluss“, „Fußplatte“, „Fundament F1“, „3 ausgewählt“ oder „Einfügen“.

- **Nichts ausgewählt:** eine Zusammenfassung des Modells (Stäbe, Anschlüsse, Fundamente, Bauteile, Positionsnummern, Schrauben, Stahl- und Bewehrungsgewicht, Raster, Ebenen).
- **Ein Setzwerkzeug aktiv:** die Optionen für das nächste Teil (Profil, Material, Position, Drehung und bei Stützen {{ui:Bis}}), eine Zusammenfassung des gewählten Profils und ein Formular {{ui:Nach Raster hinzufügen}}, um ohne Klicken in der Ansicht zu setzen.
- **Ein Stab gewählt:** sein Name, Profil, Material, Position, Drehung, die Koordinaten seiner beiden Enden, seine Marken, Schnittlänge und Gewicht, seine Löcher und Ausklinkungen sowie Schaltflächen für Anschlüsse, seine Werkstattzeichnung und {{ui:Löschen}}.
- **Ein Anschluss gewählt:** jede Einstellung für Blech, Schraube und Schweißnaht, die Schrauben und Schweißnaht, die er herstellt, seine Warnungen und {{ui:Auf ähnliche anwenden (n)}}.
- **Ein Fundament gewählt:** seine Position und Größe, die untere Matte, die Anschlussstäbe und die Stabmarken, die es verwendet.
- **Mehrere Dinge gewählt:** wie viele Stäbe jedes Typs, Anschlüsse und Fundamente, ihr Stahlgewicht und {{ui:Kopieren}}, {{ui:Duplizieren}} und {{ui:Löschen}}.
- **Einfügen:** was in der Zwischenablage ist und Formulare, um mit einem eingegebenen Versatz oder auf einen Rasterschnittpunkt aus Listen einzufügen.

Zahlenfelder wirken, wenn Sie {{key:Enter}} drücken oder das Feld verlassen. Jede Änderung ist ein Schritt, den Sie rückgängig machen können.

## Die Berichtsreiter (unten)

- {{ui:Probleme}}: alles, was DetailCraft nicht bauen konnte oder was Sie prüfen sollen, mit einer Schaltfläche {{ui:Wählen}} an jeder Zeile. Der Reiter zeigt die Anzahl in Klammern.
- {{ui:Stückliste}}: Bauteile, Baugruppen sowie Schrauben und Ankerstangen mit Gewichten und einem Link {{ui:CSV herunterladen}}. Klicken Sie auf eine Positionsnummer, um dieses Bauteil zu wählen.
- {{ui:Biegeliste}}: jede Stabmarke in jedem Fundament mit einem Link {{ui:CSV herunterladen}}.

Hat ein Reiter den Fokus, wechseln {{key:Left}} und {{key:Right}} zwischen den Reitern.

## Die Statusleiste

Die Leiste unten hat drei Teile: den Rasterschnittpunkt unter dem Zeiger beim Setzen, die neueste Meldung (was gerade passiert ist oder warum etwas abgelehnt wurde) und laufende Summen von Bauteilen, Schrauben, Stahlgewicht und Bewehrungsgewicht. Wenn eine Aktion nichts zu tun scheint, lesen Sie zuerst die Meldung hier.

Der Titel des Browser-Tabs beginnt mit einem Punkt (•), solange das Modell ungespeicherte Änderungen hat.

## Auf einem schmalen Bildschirm

Unter etwa 760 Pixel Breite werden die Spalten untereinander gestapelt: Symbolleiste, Ansicht, Statusleiste, {{ui:Eigenschaften}}, Berichtsreiter, dann der Bereich {{ui:Modell}} zuletzt. Scrollen Sie die Seite, um sie zu erreichen. DetailCraft ist für einen Desktop- oder Laptop-Bildschirm gemacht. Ein Telefon eignet sich zum Ansehen, nicht zum Detaillieren.

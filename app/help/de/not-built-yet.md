---
title: Was noch nicht umgesetzt ist
summary: Was diese frühe Version von DetailCraft noch nicht kann und was Sie heute stattdessen tun.
keywords: Grenzen, Einschränkungen, fehlend, Fahrplan, nicht unterstützt, geplant, Umgehung, Todo
from: 4128e89b
---

DetailCraft ist eine frühe Version. Diese Seite listet auf, was es noch nicht kann, damit Sie Ihre Arbeit danach planen können. Nichts hier ist ein Versprechen eines Termins.

## Modellierung

| Noch nicht | Stattdessen, heute |
|---|---|
| Ein Ende eines Stabs ziehen (strecken) | {{ui:Anfang}} oder {{ui:Ende}} unter {{ui:Enden (x, y, z mm)}} im Bereich {{ui:Eigenschaften}} bearbeiten |
| Ein Auswahlfilter (nur Träger, nur ein Profil) | Ein Fenster ziehen und dann {{key:Shift}}+Klick, um Teile herauszunehmen |
| Eine Auswahl anordnen; um eine geneigte Achse drehen; in einer geneigten Ebene spiegeln | Mit Versatz kopieren und einfügen oder {{ui:Duplizieren}}; Drehen und Spiegeln funktionieren im Grundriss ([Auswahl per Fenster, Verschieben, Drehen, Spiegeln, viele ändern](topic:select-and-change)) |
| Punkte abseits des Rasters beim Klicken | Auf das Raster setzen, dann die Endkoordinaten eingeben |
| Ansichten entlang nummerierter Rasterlinien; gespeicherte Ansichten; Arbeitsebenen | {{ui:3D}} verwenden oder {{ui:Nach Raster hinzufügen}} |
| Löcher als echte Schnitte in der 3D-Ansicht | Löcher erscheinen als dunkle Stopfen; in jedem Export sind sie echt |
| Gerundete oder schräge Ausklinkungen, andere Schnitte und Passteile | Rechtwinklige Ausklinkungen nur an I-Profilen |
| Löcher, die Sie in Winkeln und runden Rohren hinzufügen | Winkellöcher kommen nur aus [Aussteifungsanschlussblechen](topic:brace-gussets) |
| Eingabe in Zoll | Millimeter eingeben (25.4 je Zoll) |
| Bearbeiten oder Entfernen eines eigenen Profils | Ein korrigiertes Profil unter einem neuen Namen hinzufügen |

## Treppen

| Noch nicht | Stattdessen, heute |
|---|---|
| Handläufe, Podeste, Fußbleche, Gitterroststufen, Wendel- und Zweiläufertreppen | Nur gerade Läufe; siehe [Treppen](topic:stairs) |
| Wangenenden, die an den Böden angeschnitten sind | Rechtwinklig geschnittene Wangen; in Ihrer Werkstattsoftware zuschneiden |

## Anschlüsse

DetailCraft erstellt sechs Anschlüsse: ein Aussteifungsanschlussblech (siehe [Aussteifungsanschlussbleche](topic:brace-gussets)); einen geschraubten Stoß zwischen zwei Teilen eines I-Profils (siehe [Stöße](topic:splices)); eine Gehrung zwischen zwei I-Profilen, die sich in einem Winkel treffen, nur geschnitten oder mit geschraubten Kopfplatten (siehe [Gehrungsverbindungen](topic:mitres)); eine bündige oder verlängerte geschraubte Kopfplatte von einem waagerechten, aufrechten I-Profil-Träger an einen I-Profil-Stützenflansch oder -steg; eine Anschlusslasche von einem Träger (rechtwinklig, schief oder geneigt) an einen Stützenflansch oder -steg; und eine Stützenfußplatte mit vier Ankerstangen.

| Noch nicht | Stattdessen, heute |
|---|---|
| Schräge oder geneigte Kopfplatten | [Anschlusslaschen](topic:shear-tabs) verwenden, die schräge und geneigte Träger aufnehmen |
| Winkelanschlüsse; Stoßfüllbleche und Stöße zwischen verschiedenen Größen; Eckknotenbleche, die an Träger und Stütze geschweißt werden; abgeschrägte Knotenbleche | In anderer Software detaillieren oder Bleche und Löcher von Hand als lose Teile hinzufügen; siehe [Stöße](topic:splices) und [Aussteifungsanschlussbleche](topic:brace-gussets) |
| Abgeschrägte oder verjüngte Fußsteifen; Vergusslöcher; die Fundamenttasche für einen Schubnocken | Rechteckige Steifen; siehe [Fußplatten](topic:base-plates) |
| Vouten; geschweißte Gehrungen mit Stumpfnaht; Steifen in Linie mit den Flanschen des anderen Stabs | Eine [Gehrung](topic:mitres) mit Kopfplatten und Stegsteifen oder ein einfacher Gehrungsschnitt; weitere Bleche von Hand als lose Teile hinzufügen |
| Bemessungsprüfungen von Anschlüssen (Festigkeit) | Anschlüsse mit den Berechnungen Ihres Tragwerksplaners prüfen; DetailCraft warnt nur bei Rand- und Abstandsmaßen |
| Langlöcher | Nur runde Löcher |

## Analyse

| Noch nicht | Stattdessen, heute |
|---|---|
| Bemessungsprüfungen über Stahl-I-Profile hinaus: Rohre, Winkel, U-Profile, geschweißte Profile, schlanke oder Klasse-4-Teile, Torsion, Anschlüsse; Beton: Schiefstellungsschlankheit, Torsion, Erdbebendetaillierung, Platten und Wände | Der Reiter {{ui:Berechnung}} prüft Stahl-I-Profile nach AISC 360 oder EN 1993-1-1 ([Stäbe nach einer Bemessungsnorm nachweisen](topic:design-checks)). Den Rest lässt er als „nicht geprüft“ markiert. Ein Tragwerksplaner prüft alles |
| Knicknachweis, Schwingungen | Theorie zweiter Ordnung nur als P-Delta (elastisch); keine Knickanalyse (modal, Antwortspektrum, Zeitverlauf und Pushover sind im Reiter {{ui:Berechnung}}) |
| Bemessungsprüfungen, die ein Tragwerksplaner geprüft hat | Bis dahin sind sie nur eine Hilfe: Prüfen Sie zwei oder drei Stäbe von Hand oder in der eigenen Software Ihres Tragwerksplaners, bevor Sie sich darauf verlassen |
| Boden-, Wind- und Schneelasten, aus Flächen automatisch erzeugt | Lasten von Hand auf Stäbe setzen, in kN/m oder kN |
| Stabversätze, außermittige Verbindungen, nur auf Zug wirkende Aussteifungen, Bleche und Fundamente im Rahmen | Stäbe werden auf ihren Arbeitslinien berechnet; Aussteifungen tragen Zug und Druck |

## Bewehrung

| Noch nicht | Stattdessen, heute |
|---|---|
| Runde Stützen, Wendeln, geneigte oder gekrümmte Träger, andere Platten als Rechtecke, Wände, die nicht gerade sind | Rechteckige Träger, Stützen, Platten und Wände ([Stahlbeton detaillieren](topic:reinforced-concrete)) |
| Stäbe, die zu einem Stoß gebogen werden, versetzte Stöße, Stöße an Stellen, die Sie wählen | Stöße in gleichen Abständen, jeder Stab am selben Schnitt gestoßen (ACI Klasse B, EN α6 = 1.5) |
| Eckstäbe an Öffnungen, Durchstanzbewehrung, Erdbebendetaillierung (ACI 318-19 Kapitel 18) | Randträger an jeder Seite einer Öffnung; den Rest selbst prüfen |
| Lesen der eigenen Dateien eines Tragwerksprogramms | IFC aus ihm exportieren: Seine IfcReinforcingBar werden als Stäbe übernommen ([Stäbe aus einer IFC-Datei](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Biegeformen über gerade, eine Biegung und U hinaus; ACI-315-Typen für gerade und einfach gehakte Stäbe | Die drei Formen werden als BS 8666 00, 11, 21 oder ACI Typ 2 ausgegeben; siehe [Bewehrungsreferenz](topic:rebar-reference) |
| Metrische Stäbe außer BS 4449 H8–H40 (z. B. CSA 10M–35M) | ASTM-Softmetric-Namen #10–#36 oder BS-Stäbe |

## Zeichnungen und Exporte

| Noch nicht | Stattdessen, heute |
|---|---|
| Hochformatige Blätter, A0 und Blätter eigener Größe; Übersichtsansichten auf schiefen Rastern | Querformat A4 bis A1 und ANSI B bis D ([Übersichts- und Montagezeichnungen](topic:drawings)); das PDF auf die Papiergröße skalieren, um auf einer anderen Größe zu drucken |
| Schweißsymbole auf Werkstattzeichnungen einzelner Bauteile; andere Symbole als Kehlnähte | Montagezeichnungen tragen Kehlnahtsymbole; die Werkstattzeichnung gibt die Schweißnaht als Text an |
| Eine Zeichnung in der App bearbeiten | Das Modell ändern und die Zeichnung neu erstellen; das PDF in einer PDF-App wie MarkupCraft markieren |
| Zeichnungen als DWG mit Bemaßungsobjekten oder das Modell in voller Größe im Modellbereich mit den Blättern als Layouts | Jedes Blatt ist eine DWG oder DXF in voller Größe des Papiers, die Maße als Linien und Zahlen ([Übersichts- und Montagezeichnungen](topic:drawings#download)) |
| NC-Löcher in runden Rohren, Ausklinkungen an Winkeln und runden Rohren in NC-Dateien | Nicht geschrieben; siehe [NC-Dateifelder](topic:nc1-fields) |
| Fasen, Markierungen und innere Konturen in NC-Dateien | Heute keine |
| Schraubenlöcher, Schrauben, Schweißnähte und Fundamente im USD-Export | Sie sind in den IFC-, NC- und Stücklisten-Ausgaben; siehe [Stahlmodell als USD exportieren](topic:usd) |
| Anschlüsse, Fundamente, Langlöcher oder rechteckige Löcher und Löcher in runden Rohren aus einer IFC-Datei übernehmen | {{ui:IFC importieren}} übernimmt Träger, Stützen, Stäbe, Bleche, Raster, Ebenen, runde Löcher, Ausklinkungen, Schrauben und Bewehrungsstäbe, und sein Bericht listet auf, was weggelassen wurde |
| Eigene Berichtslayouts | Die drei CSV-Dateien |

## Bereiche

| Noch nicht | Stattdessen, heute |
|---|---|
| Die Berichte unten verschieben ({{ui:Probleme}}, {{ui:Stückliste}}, {{ui:Biegeliste}}) | Nur die Bereiche {{ui:Modell}} und {{ui:Eigenschaften}} lassen sich verschieben. Siehe [Bereiche anordnen](common:arrange-panels) |

## Zusammenarbeit und Speichern

| Noch nicht | Stattdessen, heute |
|---|---|
| Cloud-Speicherung und Synchronisation zwischen Computern | `.detailcraft`-Dateien speichern und wie jede andere Datei teilen. Cloud-Speicherung ist noch nicht verfügbar |
| Cursor anderer Personen und Markierungen „wird bearbeitet“ in einer Live-TeamWork-Sitzung; Raster, Ebenen und Phasen nicht einzeln zusammengeführt | Änderungen werden weiterhin zusammengeführt (Raster, Ebenen und Phasen werden als Ganzes übernommen, die spätere Änderung gewinnt); siehe [Eine Struktur gemeinsam live bearbeiten](topic:work-live) |
| Einladungslinks zu einer Live-TeamWork-Sitzung über das Internet | Mit einem Kurzcode im selben Netzwerk beitreten |

## Plattformen

- DetailCraft ist für einen Desktop-, Laptop- oder Tablet-Bildschirm gemacht. Auf einem Telefon funktioniert es auch: Das Modell behält den Bildschirm, und die Bereiche und Berichte öffnen sich als Blätter aus einer Leiste unten. Für die Bereiche bleibt dort aber wenig Platz.
- Offline-Nutzung braucht zuerst eine für die Offline-Nutzung gespeicherte DetailCraft-Version, mit {{ui:Für Offline speichern}} in der App-Leiste. Sobald dort {{ui:Offline bereit}} steht, funktioniert alles in dieser Version ohne Verbindung. Siehe [Offline arbeiten](common:offline).

Wenn eine dieser Lücken Ihre Arbeit blockiert, teilen Sie es uns über die [Supportseite](https://getcadcraft.com/support) mit. So entscheiden wir, was als Nächstes umgesetzt wird.

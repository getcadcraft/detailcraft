---
title: Neuerungen in 0.7 (älter)
summary: Nachweise von I-Profilen mit Lastkombinationen nach ASCE 7 oder EN 1990 und Stabnachweise nach AISC 360 oder EN 1993-1-1, USD-Export des Stahlmodells, ein Assistentenwerkzeug für USD, ein Stahlbau-Menüband mit großen und kleinen Schaltflächen, Bereiche, die sich wegräumen lassen, und Dialoge, die sich verschieben lassen.
keywords: Neuerungen 0.7, frühere Version, Versionshinweise, Änderungsprotokoll, Änderungen, 0.7, Version, neue Funktionen, Nachweise, Stahlbemessung, Ausnutzung, Lastkombinationen, ASCE 7, EN 1990, AISC 360, EN 1993-1-1, Eurocode, Nationaler Anhang, Dachverkehrslast, Durchbiegungsgrenze, usd, usda, usdc, usdz, OpenUSD, Assistent, mcp, Stahlbau-Menüband, Menüband, geteilte Schaltfläche, Einheiten, kompakt, Bereiche, Dialoge, Portugiesisch
from: 1e25f25c
---

Dies ist, was sich in DetailCraft 0.7 gegenüber 0.6 geändert hat. Die Rahmenberechnung von 0.6 hat jetzt einen zweiten Schritt: den Nachweis der Stahlstäbe nach einer Bemessungsnorm.

## Neu

### Gehrungsverbindungen (0.7.1)

- **Zwei I-Profile, die sich in einem Winkel treffen**, etwa ein Rahmenknie oder ein First: Wählen Sie beide, dann {{ui:Gehrung}} in der Gruppe {{ui:Anschlüsse}} im Menü {{ui:Mehr}}. Beide Enden werden auf der Ebene geschnitten, die den Winkel halbiert. Geschraubte Kopfplatten und Stegsteifen sind Kontrollkästchen im neuen Dialog Gehrung, dessen nummerierte Felder zu einer Zeichnung Ihrer Verbindung passen, die beim Eingeben entsteht. Die Gehrung folgt den Stäben, wenn sie sich bewegen, und wird in Zeichnungen, NC-Dateien (Schrägschnitte), IFC und die Stückliste übernommen. Siehe [Gehrungsverbindungen](topic:mitres).

### Nachweise

- **Lastkombinationen aus der Norm.** Im Reiter {{ui:Berechnung}} hat der neue Block {{ui:Nachweise}} eine {{ui:Bemessungsnorm}}: ASCE 7 + AISC 360 (US, LRFD) oder EN 1990 + EN 1993-1-1 (Eurocode). Geben Sie jedem Lastfall seine Art (ständig, veränderlich, die neue Dachverkehrslast, Schnee, Wind, Erdbeben), drücken Sie {{ui:Kombinationen bilden}}, und DetailCraft schreibt die Tragfähigkeits- und Gebrauchstauglichkeitskombinationen der Norm aus Ihren Lastfällen. Die Kombinationen, die Sie selbst eingegeben haben, bleiben. Siehe [Kombinationen bilden](topic:design-checks#make-the-combinations).
- **Werte des Nationalen Anhangs.** Für den Eurocode beginnen die Faktoren bei den empfohlenen Werten. {{ui:Werte des Nationalen Anhangs}} lässt Sie die Werte Ihres Landes eingeben, und sie werden im Modell gespeichert. Siehe [Kombinationen bilden](topic:design-checks#make-the-combinations).
- **Stäbe nachweisen.** {{ui:Stäbe nachweisen}} prüft jedes Stahl-I-Profil auf Zug, Druck mit Knicken, Biegung mit Biegedrillknicken, Querkraft, Biegung mit Normalkraft und Durchbiegung gegen die {{ui:Durchbiegungsgrenze}}, die Sie festlegen. Die Tabelle zeigt die Ausnutzung jedes Stabs, den maßgebenden Nachweis und seine Kombination. Die Stäbe sind im Modell eingefärbt (blau, grün, ocker, rot, grau für nicht geprüft). Siehe [Stäbe nachweisen](topic:design-checks#check-the-members).
- **Im Bericht.** {{ui:Bericht (PDF)}} und {{ui:Bericht (CSV)}} ergänzen die Normausgaben, die Einstellungen, die Ausnutzung nach Stab und jede verwendete Klausel. Siehe [Der Bericht](topic:design-checks#the-report).
- **Eine Hilfe, bis ein Tragwerksplaner sie geprüft hat.** Sie verwendet nur Schnittgrößen nach Theorie erster Ordnung. Rohre, Winkel, U-Profile, geschweißte Profile sowie schlanke oder Klasse-4-Teile erscheinen als „nicht geprüft“ mit Begründung. Torsion, Anschlüsse und Beton werden nicht geprüft. Siehe [Was nicht geprüft wird](topic:design-checks#what-is-not-checked).

### USD

- **Stahlmodell als USD exportieren.** {{ui:USD}} in der Gruppe {{ui:Ausgabe}} schreibt das Modell als {{ui:Text (.usda)}}, {{ui:Binär (.usdc)}} oder {{ui:Paket (.usdz)}} für Renderprogramme und Szenenaufbau. Jede Montage enthält ihre Bauteile, jedes Bauteil ist sein Querschnitt entlang seiner Länge mit geschnittenen Ausklinkungen, und jedes trägt seine Positionsnummer, sein Profil, seine Güte, Länge und sein Gewicht. Schraubenlöcher, Schrauben, Schweißnähte und Fundamente sind nicht in den USD-Netzen. Siehe [Stahlmodell als USD exportieren](topic:usd).

### KI-Assistenten

- **USD für Assistenten.** Ihr eigener Assistent, verbunden über CadCraft Studio, kann das Modell als USD exportieren (`usd_export`). In Studio kann er die Datei in einen Ordner schreiben, den Sie erlaubt haben. Siehe [Was ein Assistent anfordern kann](topic:use-with-ai-assistants#what-an-assistant-can-ask-for).

## Geändert

- **Das Stahlbau-Menüband** hat große und kleine Schaltflächen: einen großen {{ui:Träger}} neben kleinen {{ui:Stütze}}, {{ui:Aussteifung}} und {{ui:Blech}} auf {{ui:Modellierung}} › {{ui:Stäbe}}; eine große {{ui:Kopfplatten}} auf {{ui:Detaillierung}} › {{ui:Anschlüsse}}, wobei {{ui:Stoß}} und {{ui:Knotenblech}} eine geteilte Schaltfläche teilen; eine große {{ui:Einfügen}} auf {{ui:Bearbeiten}} › {{ui:Zwischenablage}}, mit {{ui:An gleicher Position einfügen}} und {{ui:Duplizieren}} hinter dem Pfeil der Gruppe. {{ui:Fertigung}} › {{ui:Austausch}} hat {{ui:USD exportieren}} neben IFC. Die anderen Menüstile sehen wie zuvor aus. Siehe [Menüs, Tasten und Maus](topic:menus-keys-and-mouse#the-three-styles).
- [Den Rahmen berechnen](topic:frame-analysis) verweist jetzt auf die Nachweise, und seine Kombinationen können von der Norm gebildet werden.

## In jeder App

- **Einheiten.** {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Einheiten}} hat je eine Liste für Länge, Fläche, Volumen, Winkel und Neigung, mit den genauen Größen aus den Definitionen der Einheiten (der US-Vermessungsfuß ist eine eigene Einheit). Schalten Sie Einheiten aus, die Sie nie verwenden, und sie verschwinden aus den Einheitenlisten. Markieren Sie eine mit Stern, und neue Arbeit beginnt darin. Eine Datei behält immer ihre eigene Einheit. Die eigenen Felder von DetailCraft folgen den Listen noch nicht: Seine Längen werden weiterhin in Millimetern eingegeben. Siehe [Einheiten, eingegebene Werte und die Einheitenlisten](common:unit-lists).
- **Eine dichtere Anordnung und Bereiche, die sich wegräumen.** {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Layoutdichte}} › {{ui:Kompakt}} passt mehr auf den Bildschirm. Touchscreens und Telefone behalten ihre großen Schaltflächen. Jeder seitliche Bereich hat eine schmale Titelleiste: Ziehen Sie sie, um den Bereich anzudocken oder schweben zu lassen, legen Sie sie auf die Leiste eines anderen Bereichs, um einen Rahmen als Reiter zu teilen, heften Sie ihn an, damit er zum Rand gleitet, oder blenden Sie ihn aus und holen Sie ihn vom Rand zurück. Siehe [Bereiche anordnen](common:arrange-panels#make-the-layout-denser).
- **Dialoge verschieben.** Ziehen Sie einen Dialog an seiner Titelleiste aus dem Weg der Zeichnung. Er kehrt dorthin zurück, wo Sie ihn gelassen haben. Doppelklicken Sie auf die Titelleiste, um ihn wieder zu zentrieren. Siehe [Einen Dialog verschieben](common:arrange-panels#move-a-dialog).
- **Rezepte für KI-Assistenten.** Zehn ausgearbeitete Anfragen an Ihren eigenen Assistenten (eine Zeichnung aufräumen, einen Satz plotten, Zeichnungen prüfen, einem Modell Fragen stellen, eine Mengenermittlung summieren, eine Bauteilvariante ausprobieren …), jede mit den Werkzeugen, die sie aufruft, und den nötigen Berechtigungen, und jede von unseren Tests wiederholt. Die Apps enthalten keine KI. Siehe [Rezepte für KI-Assistenten](common:assistants-recipes).
- **Sprachen.** **Português (Portugal)** ist neu in {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Sprache}}. **Português (Brasil)**, **Español (México)** und **Bahasa Indonesia** haben jetzt alle Wörter der Apps, als Entwürfe, die noch nicht von einer Muttersprachlerin oder einem Muttersprachler gelesen wurden. Die Hilfethemen sind auf Englisch.
- **CadCraft Studio** nennt den Grund, wenn eine Update-Prüfung fehlschlägt (noch keine Datei für Ihr System, keine Netzwerkverbindung, eine ungültige Signatur), statt nur „Fertig“ anzuzeigen. Eine Karte „Neuerungen“, die Sie geschlossen haben, kommt nicht zurück, bis eine neuere Version erscheint.

## Noch nicht in dieser Version

- **0.7 ist nicht codesigniert.** Signierung und das Microsoft-Store-Paket wurden auf 0.8 verschoben, weil die Zertifikatsprüfung noch nicht durch ist. Prüfen Sie die SHA-256 neben jeder Datei auf getcadcraft.com/download. Unter Windows wählen Sie, wenn SmartScreen das Installationsprogramm stoppt, {{ui:Weitere Informationen}} und dann {{ui:Trotzdem ausführen}}. Auf einem Mac klicken Sie beim ersten Mal mit der rechten Taste auf CadCraft Studio und wählen {{ui:Öffnen}}. CadCraft Studio ist noch nicht in einem App-Store, und es gibt noch keine iPad- oder iPhone-Version.
- Die Winkel- und Neigungslisten unter {{ui:Einheiten}} werden gespeichert, aber noch kein Feld liest sie.
- **Die Nachweise sind noch nicht von einem Tragwerksplaner geprüft.** Unsere Tests vergleichen sie mit gedruckten Tabellenwerten und von Hand ausgerechneten Formeln, noch nicht mit durchgerechneten Beispielen eines Bemessungshandbuchs. Bis zu einer Prüfung sind sie nur eine Hilfe: Prüfen Sie wichtige Stäbe von Hand.
- Die Nachweise verwenden Schnittgrößen nach Theorie erster Ordnung (ohne Effekte zweiter Ordnung) und prüfen nur I-Profile. Nicht umgesetzt sind: Rohre, Winkel, U-Profile, geschweißte Profile, schlanke (AISC) oder Klasse-4-Teile (Eurocode) auf Biegung, Torsion, Schubbeulen zusammen mit Biegung, Anschlüsse, Ermüdung, Brand, Erdbebendetaillierung und Beton. Ein schlankes Teil auf Druck lässt die Druckprüfungen aus, und der Stab erscheint als „besteht, teilweise geprüft“.
- Die Rahmenberechnung ist weiterhin linear und Theorie erster Ordnung und wurde noch nicht von einem Tragwerksplaner an einem echten Projekt erprobt.
- Schraubenlöcher, Schrauben, Schweißnähte und Fundamente sind nicht im USD-Export.

Alles Übrige steht unter [Was noch nicht umgesetzt ist](topic:not-built-yet).

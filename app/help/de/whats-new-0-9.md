---
title: Neuerungen in 0.9 (älter)
summary: Britische Stahlprofile aus dem Blue Book und ungleichschenklige Winkel, Werkstattzeichnungen für jedes Bauteil in einem PDF-Satz, Meine Profile für eigene Querschnitte, P-Delta und Eigenfrequenzen, Windlasten nach ASCE 7, Erdbebenstandort und Kombinationen sowie Live-Cursor mit Folgen.
keywords: Neuerungen 0.9, frühere Version, Neuerungen, Versionshinweise, Änderungsprotokoll, 0.9, britischer Stahl, Blue Book, ub, uc, pfc, shs, rhs, chs, ungleichschenkliger Winkel, Werkstattzeichnung, Werkstattzeichnungen, Blattsatz, Positionsnummer, pdf, Meine Profile, eigenes Profil, P-Delta, Theorie zweiter Ordnung, Eigenfrequenz, Finite Elemente, modale Masse, Windlast, ASCE 7, Erdbeben, Baugrundklasse, USGS, Lastkombinationen, LRFD, ASD, live, Cursor, folgen, Personen, Tooltips, 0.8, 0.8.1, Version, neue Funktionen, Montage, Kran, Traglasttabelle, Film, Autopilot, Anschlüsse, Bewehrung, Bewehrungsdichte, Gründung, Fundament, Matte, Setzung, Rahmenbau, Holz, Leichtbau, Zuschnittliste, Konstruierbarkeit, Schweißnahtzugang, Lieferant, Lagerbestand, Lieferzeit, was zuerst bricht, Beton, Erdbeben, Decke, Sprachen, Assistent
from: 35494642
---

Dies ist, was sich in DetailCraft 0.9 gegenüber 0.8.1 geändert hat. 0.9 bringt die britischen Stahlprofile, eine Werkstattzeichnung für jedes Bauteil auf einmal, einen größeren Reiter {{ui:Berechnung}} für Rahmen und eine Ansicht der Cursor der anderen, wenn Sie zusammenarbeiten.

## Neu

### Britischer Stahl und Werkstattzeichnungen

- **Britische Stahlprofile.** Die Profillisten enthalten jetzt 976 Größen aus dem Steel for Life Blue Book: UB, UC, PFC, EA, UEA, CHS, SHS und RHS. Die kaltgeformten Hohlprofile bleiben getrennt (ihre Namen beginnen mit CF). Namen werden zuerst mit der Familie geschrieben, etwa UB305x165x40 oder SHS100x100x5.0. Das Eintippen so, wie Zeichnungen es schreiben, funktioniert auch: 305x165x40 UB, L100x100x10, SHS100x5. Siehe [Profilkatalog](topic:profile-catalog).
- **Ungleichschenklige Winkel.** UEA-Winkel behalten beide Schenkel durch IFC-Import und -Export und durch NC-Dateien. Ein Spiegeln dreht das Teil von Ende zu Ende.
- **Jede Werkstattzeichnung auf einmal.** Wählen Sie {{ui:Werkstattzeichnung}} in der Gruppe {{ui:Ausgabe}}, wenn nichts ausgewählt ist. Das Fenster listet jede Positionsnummer auf und zeigt jede als Vorschau an. {{ui:Alle herunterladen}} speichert ein PDF mit einer Seite je Marke, jede mit dem Titel „Blatt 3 von 42“. {{ui:PDF herunterladen}} speichert das gerade angesehene Blatt. U-Profile, Winkel und Hohlprofile bekommen jetzt auch Blätter. Siehe [Werkstattzeichnungen erstellen](topic:shop-drawings).
- **Meine Profile.** Ein eigenes Profil kann jetzt für jedes neue Modell behalten werden. Im Formular Eigenes Profil lassen Sie {{ui:In Meine Profile behalten}} angehakt. Die Liste {{ui:Meine Profile}} darunter hat {{ui:Speichern}}, {{ui:Hier verwenden}} und {{ui:Entfernen}}. Die Liste wird in diesem Browser gehalten (bis 200), nicht in Ihrem Konto. Siehe [Bleche und Profile](topic:plates-and-profiles).

### Analyse

- **Theorie zweiter Ordnung (P-Delta).** Setzen Sie {{ui:Theorie zweiter Ordnung (P-Delta)}} neben Ausführen im Reiter {{ui:Berechnung}}, und die Normalkräfte wirken auf den verformten Rahmen. Bleche und starre Decken bleiben Theorie erster Ordnung, mit einer Warnung. Siehe [Schnittgrößen, Auflager und Verformungen](topic:frame-analysis).
- **Eigenfrequenzen.** Der Block {{ui:Finite Elemente: Eigenfrequenzen}} unter den Ergebnissen findet die niedrigsten Eigenformen desselben Modells mit Periode und wirksamer modaler Masse und zeigt eine Eigenform am Modell. Siehe [Schnittgrößen, Auflager und Verformungen](topic:frame-analysis).
- **Windlasten und Erdbebenstandort.** Drei neue Blöcke im Reiter {{ui:Berechnung}}: {{ui:Windlasten (ASCE 7, Richtungsverfahren)}}, {{ui:Erdbeben: Standort und System (ASCE 7)}} und {{ui:ASCE 7-Lastkombinationen}}. Siehe [Wind, Erdbebenstandort und ASCE-7-Kombinationen](topic:wind-seismic-combinations).

### Gemeinsam arbeiten

- **Cursor und Namen.** In einer Live-Sitzung wird der Zeiger jeder Person im Modell mit Namen und Farbe gezeichnet. Was sie ausgewählt haben, bekommt einen Kasten.
- **Einer Person folgen.** Öffnen Sie {{ui:Personen}} in der Sitzung und wählen Sie {{ui:Folgen}} bei einem Namen. Ihre Ansicht bewegt sich mit der seinen. Die Gastgeberin oder der Gastgeber kann {{ui:Alle bitten, mir zu folgen}} wählen. Siehe [Einer Person in einer Live-Sitzung folgen](topic:follow-in-live).

### In jeder App

- Tooltips sind Bootstrap-Tooltips. Die Startkarte für Tipps hat eine Schließen-Schaltfläche, Reiterleisten scrollen seitwärts, wenn sie nicht passen, und der Browser-Tab nennt das geöffnete Dokument, gefolgt von DetailCraft und CadCraft.

## Behoben

- Ein eigenes Profil ging verloren, wenn Sie ein neues Modell begannen.
- U-Profile, Winkel und Hohlprofile fehlten im Satz der Werkstattzeichnungen.

## Ehrliche Grenzen

- Die Blöcke Wind, Erdbeben und Finite Elemente sind Prüfhilfen. Ihr Tragwerksplaner prüft die Ergebnisse; sie sind keine Nachweisprüfung nach Norm. Die USGS-Abfrage wurde an einem Ersatz getestet, nicht am echten Dienst.
- Finite Elemente und P-Delta wurden gegen Handrechnungen und geschlossene Lösungen geprüft, nicht an einem echten Gebäude. Die Knickanalyse ist nicht umgesetzt.
- Bisher hat keine britische Stahlbaufirma die britischen Profile ausprobiert, und NC-Dateien für ungleichschenklige Winkel sind auf keiner Maschine gelaufen.
- Der Werkstattzeichnungssatz gibt es nur als PDF.
- Sprachen außer Englisch sind maschinelle Entwürfe.
- Die Windows-Installationsprogramme sind nicht codesigniert (Weitere Informationen, dann Trotzdem ausführen). Das macOS-Image ist nicht notarisiert (Rechtsklick, dann Öffnen).

Frühere Änderungen stehen in den Hinweisen zu 0.8 und 0.8.1 weiter unten auf dieser Seite.

## Früher: 0.8 und 0.8.1

Dies ist, was sich in DetailCraft 0.8 (1. November 2026) und 0.8.1 (2. November 2026) gegenüber 0.7 geändert hat. 0.7 hat Stahlstäbe nachgewiesen. 0.8 plant die Hebevorgänge, schlägt Anschlüsse vor, prüft Gründungen und Bewehrung und rahmt Holz- und Leichtbauwände, -decken und -dächer ein.

### Neu

**Montage**

- **Montageplan und Film.** Im Reiter {{ui:Montage}} beschreiben Sie einen Kran (wo er steht, sein höchster Haken, das Anschlagmittel, das nicht in der Traglasttabelle steht) und geben die Zeilen seiner Traglasttabelle ein. DetailCraft hebt das Modell eine Montage nach der anderen, in Phasenfolge und Schicht für Schicht, und prüft jeden Hub gegen die Tabelle bei seinem Ausladungsradius und gegen die Reserve, die Sie festlegen. {{ui:Film speichern}} schreibt eine HTML-Datei, die offline in jedem Browser läuft, auch auf einem Telefon. Hübe, die über der Tabelle liegen, darüber hinausgehen oder zu hoch sind, stehen in {{ui:Probleme}}. Es ist ein Plan aus Ihren Zahlen, kein Hubplan. Siehe [Montageplan und Film](topic:erection-movie).

**Anschlüsse**

- **Anschluss-Autopilot.** Der Reiter {{ui:Autopilot}} betrachtet jede Verbindung ohne Anschluss und schlägt einen anhand der Profile vor: Fußplatten, Anschlusslaschen, Kopfplatten für die Träger, die Sie als Momententräger markieren, Stöße und Knotenbleche. Geben Sie eine gleichmäßige Last oder eine Endquerkraft an, dann folgt die Schraubenzahl der Bemessungstragfähigkeit der Schraube. {{ui:Alle hinzufügen}} fügt die Vorschläge als einen Rückgängig-Schritt hinzu. Es sind Startwerte zur Prüfung, keine Anschlussbemessung.
- **Konstruierbarkeitsprüfungen.** {{ui:Probleme}} zeigt eine Schraube, die ein Schlüssel nicht erreicht, Schrauben, die für die Nuss zu eng stehen, Kehlnähte außerhalb ihrer Größengrenzen und Hohlprofile, die Wasser halten. Der Schweißnahtzugang ist neu: Eine rundum laufende Kehlnaht, die der Schweißbrenner nicht erreicht, wird mit dem Bauteil im Weg und dem betroffenen Anteil der Naht aufgelistet. Siehe [Konstruierbarkeitsprüfungen](topic:constructability).

**Fundamente und Bewehrung**

- **Gründungsprüfungen.** Der Reiter {{ui:Gründung}} prüft Einzelfundamente, kombinierte Fundamente und Plattenfundamente auf dem Boden, den Sie beschreiben: Bodenpressung, Gleiten und Kippen aus Gebrauchslasten; Biegung, Querkraft, Durchstanzen, Verankerung und Mindestbewehrung aus Bemessungslasten (ACI 318-19). Eine Stütze nahe einem Rand oder einer Ecke wird mit dem Schnitt geprüft, der durch den Rand des Fundaments abgeschnitten wird. Die Setzung ergibt sich aus dem Bettungsmodul des Bodens. Ein biegsames Fundament wird auf Federn mit einem Bettungsmodul gelöst, und Pfahlgruppen und Stützwände haben eigene Felder. Stützenlasten können eingetippt oder aus der {{ui:Berechnung}} übernommen werden. Siehe [Gründungsprüfungen](topic:foundation-checks).
- **Bewehrungsdichte-Karte.** Der Reiter {{ui:Bewehrungsdichte}} zeichnet eine Wärmekarte jedes Fundaments von oben: wo die Stäbe zu wenig Platz lassen, damit der Beton hinabkommt. Verglichen wird mit der lichten Abstandsregel und, wenn Sie sie angeben, mit dem größten Zuschlag und dem Rüttelkopf. Siehe [Bewehrungsdichte-Karte](topic:rebar-congestion).

**Rahmenbau und Lieferung**

- **Holz- und Leichtbau-Rahmen.** Der Reiter {{ui:Rahmenbau}} rahmt Wand-, Decken- und Dachtafeln mit jedem Teil, einer Zuschnittliste, dem Material zum Einkauf und einer maßstäblichen Werkstattzeichnung. {{ui:Als Stäbe platzieren}} setzt die Teile in das Modell, und {{ui:PDF-Blätter}} speichert ein Blatt für jede Tafel. Die Maße, Abstände und Stürze legen Sie fest. DetailCraft prüft nicht, ob sie die Last tragen. Siehe [Holz- und Leichtbau-Rahmentafeln](topic:framing-panels).
- **Lagerbestand und Lieferzeiten beim Lieferanten.** Der Reiter {{ui:Lieferung}} liest eine Lagerliste des Lieferanten (CSV) und zeigt für jeden Querschnitt der Zuschnittliste, ob genug auf Lager ist und wie lang die Wartezeit ist. Fehlmengen und späte Querschnitte stehen in {{ui:Probleme}}. Es wird nichts bestellt. Siehe [Lagerbestand und Lieferzeiten](topic:supplier-stock).

**Analyse und Bemessung**

- **Was bricht zuerst?** Im Reiter {{ui:Berechnung}} findet der Knopf die maßgebende Tragfähigkeitskombination, den schwächsten Stab und wie weit die Lasten wachsen können, bevor der erste Stab seine Grenze erreicht. Dazu kommt die schwächste Kopfplatte oder Anschlusslasche, wo die Scherfestigkeit ihrer Schrauben bekannt ist. Dafür braucht es zuerst die Kombinationen und eine Bemessungsnorm. Lochleibung, Blockscherversagen, Schweißnähte und Hebelwirkung werden nicht geprüft. Ihr verbundener Assistent kann dasselbe anfragen.
- **Live.** Setzen Sie {{ui:Live: nach jeder Änderung neu lösen}}, dann wird der Rahmen nach jeder Änderung neu gelöst.
- **Beton, mehr.** Eine schlanke Stütze in einem unverschieblichen Rahmen wird für ihr vergrößertes Moment bemessen (ACI 318-19 6.6.4.5). Die seismische Periode kann aus der Analyse nach dem Verfahren von Rayleigh übernommen werden. Eine Platte aus Blechen erhält den Stahl, den jede Lage aus ihren Momenten braucht, und die einachsige Querkraft. Siehe [Betonbauteile prüfen und Erdbebenlasten erzeugen](topic:concrete-and-seismic).
- **Für einen Tragwerksplaner zum Prüfen.** Die Ergebnisse von Gründung, Beton und „Was bricht zuerst?“ sind Hilfen. Windlasten sind nicht umgesetzt.

**In jeder App**

- **Sprachen.** Die Hilfe ist in 54 Sprachen. Diejenigen außer Englisch sind maschinelle Entwürfe, bis eine Muttersprachlerin oder ein Muttersprachler sie liest. Zehn sind neu (Litauisch, Lettisch, Bosnisch, Marathi, Telugu, Albanisch, Afrikaans, Filipino, Swahili, Usbekisch).
- **Symbolleistenzeilen.** {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Symbolleistenzeilen}} wählt Umbruch, 2 Zeilen oder 1 Zeile. Eine Leiste, die schon passt, bleibt, wie sie ist. Die übrigen scrollen seitwärts.
- **Eigenschaftsraster.** Die Felder des Fundaments verwenden das gemeinsame Raster: einklappbare Kategorien und eine kompakte Dichte. Eingetippte Rechnungen wie 2*450 funktionieren weiterhin.
- **Eingabegeräte.** Trackpad, Stift, 3D-Maus, Controller und MIDI können die Apps steuern. Siehe [In 3D navigieren](topic:navigate-3d).
- **Bereich Probleme.** Die Warnungen der neuen Prüfungen erscheinen im selben Bereich {{ui:Probleme}} wie bisher.
- **Verbinden Sie Ihre KI.** Ihr eigener Assistent, verbunden über CadCraft Studio, arbeitet mit allen acht Apps und sieht nur, was Sie erlauben. Ein-Klick-Verbindung, der gehostete Connector und Ihr eigener API-Schlüssel in Studio sind noch in Arbeit. Siehe [DetailCraft mit einem KI-Assistenten verwenden](topic:use-with-ai-assistants).

### In 0.8.1 behoben

- **Sprachen in Studio.** Studio und die gepackten Versionen können die Sprache zur Laufzeit umschalten. Vorher gab es nur Englisch. Es ist noch nicht auf jeder Plattform getestet: Sagen Sie uns Bescheid, wenn die Sprache sich nicht ändert.
- **Fensterauswahl mit Kreuzen.** Die Installationsprogramme von 0.8.1 enthalten das Auswählen per Fenster bereits richtig, wie in der Web-Version von 0.8. Ein älteres Installationsprogramm tat das nicht.
- **Tablets im Hochformat.** Überschüssige Rasterhöhe geht an die Zeichenfläche, und das Blattlayout beginnt bei 760 px oder weniger.

### Noch nicht in dieser Version

- **Das Senden von NC an eine Maschine** ist nicht freigegeben.
- **Windlasten** für Beton sind nicht umgesetzt. Die Beton- und Gründungsprüfungen sind für einen Tragwerksplaner zur Prüfung bestimmt.
- **Codesignierung.** Die Windows-Installationsprogramme und das macOS-.dmg sind nicht signiert. Daher kann Windows warnen, und macOS verlangt einen Rechtsklick, dann Öffnen.

Frühere Änderungen stehen unter [Neuerungen in 0.7](topic:whats-new-0-7).

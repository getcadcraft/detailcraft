---
title: DetailCraft mit einem KI-Assistenten verwenden
summary: Lassen Sie Ihren eigenen KI-Assistenten oder ein Skript das Modell, seine Bauteile, Probleme und Kollisionen lesen, Stäbe und Anschlüsse hinzufügen, speichern und exportieren (auch USD): Berechtigungen, Verbindung über CadCraft Studio und das Aktivitätsprotokoll.
keywords: KI, Assistent, Agent, mcp, Model Context Protocol, Skript, Automatisierung, Bauteile, Kollisionen, Anschlüsse, Berechtigungen, Trennen, Aktivität, rückgängig
from: d2220e3a
---

## Was Sie lernen werden

Wie Sie einen KI-Assistenten (oder ein Skript, das Sie geschrieben haben) mit DetailCraft arbeiten lassen, und wie Sie entscheiden, was er anfassen darf.

DetailCraft hat **keine eigene KI** und sendet nichts irgendwohin. Den Assistenten bringen Sie mit: jedes Programm, das das Model Context Protocol (MCP) spricht. DetailCraft gibt ihm nur Werkzeuge, und Sie wählen, welche.

## Einschalten

1. Öffnen Sie {{ui:Einstellungen}} (das Zahnrad in der App-Leiste oder {{key:Mod+,}}) und gehen Sie zum Reiter {{ui:DetailCraft}}.
2. Setzen Sie unter {{ui:Assistenten}} den Haken bei **KI-Assistenten und Skripten die Nutzung von DetailCraft erlauben**. Er ist aus, bis Sie ihn setzen.
3. Wählen Sie, was er darf: **Lesen** ist anfangs angehakt. Setzen Sie **Bearbeiten**, **Speichern** oder **Exportieren** nur dann, wenn Sie sie brauchen.

Werkzeuge außerhalb der Berechtigungen, die Sie angehakt haben, werden dem Assistenten nicht angeboten. Fragt er trotzdem danach, lehnt DetailCraft ab und schreibt es ins Aktivitätsprotokoll. Den Schalter auszuschalten beendet sofort jede Verbindung.

## Ihren Assistenten verbinden

Assistenten verbinden sich über **CadCraft Studio** auf Ihrem Computer. Studio startet einen kleinen Server, den nur dieser Computer erreichen kann, geschützt durch einen Token, den es bei jedem Start erzeugt. Wählen Sie in Studio {{ui:Assistenten verbinden}} und kopieren Sie Adresse und Token in Ihren Assistenten. Studio zeigt die genauen Einstellungen zum Einfügen. Teilen Sie den Token nie.

:::note
Ein Browser-Tab kann keine Verbindung für einen Assistenten öffnen. In den Browser-Apps hat der Schalter keine Wirkung, bis Sie CadCraft Studio auf Ihrem Computer verwenden.
:::

## Sie behalten die Kontrolle

- **Jede Änderung ist ein Rückgängig-Schritt**, gekennzeichnet als die des Assistenten (zum Beispiel „Assistent: Träger hinzufügen“, „Assistent: Knotenbleche hinzufügen“). {{key:Mod+Z}} nimmt die letzte Änderung des Assistenten als Ganzes zurück. Das eigene `undo` des Assistenten nimmt nur seine eigenen Schritte zurück, nie Ihre, es sei denn, er verlangt das ausdrücklich.
- **Er wartet auf Sie.** Während Sie ein Bauteil platzieren, Teile verschieben oder einfügen, lehnt DetailCraft die Änderungen des Assistenten ab und fordert ihn auf, es erneut zu versuchen.
- **Sie erkennen, wenn einer verbunden ist.** Eine Schaltfläche in der App-Leiste nennt den Assistenten, solange er verbunden ist. Klicken Sie darauf, um zu sehen, was er darf, oder um ihn zu trennen.
- **Aktivität.** {{ui:Einstellungen}} › {{ui:DetailCraft}} › {{ui:Assistenten}} › {{ui:Aktivität}} listet jeden Aufruf auf: wann, welches Werkzeug und ob erledigt oder abgelehnt. {{ui:Protokoll speichern}} behält eine Kopie.

## Was ein Assistent anfordern kann

Alle Längen sind in Millimetern, Punkte `[x, y, z]` mit z nach oben, wie im Modell.

| Werkzeug | Berechtigung | Was es tut |
|---|---|---|
| `app_info`, `model_describe` | Lesen | Das geöffnete Modell: Raster, Ebenen, Phasen, Stäbe nach Typ und Profil, Anschlüsse, Fundamente, Treppen, Bauteile, Stahlgewicht, Probleme |
| `parts_list` | Lesen | Positionsnummern mit Profil, Material, Schnittlänge, Anzahl, Gewicht, Phase und Montagemarken; nach Typ, Profil, Marke oder Phase |
| `problems_list` | Lesen | Was der Reiter {{ui:Probleme}} auflistet, jeweils mit dem Gegenstand |
| `clash_check` | Lesen | Die [Kollisionsprüfung](topic:clash-check) mit ihrer Toleranz und den Phasen |
| `selection_get` | Lesen | Was Sie ausgewählt haben |
| `selection_set` | Bearbeiten | Wählt Stäbe, Anschlüsse, Fundamente oder Treppen (nach ID oder Positionsnummer), um sie Ihnen zu zeigen; ändert nichts |
| `member_add` | Bearbeiten | Ein Träger, eine Stütze, eine Aussteifung oder ein Blech zwischen zwei Punkten |
| `connection_add` | Bearbeiten | Kopfplatten, Anschlusslaschen, Fußplatten, Stöße oder Knotenbleche, wo die angegebenen Stäbe zusammentreffen, so wie die Schaltflächen {{ui:Anschlüsse}} es tun |
| `connection_get` | Lesen | Ein Anschluss nach ID: sein Typ, die Stäbe, die er verbindet, und jeder Parameter, wie der Bereich rechts ihn zeigt (Millimeter, Güten). Diese Namen verwenden Sie mit `connection_set` |
| `connection_set` | Bearbeiten | Ändert Parameter eines oder mehrerer Anschlüsse nach ID, so wie der Bereich rechts es tut. Namen, die für diesen Anschluss unbekannt sind, werden als ignoriert aufgelistet, und die Probleme der geänderten Anschlüsse kommen zurück |
| `connection_delete` | Bearbeiten | Löscht Anschlüsse nach ID; die Stäbe bleiben |
| `member_set` | Bearbeiten | Ändert einen Stab: Anfangs- und Endpunkte, Profil, Material, Drehung, Position (oben, Mitte, unten), Name oder Phase. Weggelassene Felder bleiben erhalten |
| `member_delete` | Bearbeiten | Löscht Stäbe nach ID; ihre Anschlüsse gehen mit ihnen |
| `footing_add` | Bearbeiten | Ein bewehrtes Stahlbeton-Einzelfundament, so wie das Werkzeug {{ui:Fundament}} es erstellt: Mittelpunkt, Oberkante, Länge, Breite, Tiefe, Drehung, Beton, Matten-Stäbe und Anschlussstäbe |
| `footing_set` | Bearbeiten | Ändert ein Fundament (die Felder von `footing_add`; Matte und Anschlussstäbe werden mit den vorhandenen zusammengeführt) |
| `bolt_add` | Bearbeiten | Lose Schrauben oder Ankerstangen: für jede ihren Durchmesser, ihre Länge, Güte, Art (Schraube oder Ankerschraube), ihren Kopfpunkt und ihre Achse (die Richtung vom Kopf zur Spitze) |
| `undo` | Bearbeiten | Nimmt die letzten Schritte des Assistenten zurück |
| `model_save` | Speichern | DetailCraft-eigenes {{ui:Speichern}}. Mit einem `path` (eine `.detailcraft`-Datei in einem erlaubten Ordner) ist es Speichern unter, und spätere Speicherungen gehen dorthin. Ein Modell ohne Datei braucht einen Pfad |
| `model_export` | Exportieren | IFC, NC-Dateien, Stückliste, Biegeliste, KISS-Datei oder Zuschnittliste, so wie die Schaltflächen {{ui:Ausgabe}} sie erstellen |
| `usd_export` | Exportieren | Das Stahlmodell als USD (.usda, .usdc oder .usdz), so wie {{ui:Ausgabe}} › {{ui:USD}} es schreibt (siehe [Stahlmodell als USD exportieren](topic:usd)). In Studio kann es die Datei in einen Ordner schreiben, den Sie erlaubt haben |

## Auf einem Server ohne Bildschirm

Studio kann auf einem Linux-Rechner ohne Bildschirm laufen: `cadcraft-studio --headless --root ~/jobs --allow read,edit,save,export`. Die Einstellungen müssen nicht geöffnet werden, und kein Ordner muss gewählt werden: Die Apps schalten sich von selbst ein. Ihr Assistent öffnet DetailCraft mit `studio_apps_open`, liest das Modell (`model_describe`, `parts_list`), fügt Stäbe und Anschlüsse hinzu und schreibt OpenUSD (`usd_export`) in den Ordner `--root`. Er kann nur diesen Ordner erreichen, und nur das, was `--allow` nennt. Die vollständigen Schritte, die Befehlszeile und wie sich ein Assistent verbindet, stehen in der Hilfe von Studio: **Studio auf einem Server ohne Bildschirm ausführen** (auf dem Startfenster von Studio drücken Sie {{key:F1}}).

## Wenn etwas nicht funktioniert

- **Der Assistent sieht keine DetailCraft-Werkzeuge:** Prüfen Sie, ob der Schalter in diesem Fenster eingeschaltet ist und das Fenster in Studio geöffnet ist.
- **„needs the edit permission“** (oder Speichern, Exportieren): Setzen Sie den Haken unter {{ui:Assistenten}}, dann fragen Sie erneut.
- **„The person is placing a member“** („Die Person platziert gerade einen Stab“): Beenden Sie, was Sie tun (oder drücken Sie {{key:Esc}}), dann lassen Sie den Assistenten es erneut versuchen.
- **„401“- oder „token“-Fehler:** Der Token hat sich geändert (Studio wurde neu gestartet oder {{ui:Neuer Token}}). Kopieren Sie den neuen in die Einstellungen des Assistenten.

## Mit dem beginnen, was er kann, und lange Aufgaben

Bevor er anfängt, kann ein über Studio verbundener Assistent eine Übersicht anfordern: welche Apps geöffnet sind und Assistenten annehmen, was Sie in jeder erlaubt haben, was die Werkzeuge jeder App lesen, ändern, speichern oder exportieren können (je eine Zeile), welche nur prüfen, die Einheiten, mit denen die App arbeitet, die fertigen Abläufe dazu und welche Werkzeuge zusammengehören (zum Beispiel: eine Änderung zuerst als Vorschau testen, dann eine Prüfung ausführen). Die Übersicht entsteht aus dem, was die Apps und Ihre erlaubten Add-ons jetzt anbieten, sodass sie nie veraltet.

Der Assistent erfährt auch, wenn sich diese Liste ändert. Wenn Sie eine App öffnen, Assistenten ein- oder ausschalten, Berechtigungen ändern oder die Werkzeuge eines Add-ons erlauben oder entziehen, wird ein über den Verbindungsbefehl von Studio verbundener Assistent innerhalb weniger Sekunden benachrichtigt und fragt selbst nach der neuen Liste. Einer, der sich über Adresse und Token verbindet, sieht die Änderung beim nächsten Abfragen.

Lange Aufgaben zeigen, wie weit sie sind, und können gestoppt werden. Gibt ein Assistent das Warten auf einen langen Aufruf auf, hört Studio ebenfalls auf und sagt der App, sie solle anhalten. Eine Änderung, die gerade gemacht wird, wird fertiggestellt, nie halb gelassen, sodass sie weiterhin ein Schritt ist, den Sie rückgängig machen können. Die Fortschrittsmeldungen erreichen Assistenten, die den Befehlszeilenserver verwenden. Über Studio tun sie es noch nicht.

## Siehe auch

- [Rezepte für KI-Assistenten](common:assistants-recipes): ausgearbeitete Beispiele, jeweils mit den Werkzeugen, die sie aufrufen.

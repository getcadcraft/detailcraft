---
title: DetailCraft-Einstellungen
summary: Neue Stäbe als US- oder europäische Profile beginnen, festlegen, wie weit Duplizieren eine Kopie versetzt, wählen, ob Kopien ihre Anschlüsse mitbringen, und Schrauben in der 3D-Ansicht ein- oder ausblenden.
keywords: Einstellungen, Voreinstellungen, Blattgröße, Papiergröße, Zeichnungen, Optionen, Stahl, aisc, en, europäische, US-Profile, metrische Profile, Standardprofil, Güte, s355, a992, Versatz beim Duplizieren, Versatz beim Einfügen, Anschlüsse kopieren, Schrauben, Ankerstangen, Schrauben ausblenden, zurücksetzen, Einstellungen durchsuchen, Einstellung finden
from: 78049982
---

Öffnen Sie {{ui:Einstellungen}} über das Zahnrad in der App-Leiste oder mit {{key:Mod+,}}. Der erste Reiter, {{ui:DetailCraft}}, enthält die Einstellungen, die zu dieser App gehören. {{ui:Allgemein}} enthält die, die alle CadCraft-Apps gemeinsam haben (Design, Symbolleiste, Bereiche). Die Einstellungen von DetailCraft existieren nur in der App: Sie ändern sie hier, sie wirken sofort, und dieser Browser merkt sie sich. Sie werden nicht in Ihrer Modelldatei gespeichert.

## Neue Stäbe

Mit welchen Profilen und Güten die Setzwerkzeuge beginnen:

| Werkzeug | US-Profile (AISC), A992 | Europäische Profile (EN), S355 |
|---|---|---|
| {{ui:Träger}} | W16x26, A992 | IPE300, S355 |
| {{ui:Stütze}} | W12x50, A992 | HEB200, S355 |
| {{ui:Aussteifung}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Blech}} | A36 | S355 |

US-Profile sind der Start. Die europäische Auswahl nimmt für Aussteifungen ein HEA160, weil der EN-Katalog von DetailCraft noch keine Hohlprofile hat ([Profilkatalog](topic:profile-catalog)). Sie können für das nächste Teil im Bereich {{ui:Eigenschaften}} weiterhin jedes Profil und jede Güte wählen, solange ein Setzwerkzeug aktiv ist. Stäbe, die schon im Modell sind, behalten ihr eigenes Profil und ihre Güte.

## Duplizieren und Einfügen

- **Versatz (mm)**: x, y und z. {{ui:Duplizieren}} ({{key:Mod+D}}) setzt die Kopie so weit vom Original entfernt, und das Formular {{ui:Mit Versatz einfügen (mm, vom Original)}} beginnt damit. Es beginnt bei 6000, 0, 0: ein 6-m-Feld entlang der nummerierten Raster. Stellen Sie Ihren Feldabstand ein oder in z eine Geschosshöhe, um eine Etage nach oben zu kopieren.
- **Kopfplatten und Fußplatten mit ihren Stäben kopieren** (anfangs eingeschaltet): Ein Anschluss kommt nur mit einer Kopie mit, wenn jeder Stab, den er verbindet, mitkopiert wird. Schalten Sie es aus, um Stäbe und Fundamente ohne ihre Anschlüsse zu kopieren, etwa um auf der Kopie einen anderen Anschluss auszuprobieren.

Siehe [Kopieren, Einfügen und Duplizieren](topic:copy-paste).

## 3D-Ansicht

**Schrauben und Ankerstangen anzeigen** (anfangs eingeschaltet). Schalten Sie es aus, um sie in der Ansicht auszublenden und die Löcher und Bleche einer überladenen Verbindung zu sehen. Ausgeblendete Schrauben lassen sich nicht anklicken; klicken Sie auf das Blech, um den Anschluss zu wählen. Stückliste, Zeichnungen und jeder Export enthalten weiterhin jede Schraube und Stange.

## Ecksymbol

Was in der Ecke der 3D-Ansicht erscheint: **Ansichtswürfel** (der Start; oben rechts. Klicken Sie auf eine Fläche, Kante oder Ecke, um von dort zu schauen, ziehen Sie ihn zum Drehen, oder ziehen Sie seinen Kompassring, um das Modell zu drehen), **Achsensymbol** (ein kleines X-, Y-, Z-Zeichen unten links, das sich mit der Ansicht dreht: X rot, Y grün, Z blau) oder **Keine**. Das gilt nur in {{ui:3D}}; {{ui:Grundriss}} und {{ui:Ansicht}} zeigen keines von beiden. Siehe [Der Ansichtswürfel](topic:view-cube).

## Zurücksetzen

{{ui:DetailCraft-Einstellungen zurücksetzen}} unten im Dialog setzt diese auf den Start zurück (US-Profile, Versatz 6000, 0, 0, Anschlüsse kopiert, Schrauben angezeigt), zusammen mit denen von {{ui:Allgemein}}.

## Zeichnungen

**Blattgröße**: die Größe, auf der Übersichtszeichnungen und Werkstattzeichnungen quer erstellt werden: A4, A3 (der Start), A2, A1, ANSI B, ANSI C oder ANSI D. Die Fenster {{ui:Zeichnungen}} und Werkstattzeichnung haben dieselbe Liste. Siehe [Übersichts- und Montagezeichnungen](topic:drawings).

## Bewehrung

- **ASTM-Stabnamen**: #3 bis #11, oder die Softmetric-Bezeichnungen #10 bis #36 für dieselben Stäbe.
- **Formcodes der Biegeliste**: die S-, L- und U-Formen von DetailCraft; ACI-315-Typen; oder BS-8666-Formcodes. Siehe [Bewehrungsreferenz](topic:rebar-reference).

## Ziehen zum Wählen

**Rechteck** (wie bisher) oder **Lasso**: eine freihändige Linie, wobei {{key:Space}} während des Ziehens zwischen innen, berührend und Zaun wechselt. Siehe [Auswahl per Fenster](topic:select-and-change#select-with-a-window).

## Einstellungen durchsuchen

Tippen Sie in das Feld **Einstellungen durchsuchen** oben in {{ui:Einstellungen}} (oder drücken Sie {{key:Ctrl+F}}, während die Einstellungen offen sind), um eine Einstellung zu finden, ohne zu wissen, in welchem Reiter oder Abschnitt sie steht. Die Suche prüft den Namen der Einstellung, ihren Hilfetext und den Namen des Abschnitts, in dem sie steht, auf beiden Reitern. Jedes Wort, das Sie eingeben, engt die Liste ein. Ein Abschnitt, dessen eigener Name passt, zeigt alles darin. Während Sie suchen, tritt die Abschnittsliste beiseite, und jeder Treffer wird nacheinander angezeigt, wobei zusammengeklappte Teile mit einem Treffer geöffnet werden. Wenn nichts passt, sagt Einstellungen „Keine Einstellungen gefunden“. Drücken Sie {{key:Esc}}, um das Feld zu leeren (erneut drücken, um die Einstellungen zu schließen), oder wählen Sie einen Reiter, um zur normalen Ansicht zurückzukehren.

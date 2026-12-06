---
title: Menu, tasti e mouse
summary: Scegliere uno stile di menu adatto al proprio modo di lavorare, assegnare a qualsiasi comando un proprio tasto, spostare i comandi tra le schede della barra multifunzione, e impostare cosa fanno la rotella e i pulsanti del mouse.
keywords: stile menu, menu, barra multifunzione, barra degli strumenti, riga di comando, scorciatoie da tastiera, tasti di scelta rapida, tasti, personalizza, riassegna, mouse, rotella, inverti, direzione dello zoom, pulsante centrale, pulsante destro, panoramica, orbita, esporta, importa, passare, familiare, disegno classico, barra multifunzione acciaio
from: b388f564
---

I comandi di DetailCraft sono gli stessi qualunque sia il modo in cui vi si accede. Uno stile di menu decide solo dove si trovano sullo schermo, come si chiamano lì e quali tasti li eseguono. Sceglierne uno in {{ui:Impostazioni}} ({{key:Mod+,}}) › {{ui:DetailCraft}} › {{ui:Menu, tasti e mouse}}; il cambiamento è immediato, e questo browser lo ricorda.

## I tre stili

| Stile | Cosa si ottiene |
|---|---|
| {{ui:DetailCraft}} | La barra degli strumenti propria di DetailCraft (File, Modifica, Posiziona, Collega, Uscita) e i suoi tasti a una lettera: {{key:V}} seleziona, {{key:B}} trave, {{key:C}} pilastro, {{key:R}} controvento, {{key:P}} piastra, {{key:F}} plinto, {{key:S}} scala. Lo stile di partenza. |
| {{ui:Disegno classico}} | Per chi digita i comandi: una piccola barra multifunzione ({{ui:Home}}, {{ui:Vista}}, {{ui:Uscita}}) e una riga di comando. Digitare BEAM, COLUMN, BRACE, PLATE, FOOTING, STAIR, ENDPLATE, BASEPLATE, SHEARTAB, SPLICE, GUSSET, U (annulla), ZOOM, PLAN, 3D, DRAWINGS, NC o HELP e premere {{key:Enter}}; {{key:Enter}} su nulla ripete l'ultimo comando, {{key:Esc}} lo cancella. Iniziare a digitare ovunque e le lettere vanno alla riga di comando. Il pulsante centrale sposta la vista; in 3D, {{key:Shift}} e il pulsante centrale orbitano, mentre un trascinamento con il pulsante sinistro o destro non fa nulla. |
| {{ui:Barra multifunzione acciaio}} | Schede disposte come fanno i programmi di dettaglio dell'acciaio: {{ui:Modellazione}} (aste, calcestruzzo, scale), {{ui:Dettaglio}} (unioni), {{ui:Modifica}}, {{ui:Disegni}} (disegni e report), {{ui:Fabbricazione}} (file NC, IFC) e {{ui:Vista}}, con un menu {{ui:File}} e pulsanti rapidi a destra. I tasti a una lettera restano. Il pulsante centrale sposta la vista; in 3D il pulsante sinistro ruota. |

Ogni stile mantiene {{key:Mod+Z}}, {{key:Mod+Y}}, {{key:Mod+S}}, {{key:Mod+O}}, {{key:Mod+C}}, {{key:Mod+X}}, {{key:Mod+V}}, {{key:Mod+Shift+V}}, {{key:Mod+D}} e {{key:Mod+A}}. Le barre multifunzione contengono anche {{ui:3D}}, {{ui:Pianta}}, {{ui:Prospetto}} e {{ui:Adatta}} della barra della vista.

:::tip
Un tasto che appartiene al layout di DetailCraft, ma che lo stile ha assegnato a un altro comando, non fa nulla, e la riga di stato indica dove è finito il suo comando ("Nella mia barra multifunzione acciaio, Pilastro è Ctrl+Alt+C"). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} e le frecce mantengono sempre il loro significato, e mentre un'asta è posizionata a metà o una copia segue il puntatore, le lettere appartengono a DetailCraft.
:::

## Cosa cambia con lo stile

Uno stile cambia più della posizione dei pulsanti. Può anche cambiare le scorciatoie da tastiera e ciò che fanno i pulsanti del mouse. Sotto le schede degli stili, {{ui:Impostazioni}} elenca ciò che fa lo stile scelto: cosa è visibile sullo schermo, cosa fa un trascinamento in 3D, quali pulsanti spostano la vista, la rotella e la tastiera. Il layout dello schermo sotto {{ui:Impostazioni}} › {{ui:Generali}} › {{ui:Layout}} è una scelta separata: un layout con "Ribbon" nel nome non è la stessa cosa di uno stile di menu a barra multifunzione.

:::tip
**Un trascinamento con il pulsante sinistro non ruota più il modello 3D?** {{ui:Disegno classico}} lo fa di proposito, come i programmi che segue. In quello stile, tenere premuto {{key:Shift}} e trascinare con il pulsante centrale per orbitare, oppure usare il cubo di navigazione. Per ripristinare l'orbita con il pulsante sinistro, scegliere lo stile proprio dell'app (la prima scheda), oppure fare clic su {{ui:Personalizza…}}, aprire {{ui:Mouse}} e impostare il pulsante sinistro sotto {{ui:Trascinamento nelle viste 3D}} su orbita.
:::

## Personalizzarlo

1. Scegliere lo stile più vicino a ciò che si desidera, poi fare clic su {{ui:Personalizza…}}.
2. In {{ui:Tasti e menu}}, cercare un comando (aiuta la casella di ricerca). Fare clic su {{ui:Aggiungi un tasto}} e premere il tasto, oppure due tasti di seguito per un tasto a due lettere. Fare clic su un tasto per rimuoverlo.
3. Con una barra multifunzione, {{ui:Dove si trova}} sposta il comando in un'altra scheda e pannello, nel menu {{ui:File}}, oppure in {{ui:Solo tasti}}.
4. In {{ui:Mouse}}, impostare la rotella, i pulsanti che spostano la vista di pianta e prospetti, e ciò che fa ogni pulsante nella vista 3D.
5. Dargli un nome e fare clic su {{ui:Salva}}.

Salvare uno stile integrato crea una copia propria ("La mia barra multifunzione acciaio"); quello integrato non cambia mai. Un tasto assegnato a due comandi appare in rosso e va corretto prima di poter salvare.

## Mouse

- **Rotella del mouse**: {{ui:Scorrere in avanti ingrandisce}} (all'avvio) oppure {{ui:Scorrere in avanti riduce}}, e con quale velocità. Il pizzico su trackpad ingrandisce sempre nel verso in cui si muovono le dita.
- **Spostare la vista di pianta e prospetti con**: il pulsante centrale, il pulsante destro, o entrambi. Con lo strumento Seleziona il pulsante sinistro disegna sempre una finestra di selezione.
- **Trascinamento nella vista 3D**: {{ui:Di ogni vista}} mantiene i pulsanti di DetailCraft (sinistro orbita, centrale ingrandisce, destro sposta). Oppure impostare ogni pulsante su orbita, panoramica, zoom o nessuna azione; {{key:Shift}} con un pulsante che orbita o sposta scambia i due.

## Portarlo con sé

{{ui:Esporta}} salva lo stile in uso come un piccolo file `.ccinput.json`; {{ui:Importa…}} ne aggiunge uno, da un altro computer o da un collega. Un file importato può puntare solo ai comandi propri di DetailCraft: tutto il resto viene escluso e conteggiato nella riga di stato. {{ui:Elimina questo stile}} rimuove uno dei propri.

:::note
Queste impostazioni restano in questo browser. {{ui:Usa questo stile in ogni app}} sotto le schede degli stili fa aprire ogni app nel suo stile corrispondente (la propria barra degli strumenti, una barra multifunzione o il Disegno classico), con le modifiche fatte in ciascuna app. DetailCraft non ha uno stile a barra dei menu: quando per ogni app viene scelta la barra dei menu di un'altra app, DetailCraft mantiene la propria barra degli strumenti.
:::

Correlati: [Tasti e mouse](topic:keyboard) · [Impostazioni di DetailCraft](topic:settings) · [Passare da altro software di dettaglio](topic:coming-from)

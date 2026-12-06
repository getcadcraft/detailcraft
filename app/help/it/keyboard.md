---
title: Tasti e azioni del mouse
summary: Ogni scorciatoia da tastiera e ogni azione del mouse, del trackpad e del tocco in DetailCraft, dal codice.
keywords: tastiera, scorciatoie, tasti di scelta rapida, tasti, mouse, trackpad, tocco, ctrl, comando, promemoria
from: ba5e1e54
---

Come sono scritti i tasti in questa guida: [Tasti, mouse e trackpad](common:keys). Su un Mac, {{key:Mod}} è il tasto Cmd; altrove è Ctrl.

## Strumenti

Funzionano quando il cursore non è in un campo di testo o numerico.

| Tasto | Funzione |
|---|---|
| {{key:V}} | {{ui:Seleziona}} |
| {{key:B}} | {{ui:Trave}} |
| {{key:C}} | {{ui:Pilastro}} |
| {{key:R}} | {{ui:Controvento}} |
| {{key:P}} | {{ui:Piastra}} |
| {{key:F}} | {{ui:Plinto}} |
| {{key:S}} | {{ui:Scala}} |
| {{key:M}} | Sposta la selezione scegliendo due intersezioni di griglia ([Selezionare con una finestra, spostare, ruotare, specchiare, modificare molti](topic:select-and-change)) |
| {{key:Esc}} | Chiude una finestra di selezione in trascinamento o rimette a posto le parti trascinate; annulla uno spostamento, il primo punto di una trave, di un controvento o di una piastra, o un'incollatura; premere di nuovo per tornare a {{ui:Seleziona}}; in {{ui:Seleziona}}, cancella la selezione. Con il menu {{ui:Altro}} aperto, lo chiude |
| {{key:Delete}} o {{key:Backspace}} | Elimina la selezione (tutto ciò che è selezionato, in un solo passo di annullamento) |

## File e modifica

| Tasto | Funzione |
|---|---|
| {{key:Mod+S}} | Salva il modello (download). Funziona anche mentre si digita in un campo |
| {{key:Mod+O}} | Apre un modello. Funziona anche mentre si digita in un campo |
| {{key:Mod+Z}} | Annulla (fuori dai campi di testo; dentro un campo annulla la digitazione) |
| {{key:Mod+Y}} o {{key:Mod+Shift+Z}} | Ripristina |

## Copia e incolla

Funzionano quando il cursore non è in un campo di testo o numerico (lì copiano, incollano e selezionano il testo come di consueto). Ogni incolla, taglia, duplica o elimina è un solo passo di annullamento. Altro: [Copia, incolla e duplica](topic:copy-paste).

| Tasto | Funzione |
|---|---|
| {{key:Mod+C}} | {{ui:Copia}} le aste e i plinti selezionati (con i loro fori, scassi e unioni) |
| {{key:Mod+X}} | {{ui:Taglia}}: copia la selezione, poi la elimina |
| {{key:Mod+V}} | {{ui:Incolla}}: la copia segue il puntatore; fare clic su un'intersezione di griglia per collocarla |
| {{key:Mod+Shift+V}} | {{ui:Incolla nella stessa posizione}}: alle coordinate da cui è stata copiata |
| {{key:Mod+D}} | {{ui:Duplica}}: una copia subito, spostata dall'offset in [Impostazioni di DetailCraft](topic:settings) |
| {{key:Mod+A}} | {{ui:Seleziona tutto}}: ogni asta, unione e plinto |
| {{key:Esc}} | {{ui:Deseleziona tutto}} |

Se si è selezionato del testo nella pagina (per esempio in una tabella di report) e nulla nel modello, {{key:Mod+C}} copia il testo, come di consueto.

{{ui:Nuovo}}, {{ui:Esempio}} e le esportazioni non hanno tasti; usare la barra degli strumenti.

Nessuno di questi tasti fa nulla mentre è aperta una finestra di dialogo (l'anteprima del disegno di officina o una domanda).

## Campi e pannelli

| Tasto | Funzione |
|---|---|
| {{key:Enter}} o {{key:Tab}} | Applica un valore digitato (ogni modifica è un passo di annullamento) |
| {{key:Enter}} in un campo di {{ui:Griglie}}, {{ui:Livelli}}, {{ui:Profilo personalizzato}}, foro o scasso | Uguale a scegliere il pulsante di quel modulo |
| {{key:Left}} {{key:Right}} | Spostarsi tra le schede {{ui:Problemi}}, {{ui:Distinta dei materiali}} e {{ui:Distinta di piegatura}} quando una scheda ha il fuoco |
| {{key:Esc}} | Chiude l'anteprima del disegno di officina o una finestra di domanda (come {{ui:Annulla}}) |

## Schermo e guida

| Tasto | Funzione |
|---|---|
| {{key:Ctrl+Shift+F}} | Scorre tra normale, schermo intero, schermo intero con le barre nascoste. Control su ogni computer, anche su Mac |
| {{key:Mod+,}} | Apre {{ui:Impostazioni}} ([Impostazioni di DetailCraft](topic:settings)) |
| {{key:Esc}} | Esce dallo schermo intero |
| {{key:F1}} | Apre questa guida |

## Mouse

| Azione | In 3D | In Pianta e Prospetto |
|---|---|---|
| Clic | Seleziona una parte, oppure posiziona nell'intersezione più vicina quando è attivo uno strumento di posizionamento (o incolla lì durante l'incollatura) | Uguale |
| {{key:Shift}}, {{key:Ctrl}} o {{key:Mod}} e clic | Aggiunge la parte alla selezione, o la toglie | Uguale |
| Premere su una parte selezionata e trascinare | Sposta la selezione lungo il livello; tenendo premuto {{key:Mod}}, su e giù | Sposta la selezione (in un prospetto: lungo di esso, e su e giù) |
| Trascinare con il pulsante sinistro | Ruota il modello | Con {{ui:Seleziona}}: una finestra di selezione (a destra: interamente dentro; a sinistra: toccando). Durante il posizionamento: panoramica |
| {{key:Shift}} e trascinare con il pulsante sinistro | Con {{ui:Seleziona}}: una finestra di selezione, aggiunta alla selezione. Durante il posizionamento: panoramica | Con {{ui:Seleziona}}: una finestra di selezione, aggiunta alla selezione |
| {{key:Ctrl}} o {{key:Mod}} e trascinare con il pulsante sinistro | Panoramica | Niente |
| Trascinare con il pulsante destro | Panoramica | Panoramica |
| Rotella | Ingrandisce verso il centro della vista | Ingrandisce |
| Trascinare con il pulsante centrale | Ingrandisce | Con {{ui:Seleziona}}: panoramica. Altrimenti ingrandisce |
| Rilasciare un file `.detailcraft` sull'app | Lo apre | Lo apre |

Un clic conta solo se il puntatore si sposta di meno di circa 5 pixel tra la pressione e il rilascio; uno spostamento più lungo è un trascinamento.

## Trackpad

| Azione | Funzione |
|---|---|
| Scorrimento a due dita verso l'alto o il basso, o pizzico | Ingrandisce |
| Premere e trascinare | Ruota (3D) o sposta la vista (Pianta e Prospetto) |
| {{key:Shift}} e premere e trascinare | Panoramica in 3D |
| Clic a due dita | Clic destro (nella vista non c'è menu) |

## Tocco

Su un tablet o su uno schermo tattile:

| Azione | Funzione |
|---|---|
| Tocco | Seleziona una parte, oppure posiziona nell'intersezione di griglia più vicina quando è attivo uno strumento di posizionamento (conta un tocco entro circa la larghezza di un dito) |
| Pressione prolungata su una parte | La aggiunge alla selezione, o la toglie (ciò che {{key:Shift}}+clic fa con il mouse) |
| Un dito su una parte selezionata, poi trascinare | Sposta la selezione, agganciandola alle intersezioni di griglia |
| Un dito altrove | Ruota il modello (3D) o sposta la vista (Pianta e Prospetto) |
| Due dita | Pizzico per ingrandire, spostamento insieme per la panoramica |

Pulsanti, elenchi e campi sono più grandi quando lo schermo è solo tattile. Le finestre di selezione richiedono il mouse; con le dita, si usano tocco e pressione prolungata.

## Tasti che il browser riserva

Alcune scorciatoie appartengono al browser e nessuna pagina può usarle, per esempio {{key:Mod+W}} (chiude la scheda), {{key:Mod+T}} (nuova scheda) e {{key:Mod+N}} (nuova finestra). Se {{key:Mod+Y}} apre la cronologia del browser invece di ripristinare, usare {{key:Mod+Shift+Z}}.

Le scorciatoie raggiungono DetailCraft solo quando la pagina ha la tastiera. Se un tasto non fa nulla, o il browser agisce al suo posto, fare prima clic su una parte vuota della finestra di DetailCraft (per esempio dopo aver digitato nella barra degli indirizzi).

## Dove si trova il comando Sposta

Non esiste un comando Sposta: selezionare una parte e trascinarla lungo il livello (tenere premuto {{key:Mod}} per trascinare su e giù), oppure modificare il suo {{ui:Inizio}} e la sua {{ui:Fine}} nel pannello {{ui:Proprietà}}.

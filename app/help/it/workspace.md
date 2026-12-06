---
title: Panoramica dello schermo
summary: Ogni barra, pannello e scheda di DetailCraft con il suo nome a schermo, e a cosa serve ciascuno.
keywords: schermo, layout, barra degli strumenti, pannelli, proprietà, barra di stato, report, interfaccia, ui, schede
from: fb2d9153
---

DetailCraft riempie la finestra del browser sotto la barra dell'app. Dall'alto in basso: la barra degli strumenti, poi tre colonne (il pannello {{ui:Modello}}, la vista, il pannello {{ui:Proprietà}}), poi le schede dei report, e infine la barra di stato.

## La barra dell'app

La sottile barra in alto appartiene al sito CadCraft, non al modello. Mostra il nome e la versione dell'app, un collegamento a {{ui:Informazioni su DetailCraft}}, {{ui:Guida}} (oppure {{key:F1}}) per questa guida, {{ui:Salva per l'uso offline}}, il pulsante della modalità schermo e il selettore {{ui:Carta}} / {{ui:Modello}}.

- {{ui:Salva per l'uso offline}} conserva DetailCraft, la sua vista 3D e questa guida nel browser, così si apre senza connessione. Una volta salvato mostra {{ui:Pronto per l'uso offline}}; poi fare clic per {{ui:Salva di nuovo (scarica la versione più recente)}} o {{ui:Rimuovi la copia offline}}. Vedere [Lavorare offline](common:offline).
- {{ui:Carta}} dà uno schermo chiaro e {{ui:Modello}} uno scuro. La vista 3D segue subito; nulla nel modello cambia.
- Il pulsante della modalità schermo e {{key:Ctrl+Shift+F}} passano tra normale, schermo intero e schermo intero con le barre nascoste. {{key:Ctrl+Shift+F}} usa il tasto Control su ogni computer, anche su Mac. Con le barre nascoste, puntare il bordo superiore dello schermo (o toccarlo) per farle riapparire. {{key:Esc}} esce dallo schermo intero.

## La barra degli strumenti

La barra degli strumenti ha cinque gruppi; {{ui:File}} e {{ui:Modifica}} vengono per primi. In un layout con righe di strumenti, una cassetta degli strumenti o set di strumenti, un gruppo {{ui:Vista}} li segue. Passare con il mouse su un pulsante per vedere cosa fa e il suo tasto.

| Gruppo | Pulsanti | Cosa fanno |
|---|---|---|
| {{ui:File}} | {{ui:Nuovo}}, {{ui:Apri}}, {{ui:Importa IFC}}, {{ui:Salva}}, {{ui:Esempio}} | Avviare un modello, aprire un file `.detailcraft` salvato (o un `.detailcraft.json` precedente) o un file IFC, salvarne uno, oppure aprire il telaio di esempio |
| {{ui:Posiziona}} | {{ui:Seleziona}}, {{ui:Trave}}, {{ui:Pilastro}}, {{ui:Controvento}}, {{ui:Piastra}}, {{ui:Plinto}}, {{ui:Scala}} | Lo strumento che userà il prossimo clic nella vista |
| {{ui:Collega}} | {{ui:Piastre di testa}}, {{ui:Piastra di base}}, e in {{ui:Altro}}: {{ui:Piastre di taglio}}, {{ui:Giunzione}}, {{ui:Fazzoletto}}, {{ui:Simili}} | Aggiungere un'unione alla trave, al pilastro o al controvento selezionato, oppure copiare l'unione selezionata in ogni nodo simile |
| {{ui:Modifica}} | {{ui:Annulla}}, {{ui:Ripristina}}, {{ui:Copia}}, {{ui:Incolla}}, {{ui:Altro}} | Tornare indietro e avanti tra le modifiche; copiare la selezione e incollarla. {{ui:Altro}} apre un menu con {{ui:Taglia}}, {{ui:Copia}}, {{ui:Incolla}}, {{ui:Incolla nella stessa posizione}}, {{ui:Duplica}}, {{ui:Elimina}}, {{ui:Seleziona tutto}} e {{ui:Deseleziona tutto}}, ciascuno con il suo tasto |
| {{ui:Uscita}} | {{ui:IFC}}, {{ui:File NC}}, {{ui:Distinta}}, {{ui:Disegno di officina}}, {{ui:Disegni}}, e in {{ui:Altro}}: {{ui:Piegatura}}, {{ui:Rapporto dei pesi per fase}}, {{ui:File KISS per software di fabbricazione}} | Scaricare un'esportazione, oppure aprire le tavole dei disegni |

I pulsanti e le voci di menu che non possono agire in quel momento sono in grigio, e passarvi sopra indica il motivo. {{ui:Piastre di testa}} richiede una trave selezionata, {{ui:Piastra di base}} un pilastro selezionato, {{ui:Simili}} un'unione selezionata, {{ui:Disegno di officina}} un modello con parti, {{ui:Copia}} un'asta o un plinto selezionato, e {{ui:Incolla}} qualcosa di copiato. Vedere [Copia, incolla e duplica](topic:copy-paste).

## Il pannello Modello (a sinistra)

- {{ui:Modello}}: il {{ui:Nome}} del modello. Dà il nome a ogni file che si salva o esporta.
- {{ui:Griglie}}: le linee di griglia e le loro distanze, e {{ui:Applica griglie}}. Vedere [Impostare griglie e livelli](topic:grids-and-levels).
- {{ui:Livelli}}: una riga per livello (nome e quota in mm), {{ui:Aggiungi livello}} e {{ui:Applica livelli}}.
- {{ui:Profilo personalizzato}}: crea una propria sezione parametrica. Chiuso finché non lo si apre.
- {{ui:Marche dei pezzi}}: ogni marca di parte nel modello con il suo profilo, lunghezza e quantità. Fare clic su una marca per selezionare la prima parte che la porta.

{{ui:Griglie}}, {{ui:Livelli}} e {{ui:Profilo personalizzato}} si ripiegano: fare clic sui loro titoli.

## La vista (al centro)

La vista mostra il modello in 3D. Sopra di essa, la barra della vista ha tre pulsanti e un elenco:

- {{ui:3D}}: ruotare liberamente attorno al modello.
- {{ui:Pianta}}: guardare dritto dall'alto un livello. Accanto ai pulsanti compare un elenco dei livelli. Tutto ciò che è più di 1.5 m sopra il livello viene tagliato via, così il livello si vede e si seleziona chiaramente.
- {{ui:Prospetto}}: guardare dritto una linea di griglia con lettera (Griglia A, Griglia B …). Compare un elenco delle griglie con lettere. Viene mostrato solo l'acciaio entro la sua profondità da quella linea (1 m per lato, a meno che non si imposti {{ui:Altezza}} nella barra della vista). Vedere [Impostare quanto è profondo un prospetto](topic:elevation-depth).
- Il pulsante adatta all'estremità destra della barra della vista ingrandisce per mostrare l'intero modello.

Piccoli punti segnano ogni intersezione di griglia a ogni livello. Mentre uno strumento di posizionamento è attivo, il punto più vicino al puntatore si illumina e la barra di stato lo indica, per esempio "A/2 al Livello 1". I colori distinguono i tipi di asta: pilastri, travi, controventi e piastre hanno ciascuno un proprio colore, bulloni e tirafondi un altro, i plinti sono trasparenti e l'armatura è disegnata come tubi. I fori appaiono come tappi scuri; gli scassi sono tagliati.

Come ruotare, spostare la vista e ingrandire: [Spostarsi nella vista 3D](topic:navigate-3d).

Quando il modello è vuoto, la vista mostra un breve elenco "Avviare un modello". Si può anche rilasciare un file di modello salvato in qualsiasi punto della vista per aprirlo.

## Il pannello Proprietà (a destra)

Ciò che mostra questo pannello dipende da ciò che si sta facendo, e il suo titolo lo indica: "Modello", "Posiziona una trave", "Trave b2", "Unione con piastra di testa", "Piastra di base", "Plinto F1", "3 selezionati" o "Incolla".

- Nulla selezionato: un riepilogo del modello (aste, unioni, plinti, parti, marche, bulloni, peso dell'acciaio e dell'armatura, griglie, livelli).
- Uno strumento di posizionamento attivo: le opzioni per il pezzo successivo (profilo, materiale, posizione, rotazione, e per i pilastri {{ui:Fino a}}), un riepilogo del profilo scelto, e un modulo {{ui:Aggiungi per griglia}} per posizionare senza fare clic nella vista.
- Un'asta selezionata: il suo nome, profilo, materiale, posizione, rotazione, le coordinate delle sue due estremità, le sue marche, la lunghezza di taglio e il peso, i suoi fori e scassi, e pulsanti per le unioni, il suo disegno di officina e {{ui:Elimina}}.
- Un'unione selezionata: ogni impostazione di piastra, bullone e saldatura, i bulloni e la saldatura che realizza, i suoi avvisi, e {{ui:Applica a simili}}.
- Un plinto selezionato: la sua posizione e dimensione, la rete inferiore, i ferri di ripresa, e le marche dei ferri che usa.
- Più elementi selezionati: quante aste di ogni tipo, unioni e plinti, il loro peso in acciaio, e {{ui:Copia}}, {{ui:Duplica}} ed {{ui:Elimina}}.
- Incollare: ciò che è negli {{ui:Appunti}}, e moduli per incollare con uno scostamento digitato o su un'intersezione di griglia scelta da elenchi.

I campi numerici hanno effetto quando si preme {{key:Enter}} o si lascia il campo. Ogni modifica è un passo che si può annullare.

## Le schede dei report (in basso)

- {{ui:Problemi}}: tutto ciò che DetailCraft non è riuscito a costruire o chiede di verificare, con un pulsante {{ui:Seleziona}} su ogni riga. La scheda mostra il conteggio tra parentesi.
- {{ui:Distinta dei materiali}}: parti, assiemi, bulloni e tirafondi, con pesi e un collegamento {{ui:Scarica CSV}}. Fare clic su una marca di parte per selezionare quella parte.
- {{ui:Distinta di piegatura}}: ogni marca di ferro in ogni plinto, con un collegamento {{ui:Scarica CSV}}.

Con una scheda a fuoco, {{key:Left}} e {{key:Right}} passano tra le schede.

## La barra di stato

La barra in basso ha tre parti: l'intersezione di griglia sotto il puntatore durante il posizionamento, l'ultimo messaggio (ciò che è appena accaduto, o perché qualcosa è stato rifiutato), e i totali correnti di parti, bulloni, peso dell'acciaio e peso dell'armatura. Quando un'azione sembra non fare nulla, leggere prima il messaggio qui.

Il titolo della scheda del browser inizia con un punto (•) finché il modello ha modifiche non salvate.

## Su uno schermo stretto

Sotto circa 760 pixel di larghezza, le colonne si impilano: barra degli strumenti, vista, barra di stato, {{ui:Proprietà}}, schede dei report, e infine il pannello {{ui:Modello}}. Scorrere la pagina per raggiungerle. DetailCraft è disposto per uno schermo di desktop o laptop; un telefono va bene per guardare, non per progettare.

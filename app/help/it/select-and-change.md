---
title: Selezionare con una finestra, spostare, ruotare, specchiare, modificare molti
summary: Trascinare una finestra per selezionare, trascinare le parti selezionate per spostarle, spostare, ruotare o specchiare la selezione (o una sua copia), oppure cambiare profilo, materiale, posizione o rotazione di molte aste insieme.
keywords: lazo, recinto, selezione a mano libera, trascina, trascina e rilascia, sposta trascinando, aggancio, snap, finestra, intersezione, selezione a riquadro, trascina per selezionare, seleziona molti, sposta, ruota, specchia, capovolgi, copia, modifica molti, più aste, profilo, materiale, posizione, rotazione, varia, linea di griglia
from: 3898a008
---

Ognuna di queste operazioni è un solo passo di annullamento: un {{key:Mod+Z}} la annulla per intero.

## Selezionare con una finestra

- In {{ui:Pianta}} e {{ui:Prospetto}}, trascinare con il pulsante sinistro partendo da uno spazio vuoto. In 3D, tenere premuto {{key:Shift}} e trascinare (un semplice trascinamento ruota il modello).
- Trascinare **verso destra** per una finestra: prende ciò che è interamente dentro, disegnata con un bordo continuo.
- Trascinare **verso sinistra** per una finestra di intersezione: prende tutto ciò che tocca, disegnata tratteggiata.
- Tenere premuto {{key:Shift}} all'inizio del trascinamento per aggiungere alla selezione invece di sostituirla.
- Una pianta o un prospetto offre solo ciò che mostra: le parti tagliate sopra la pianta, o più lontane dalla linea di griglia del prospetto della sua profondità (1 m salvo impostazione), non vengono selezionate.
- {{key:Esc}} durante il trascinamento annulla la finestra.

### Lazo

Scegliere **Lazo** sotto {{ui:Trascinamento per selezionare}} nelle [impostazioni di DetailCraft](topic:settings) e lo stesso trascinamento disegna una linea a mano libera invece di un rettangolo.

- Il primo movimento laterale decide come seleziona: verso destra, ciò che è interamente dentro (linea continua); verso sinistra, ciò che tocca (tratteggiata).
- Premere {{key:Space}} durante il trascinamento per passare tra interno, toccando e recinto: una linea aperta che prende tutto ciò che attraversa (puntinata, arancione).
- {{key:Shift}} per aggiungere ed {{key:Esc}} per annullare funzionano come per la finestra.

:::touch
Su uno schermo tattile, un dito sposta la pianta e il prospetto come prima; selezionare le parti toccandole.
:::

In {{ui:Pianta}} e {{ui:Prospetto}}, spostare la vista con il pulsante destro o centrale mentre lo strumento {{ui:Seleziona}} è attivo.

## Trascinare le parti per spostarle

1. Selezionare prima le parti (clic, {{key:Shift}}+clic o una finestra).
2. Premere su una delle parti selezionate e trascinare. Si sposta l'intera selezione; un contorno tratteggiato mostra dove va.
3. Rilasciare per posizionarla. {{key:Esc}} prima di rilasciare rimette tutto a posto.

- In {{ui:3D}} e {{ui:Pianta}} le parti si spostano lungo il livello. Tenere premuto {{key:Mod}} all'inizio del trascinamento in 3D per spostarle invece su e giù.
- In {{ui:Prospetto}} si spostano nel prospetto: lungo la linea di griglia e su e giù.
- La parte trattenuta si aggancia a un'intersezione di griglia quando la sua estremità arriva a pochi pixel da essa (l'intersezione si illumina e la barra di stato la indica). Altrove lo spostamento procede a passi di 10 mm.
- Premere su una parte non selezionata ruota o sposta comunque la vista, così un trascinamento non sposta mai qualcosa per errore.
- Il trascinamento è un solo passo di annullamento, come {{ui:Sposta}}. Le unioni seguono le loro aste.

## Modificare una proprietà su molte aste

Selezionare due o più aste. Sotto **Modifica su tutte** nel pannello {{ui:Proprietà}}:

- {{ui:Profilo}}, {{ui:Posizione}}: per le travi, i pilastri e i controventi tra esse.
- {{ui:Spessore della piastra (mm)}} e {{ui:Larghezza della piastra (mm)}}: per le piastre.
- {{ui:Materiale}} e {{ui:Rotazione (°)}}: per tutte.

Un campo mostra **Varia** quando le aste non concordano. Scegliere o digitare un valore e ogni asta a cui si applica lo riceve; la barra di stato indica quante sono cambiate e quante hanno mantenuto la propria.

I campi numerici del pannello {{ui:Proprietà}} accettano anche un calcolo: 2*450, 4500/3, (1200-2*25)/2, 6-1/2. Un calcolo che non può essere letto viene rifiutato, e la barra di stato indica dove è l'errore.

## Spostare, ruotare o specchiare

Selezionare aste e plinti (anche uno solo va bene), poi usare **Sposta, ruota, specchia** nel pannello {{ui:Proprietà}}. Le unioni non si spostano da sole: seguono le loro aste. Se si sposta una trave ma non il suo pilastro, la barra di stato indica quante unioni ora collegano un'asta spostata a una rimasta ferma, e [Problemi](topic:troubleshooting) indica se non combaciano più.

- **Sposta:** digitare x, y e z in millimetri e scegliere {{ui:Sposta}}. Oppure scegliere {{ui:Indica due punti}} (o premere {{key:M}}): fare clic sull'intersezione di griglia da cui partire, poi su quella di arrivo. Un contorno tratteggiato segue il puntatore.
- **Ruota in pianta:** digitare l'angolo (in senso antiorario, visto dall'alto) e scegliere attorno a cosa ruotare: il centro della selezione, oppure un'intersezione di griglia. I pilastri ruotano con il telaio.
- **Specchia:** scegliere una linea di griglia. L'immagine speculare è lo stesso profilo girato nell'altro verso: un profilo a I mantiene le sue ali, un profilo a U si rivolge nell'altro verso (alto e basso si scambiano), e fori e scassi seguono la parte.
- Spuntare **Mantieni l'originale (crea una copia)** per lasciare la selezione dov'è e spostare, ruotare o specchiare una copia. Le sue unioni vengono con essa quando {{ui:Copia piastre di testa e piastre di base insieme alle loro aste}} è attivo nelle impostazioni di DetailCraft.

Ruotare avviene attorno a una linea verticale e lo specchio è su un piano verticale, quindi i livelli restano in piano e i plinti restano verticali.

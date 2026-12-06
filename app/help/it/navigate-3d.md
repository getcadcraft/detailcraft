---
title: Spostarsi nella vista 3D
summary: Ruotare, spostare la vista e ingrandire con mouse, trackpad o schermo tattile, e quando usare invece Pianta e Prospetto.
keywords: orbita, ruota, panoramica, zoom, navigazione, vista, telecamera, trackpad, tocco, pianta, prospetto, adatta, mouse
from: f3734c22
---

La vista ha tre modalità, scelte nella barra della vista sopra di essa: {{ui:3D}}, {{ui:Pianta}} e {{ui:Prospetto}}. I pulsanti del mouse fanno cose diverse in 3D rispetto a Pianta e Prospetto, quindi leggere entrambe le tabelle.

## In 3D

:::mouse
| Per | Come |
|---|---|
| Ruotare il modello | Trascinare con il pulsante sinistro |
| Spostare la vista | Trascinare con il pulsante destro, oppure tenere premuto {{key:Shift}} e trascinare con il pulsante sinistro |
| Ingrandire | Girare la rotella, oppure trascinare su e giù con il pulsante centrale (rotella premuta) |
| Selezionare una parte | Fare clic su di essa (un clic che si sposta di meno di pochi pixel) |
| Vedere tutto il modello | Il pulsante adatta all'estremità destra della barra della vista |
:::

:::touch
| Per | Come |
|---|---|
| Ruotare il modello | Trascinare con un dito |
| Spostare la vista | Trascinare con due dita |
| Ingrandire | Pizzico con due dita |
| Selezionare una parte | Toccarla |
| Vedere tutto il modello | Il pulsante adatta all'estremità destra della barra della vista |
:::

Il cubo di navigazione in alto a destra (sotto la barra della vista) ruota con il modello: fare clic su una faccia, uno spigolo o un vertice per guardare da lì, trascinarlo per ruotare, oppure fare clic sul suo pulsante casa per tornare all'inizio. Vedere [Il cubo di navigazione](topic:view-cube).

Il modello ruota attorno al centro della vista, e la rotella ingrandisce verso il centro della vista, non verso il puntatore. Per guardare da vicino un angolo, spostarlo prima al centro, poi ingrandire.

## In Pianta e Prospetto

Queste viste guardano il modello dritto e non possono essere ruotate.

:::mouse
| Per | Come |
|---|---|
| Spostare la vista | Trascinare con il pulsante sinistro o destro |
| Ingrandire | Girare la rotella, oppure trascinare su e giù con il pulsante centrale |
| Selezionare una parte | Fare clic |
:::

:::touch
| Per | Come |
|---|---|
| Spostare la vista | Trascinare con un dito |
| Ingrandire | Pizzico con due dita (trascinare con due dita sposta anche la vista) |
| Selezionare una parte | Toccarla |
:::

## Su trackpad Mac

:::mac
- **Zoom:** scorrere verso l'alto o il basso con due dita, oppure pizzicare. Entrambi arrivano alla vista come ingrandimento.
- **Ruotare (3D):** premere il trackpad e trascinare con un dito. Se si usa il tocco per fare clic, anche il doppio tocco e trascinamento funzionano quando il trascinamento è attivo in **Impostazioni di Sistema, Accessibilità, Controllo puntatore, Opzioni trackpad**.
- **Spostare la vista (3D):** tenere premuto {{key:Shift}} e trascinare. Tenere premuto {{key:Ctrl}} o {{key:Mod}} mentre si trascina sposta anche la vista. Un clic a due dita è un clic destro, ma trascinare con esso è scomodo su un trackpad.
- **Spostare la vista (Pianta e Prospetto):** basta trascinare.
- Un Magic Mouse non ha il pulsante centrale: usare il trascinamento con {{key:Shift}} per spostare la vista e uno scorrimento sulla sua superficie per ingrandire.
:::

Altro su clic destro e spostamento della vista senza mouse: [Tasti, mouse e trackpad](common:keys).

## Pianta e Prospetto rendono facile il posizionamento

In 3D, le intersezioni a livelli diversi possono sovrapporsi sullo schermo, e un clic va al punto più vicino. In Pianta e Prospetto si possono selezionare solo i punti del livello o della linea di griglia che si sta guardando.

1. Scegliere {{ui:Pianta}}, poi selezionare un livello nell'elenco accanto ai pulsanti. La vista guarda dall'alto quel livello; tutto ciò che è più di 1.5 m sopra viene tagliato via.
2. Oppure scegliere {{ui:Prospetto}}, poi selezionare una linea di griglia con lettera ("Griglia A", "Griglia B" …). La vista guarda dritto quella linea; viene mostrato solo l'acciaio entro la sua profondità (1 m per lato, a meno che si [imposti un'altra profondità](topic:elevation-depth)). Nella barra della vista compare un campo {{ui:Altezza}}.

I prospetti sono solo su linee di griglia con lettere. Per lavorare su una linea di griglie numerate (un telaio da A a B), usare {{ui:3D}}, oppure posizionare digitando nel modulo {{ui:Aggiungi per griglia}}. Vedere [Posizionare pilastri, travi e controventi](topic:place-members#place-by-grid-without-clicking).

## Selezione

- Fare clic su una parte per selezionarla. Cambia il colore di evidenziazione e il pannello {{ui:Proprietà}} la mostra.
- Fare clic su uno spazio vuoto, o premere {{key:Esc}}, per cancellare la selezione.
- L'acciaio prevale sul calcestruzzo: un clic su un pilastro dentro un plinto trasparente seleziona il pilastro. Fare clic sul plinto lontano dal pilastro, o su una delle sue barre, per selezionare il plinto.
- Fare clic su un bullone o su una piastra di testa seleziona la sua unione.
- In Pianta e Prospetto, le parti tagliate via non possono essere selezionate con un clic.
- Tenere premuto {{key:Shift}} (o {{key:Ctrl}}, o {{key:Mod}}) e fare clic per aggiungere una parte alla selezione o toglierla; {{key:Mod+A}} seleziona tutto. Non c'è ancora la selezione a finestra (trascinando un riquadro). Cosa si può fare con più parti: [Copia, incolla e duplica](topic:copy-paste).

Si può anche selezionare dagli elenchi: fare clic su una marca in {{ui:Marche dei pezzi}} a sinistra, su una marca di parte nella scheda {{ui:Distinta dei materiali}}, oppure su {{ui:Seleziona}} accanto a una riga in {{ui:Problemi}}.

## Se la vista sembra sbagliata

- Modello perso? Scegliere il pulsante adatta.
- La vista è vuota o grigia con un messaggio su WebGL: vedere [Risoluzione dei problemi](topic:troubleshooting#the-3d-view-is-missing).
- Tutto funziona ancora senza la vista 3D tranne il clic su di essa: i pannelli, i report e le esportazioni funzionano, e {{ui:Aggiungi per griglia}} posiziona le aste digitando.

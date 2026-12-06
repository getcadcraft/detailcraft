---
title: Passare da altro software di dettaglio
summary: Come le abitudini di un pacchetto di dettaglio completo corrispondono a DetailCraft, e le differenze che colgono di sorpresa i progettisti di dettagli esperti.
keywords: passare, migrare, familiare, flusso di lavoro, confronto, differenze, numerazione, componenti, catalogo, disegni, abitudini
from: febdada4
---

Se si progetta i dettagli in Tekla Structures, gran parte di DetailCraft risulterà familiare: griglie, livelli, profili da un catalogo, parti e assiemi, unioni, numerazione, file NC, IFC. La scala è molto diversa: Tekla Structures è un sistema di produzione completo, mentre DetailCraft è un'app browser piccola e in fase iniziale che svolge alcuni compiti dall'inizio alla fine. Questa pagina indica dove le abitudini si trasferiscono e dove no.

:::tip
Se si ha familiarità con la barra multifunzione di Tekla Structures, scegliere lo stile di menu {{ui:Barra multifunzione acciaio}} in {{ui:Impostazioni}} › {{ui:DetailCraft}} › {{ui:Menu, tasti e mouse}}: le schede Modellazione, Dettaglio, Modifica, Disegni, Fabbricazione e Vista, e il pulsante centrale sposta la vista. Se si proviene da AutoCAD e si preferisce digitare i comandi, {{ui:Disegno classico}} aggiunge una riga di comando (BEAM, COLUMN, ENDPLATE, ZOOM …). Vedere [Menu, tasti e mouse](topic:menus-keys-and-mouse).
:::

## Mappa rapida

| Abitudine acquisita | In DetailCraft |
|---|---|
| Creare griglie con coordinate in una finestra di dialogo | {{ui:Griglie}} nel pannello di sinistra: etichette e distanze tra le linee, non coordinate assolute. Le linee numerate corrono in una direzione, quelle con lettere nell'altra |
| Livelli come coordinate Z della griglia | Un elenco {{ui:Livelli}} separato, con nome e quota per riga, applicato con {{ui:Applica livelli}} |
| Indicare punti ovunque con gli snap | I clic si agganciano solo alle intersezioni della griglia. I punti fuori griglia si digitano nel campo {{ui:Estremità (x, y, z mm)}} di un'asta |
| I comandi pilastro, trave e piastra | {{ui:Pilastro}} ({{key:C}}), {{ui:Trave}} ({{key:B}}), {{ui:Controvento}} ({{key:R}}), {{ui:Piastra}} ({{key:P}}), {{ui:Plinto}} ({{key:F}}) |
| Finestra delle proprietà della parte (doppio clic su una parte) | Un clic: il pannello {{ui:Proprietà}} a destra è sempre attivo; non ci sono finestre né pulsanti Modifica o Applica |
| Posizione sul piano, rotazione e impostazioni di profondità | {{ui:Posizione}} (sommità dell'acciaio, centrata o in basso sulla linea) e {{ui:Rotazione (°)}}. Non ci sono offset orizzontali separati |
| Il catalogo dei profili | Un elenco fisso di 2,311 misure pubblicate (AISC W, S, C, L, HSS, Pipe; europei IPE, HEA, HEB, UPN; UK UB, UC, PFC, EA, UEA, SHS, RHS, CHS e sezioni cave formate a freddo), più piastre parametriche e le proprie sezioni {{ui:Profilo personalizzato}} |
| Catalogo dei materiali | Sette qualità in un elenco: A992, A36, A572 Gr 50, A500 Gr C, S235, S275, S355 |
| Applicare un componente di unione e la sua finestra | Selezionare la trave, scegliere {{ui:Piastre di testa}}. Le impostazioni compaiono nel pannello {{ui:Proprietà}}. Esistono solo due unioni (piastra di testa alla flangia del pilastro, piastra di base) |
| Unione automatica, o copia di un nodo in nodi simili | Selezionare un'unione, scegliere {{ui:Applica a simili (n)}} |
| Numerazione con serie e numeri iniziali | Nessun comando: le marche si aggiornano da sole dopo ogni modifica, con prefissi fissi c, b, br, p e C, B, BR, P |
| Finestre di bulloni e fori | I fori si digitano per faccia e posizione. I bulloni provengono solo dalle unioni |
| Strumenti di taglio, adattamento e taglio poligonale | Scassi (in alto o in basso, a entrambe le estremità) solo su profili a I. I tagli delle unioni sono automatici |
| Report e modelli | Tre report fissi in schede in basso, e download CSV |
| Creazione dei disegni ed elenco dei disegni | Un disegno di officina per ogni marca di parte, tutti creati insieme, visualizzati in anteprima e scaricati come un unico PDF o tavola per tavola. Niente viene conservato o modificato |
| Esportazione dei file NC | {{ui:File NC}}: un file DSTV per ogni marca di parte, solo profili a I e piastre, compresso in un archivio |
| Esportazione IFC | {{ui:IFC}}: IFC4 dell'intero modello, con armatura |
| Armatura in ogni elemento in calcestruzzo | Armatura solo nei plinti isolati rettangolari, con misure di barre americane, con una rete inferiore e ferri di ripresa |
| Modello salvato in una cartella di progetto, più utenti | Un file `.detailcraft` da scaricare. Utente singolo, sul proprio computer |
| Cronologia annullamenti | {{key:Mod+Z}} e {{key:Mod+Y}}, fino a 200 passaggi, conservati finché non si apre o non si avvia un altro modello |

## Differenze che causano problemi

### Le marche cambiano da sole

Non esiste un passaggio di numerazione. Le marche vengono ricalcolate dopo ogni modifica, quindi sono sempre aggiornate, ma possono anche essere rinumerate: se si aggiunge un pilastro, il c3 di ieri potrebbe diventare c4. Non esiste una "cronologia della numerazione" che conservi le marche vecchie. Completare il modello, poi esportare la distinta dei materiali, i file NC e i disegni di officina insieme da un unico file salvato.

### Il pulsante centrale del mouse ingrandisce; non sposta la vista

Nella vista 3D: il trascinamento con il pulsante sinistro ruota, quello con il destro sposta la vista, la rotella ingrandisce, e trascinare con il pulsante centrale ingrandisce anche. Tenendo premuto {{key:Shift}} mentre si trascina con il pulsante sinistro si sposta la vista. La rotella ingrandisce verso il centro della vista, non verso il puntatore. Non esiste la scelta del centro di rotazione: il modello ruota attorno al centro della vista. Vedere [Spostarsi nella vista 3D](topic:navigate-3d).

### I pilastri sono orientati in una direzione per impostazione predefinita

Con rotazione 0 le ali di un pilastro sono rivolte lungo la direzione delle linee numerate. Le travi che corrono tra linee con lettere si collegano all'anima, e lì le piastre di testa vengono rifiutate ("Le travi che si collegano all'anima di un pilastro non sono ancora realizzate"). Ruotare questi pilastri di 90° prima di aggiungere le unioni.

### Prospetti solo su linee con lettere

{{ui:Prospetto}} guarda solo lungo le linee di griglia con lettere. Non ci sono viste lungo le linee numerate, né viste salvate né piani di lavoro. Usare {{ui:3D}} o {{ui:Aggiungi per griglia}} per i telai sulle linee numerate.

### Selezione, copia e spostamento

Selezionare più parti con {{key:Shift}}+clic o {{key:Mod+A}}, poi copiarle, tagliarle, incollarle (su un'intersezione di griglia, con uno scostamento digitato o nella stessa posizione) e duplicarle, unioni comprese ([Copia, incolla e duplica](topic:copy-paste)). Non esiste la selezione a finestra, né il filtro di selezione, né spostamento, specchio o serie, e le proprietà si modificano un'asta alla volta nel pannello {{ui:Proprietà}}.

### Le griglie non trascinano le aste

Le aste mantengono le proprie coordinate quando si cambia la distanza della griglia; nulla si sposta con le linee di griglia. Modificare la griglia prima di posizionare l'acciaio, oppure modificare dopo le coordinate delle estremità di ogni asta.

### Le unioni non sono progettate

Le due unioni posizionano piastre, fori, bulloni e saldature a partire dai valori indicati. Non c'è alcuna verifica di progetto, solo avvisi su distanza dal bordo e interasse (da EN 1993-1-8 Tabella 3.3).

### I fori non vengono tagliati nella vista 3D

I fori appaiono come tappi scuri. Sono fori veri nei file NC, nei disegni di officina e nel file IFC. Gli scassi sono tagliati nella vista.

### I pesi sono lordi

Il peso dell'acciaio non detrae fori o scassi, e il peso dei bulloni non è incluso.

### Solo millimetri

Tutto si digita e si mostra in millimetri, anche per i profili AISC. I nomi dei profili mantengono la forma pubblicata (W12x50, HSS6x6x1/4).

### Nessun disegno da gestire

Non c'è un elenco dei disegni, né un editor dei disegni, né disegni di disposizione generale o di assieme. Un disegno di officina viene creato quando lo si richiede e scaricato; per modificarlo, cambiare il modello e crearlo di nuovo.

### Funziona in un browser

Il salvataggio scarica un file. Non si possono usare le scorciatoie da tastiera che il browser riserva a sé. I modelli non lasciano mai il computer: vedere [Dove vanno i file](common:your-files).

## Cosa continuare a fare nel software attuale

Oggi DetailCraft è adatto a piccoli telai, alla verifica di un'idea, alla didattica, o alla produzione di file NC e disegni di officina per semplici lavori di travi e pilastri. Mantenere nel software attuale le unioni complesse, i disegni di disposizione generale, i disegni di montaggio, i progetti multiutente e tutto ciò che è elencato in [Cosa non è ancora implementato](topic:not-built-yet).

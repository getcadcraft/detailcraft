---
title: Aprire, salvare ed esportare i file
summary: Il file del modello DetailCraft, ogni esportazione che produce, dove vanno i file, e cosa cambia tra browser e connessione.
keywords: apri, salva, esporta, scarica, file, json, ifc, nc1, dstv, csv, pdf, zip, formati, importa
from: f3d41ad6
---

DetailCraft ha un file proprio, il modello, e cinque esportazioni. Ogni salvataggio e ogni esportazione è un download. Non si carica nulla e nulla è conservato su un server.

## Il file del modello

{{ui:Chiudi}} nel gruppo {{ui:File}} chiude il modello aperto, chiedendo prima se ci sono modifiche non salvate; un nuovo modello (griglie 1–3 × A–B, due livelli) lo sostituisce.

Un modello DetailCraft si salva come `<name>.detailcraft` (le versioni precedenti salvavano `<name>.detailcraft.json`; quei file si aprono allo stesso modo e contengono lo stesso), dove `<name>` è il nome del modello nel pannello {{ui:Modello}}. Contiene le griglie, i livelli, le aste (con i loro fori e scassi), le unioni e le loro impostazioni, i plinti e i profili personalizzati.

Parti, marche, bulloni, saldature e ferri non sono memorizzati: DetailCraft li ricalcola dal modello ogni volta che si apre. Per questo il file del modello è piccolo.

### Salvare

1. Digitare un nome nel campo {{ui:Nome}} in alto nel pannello {{ui:Modello}}.
2. Scegliere {{ui:Salva}} nel gruppo {{ui:File}}, oppure premere {{key:Mod+S}}.
3. Il browser scarica `<name>.detailcraft`. La barra di stato indica "Salvato … (scaricato)", e il punto all'inizio del titolo della scheda del browser scompare.

Ogni salvataggio è un nuovo download. Il browser non sovrascrive il file aperto; a seconda delle sue impostazioni aggiunge un numero al nome, come `Frame (1).detailcraft`, oppure chiede dove salvare. Per conservare versioni proprie, rinominare i download.

:::chromium
Chrome ed Edge salvano nella cartella Download, a meno che **Chiedi dove salvare ogni file prima di scaricarlo** sia attivo nelle impostazioni di download del browser. Attivarlo per scegliere una cartella e un nome di file ogni volta.
:::

:::firefox
Firefox salva nella cartella Download, oppure chiede ogni volta se è attiva **Chiedi sempre dove salvare i file** nelle sue impostazioni.
:::

:::safari
Safari salva nella cartella Download. Per cambiare la cartella, aprire **Safari, Impostazioni, Generali, Posizione dei file scaricati**.
:::

### Aprire

1. Scegliere {{ui:Apri}} nel gruppo {{ui:File}}, oppure premere {{key:Mod+O}}.
2. Selezionare un file `.detailcraft` (o un `.detailcraft.json` precedente).

Oppure trascinare il file da {{pick:mac=Finder|windows=Esplora file|linux=il gestore di file}} e rilasciarlo sulla vista. La vista mostra "Rilascia un modello DetailCraft per aprirlo" mentre si trascina.

Se il modello aperto ha modifiche non salvate, DetailCraft chiede prima: {{ui:Annulla}}, {{ui:Scarta le modifiche}} o {{ui:Salva prima}}.

DetailCraft controlla ogni campo di un file prima di usarlo. Ciò che non può usare viene escluso e la barra di stato indica cosa, per esempio "2 aste non valide sono state escluse." Un modello salvato da un DetailCraft più recente viene rifiutato con un messaggio, invece di essere aperto a metà.

### Cosa apre

I propri file di modello (`.detailcraft`, o un `.json` precedente, fino a 50 MB) e i file IFC (`.ifc`, IFC2X3 o IFC4, fino a 200 MB). Un file IFC, aperto o importato con {{ui:Importa IFC}}, diventa un nuovo modello delle sue travi, pilastri, aste, piastre, griglie e livelli, con i fori e gli scassi tagliati e i bulloni come bulloni sfusi; un rapporto elenca ciò che è stato escluso. Vedere [Esportazione IFC](topic:ifc-export#import). Non apre ancora file DWG, DXF né il modello di altri programmi di dettaglio; tentando compare "DetailCraft apre i propri modelli (.detailcraft, o un .detailcraft.json precedente) e i file IFC (.ifc)."

## Lavoro perso, file recenti, l'app desktop

- Finché il modello ha modifiche non salvate, DetailCraft conserva una copia in questo browser. Se la scheda o il browser si chiudono prima del salvataggio, alla successiva apertura di DetailCraft chiede **Recuperare il lavoro?**: recuperare la copia, oppure scartarla. Vedere [Recupera il lavoro](common:recover).
- I modelli aperti di recente sono elencati nella schermata iniziale quando il browser consente a DetailCraft di riaprirli; fare clic su uno per riaprirlo.
- Nell'app desktop, {{ui:Salva}} riscrive il modello nel file aperto (nel browser scarica una copia), e il doppio clic su un modello DetailCraft o su un file IFC lo apre in DetailCraft.

## Esportazioni

Tutte le esportazioni usano il nome del modello. Sceglierle nel gruppo {{ui:Uscita}}.

| Pulsante | File | Contenuto |
|---|---|---|
| {{ui:IFC}} | `<name>.ifc` | IFC4: piani, griglie, ogni parte in acciaio come estrusione di profilo con i suoi fori e scassi, assiemi, bulloni e tirafondi, plinti e ogni ferro. Vedere [Esportazione IFC](topic:ifc-export). |
| {{ui:File NC}} | `<name> NC.zip` | Un file DSTV `.nc1` per ogni marca di parte. Vedere [Inviare i file NC all'officina](topic:nc-export). |
| {{ui:Distinta}} | `<name> BOM.csv` | Tre tabelle in un unico file: parti, assiemi, e bulloni e tirafondi. Vedere [Marche e distinta dei materiali](topic:marks-and-bom). |
| {{ui:Piegatura}} | `<name> bending schedule.csv` | Ogni marca di ferro nei plinti. Vedere [Plinti e armatura](topic:footings-and-rebar). |
| {{ui:Disegno di officina}} | `<name> <mark>.pdf` | `<name> Shop drawings.pdf` contiene una tavola per marca di parte; {{ui:Scarica PDF}} dà quella mostrata (A3 salvo che non si scelga un altro formato). Vedere [Creare i disegni di officina](topic:shop-drawings). |
| {{ui:Disegni}} | `<name> drawings.pdf`, `<name> <sheet>.pdf`; `<name> <sheet>.dwg` o `.dxf`, più file in `<name> drawings DWG.zip` (o `DXF.zip`) | Piante, prospetti e disegni di assieme nel formato scelto; DWG e DXF a grandezza naturale, 1 unità = 1 mm sulla carta. Vedere [Disegni di disposizione generale e di assieme](topic:drawings). |

### Note sui file CSV

- Iniziano con un byte order mark, così i programmi di fogli di calcolo leggono correttamente i caratteri accentati.
- Una cella che inizia con =, +, - o @ (e non è un numero semplice) riceve un apostrofo iniziale, così un foglio di calcolo non la esegue mai come formula.
- Le lunghezze sono in millimetri e i pesi in chilogrammi.

### Note sul PDF

Il testo nel PDF usa il carattere standard Helvetica. I caratteri che non ha (fuori dall'insieme dell'Europa occidentale) vengono stampati come "?", e la barra di stato indica quanti sono.

## Unità

DetailCraft lavora in millimetri ovunque: griglie, livelli, coordinate, profili, fori e ogni esportazione. I nomi dei profili mantengono la forma pubblicata (W12x50 è una designazione americana anche se le dimensioni sono indicate in mm). Non c'è ancora un input in unità imperiali.

## Online e offline

Apertura, salvataggio ed esportazione avvengono tutti nel browser, quindi funzionano allo stesso modo con o senza connessione una volta caricato DetailCraft.

Per usare DetailCraft senza connessione in seguito, scegliere {{ui:Salva per l'uso offline}} nella barra dell'app mentre si è online. Il pulsante conta ("Salvataggio 3 di 20") e poi mostra {{ui:Pronto per l'uso offline}}. La copia salvata comprende la libreria grafica 3D (circa 2.6 MB) e questa guida, quindi una volta salvata funzionano offline la vista 3D, ogni esportazione e la guida. Dettagli, e cosa richiede ancora una connessione: [Lavorare offline](common:offline).

:::offline
Si è offline. Se la barra dell'app mostra {{ui:Pronto per l'uso offline}}, apertura, salvataggio ed esportazione funzionano come di consueto. Se non lo mostra, tenere aperta questa scheda, non ricaricarla finché non si torna online, e salvare il modello subito.
:::

Il salvataggio nel cloud non è ancora disponibile e non ci sono ancora versioni desktop. Eseguire il backup dei file `.detailcraft` come si fa con ogni altro file di lavoro. Altro in [Dove vanno i file](common:your-files).

## Lavoro non salvato

DetailCraft conserva il modello solo nella scheda aperta. Se si chiude o si ricarica la scheda con modifiche non salvate, il browser chiede se lasciare la pagina; il testo è quello del browser. Salvare spesso con {{key:Mod+S}}.

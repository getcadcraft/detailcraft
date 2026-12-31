---
title: Risoluzione dei problemi
summary: Il significato dei messaggi di DetailCraft e cosa fare, dalla vista 3D mancante alle unioni che non si costruiscono.
keywords: problema, errore, non funziona, guida, correggere, messaggio, rifiutato, webgl, vuoto, avviso, impossibile, questione
from: a5dc1615
---

La maggior parte dei rifiuti è spiegata nella barra di stato in basso, o nella scheda {{ui:Problemi}}. Leggere prima quelle. I messaggi qui sotto sono citati come li mostra DetailCraft.

## La vista 3D manca

**"Questo browser non è riuscito ad avviare la grafica 3D (WebGL). Il modello, i report e le esportazioni funzionano ancora."**

Il browser non è riuscito ad avviare WebGL, la grafica 3D con cui disegna DetailCraft.

1. Aggiornare il browser alla versione più recente.
2. Attivare l'accelerazione hardware e riavviare il browser (vedere sotto).
3. Aggiornare il driver della grafica, oppure provare un altro browser. I desktop remoti e le macchine virtuali spesso non hanno WebGL.
4. Nel frattempo si può comunque lavorare: posizionare le aste con il modulo {{ui:Aggiungi per griglia}}, leggere i report ed esportare. Solo il clic sulla vista richiede WebGL.

:::chromium
Per attivare l'accelerazione hardware, aprire **Impostazioni, Sistema** e attivare **Usa l'accelerazione grafica quando disponibile**, poi riavviare.
:::

:::firefox
Per attivare l'accelerazione hardware, aprire **Impostazioni, Generali, Prestazioni**, deselezionare **Usa le impostazioni consigliate per le prestazioni**, e selezionare **Usa l'accelerazione hardware quando disponibile**. Riavviare Firefox.
:::

:::safari
Safari ha WebGL attivo per impostazione predefinita. Aggiornare macOS se la vista non si avvia ancora, e verificare che nessuna estensione lo blocchi.
:::

Altro in [Browser e computer](common:browsers).

## Cliccare nella vista non fa nulla

- **Nessuna intersezione vicino al clic.** Gli strumenti di posizionamento si agganciano solo alle intersezioni di griglia. Un clic lontano da ogni punto non fa nulla. Avvicinarsi finché il punto si illumina.
- **Lo strumento è Seleziona e si è fatto clic su uno spazio vuoto.** Questo cancella la selezione.
- **È stato fatto un trascinamento.** Una pressione e un rilascio distanti più di pochi pixel sono un trascinamento: ruota o sposta la vista.
- **La parte è tagliata via.** In Pianta e Prospetto, l'acciaio fuori dal taglio è nascosto e non può essere selezionato con un clic. Passare a 3D.
- **L'intersezione è al livello sbagliato.** In 3D, le intersezioni di più livelli possono sovrapporsi sullo schermo; il clic prende quella più vicina. Usare Pianta o Prospetto.

## Messaggi di posizionamento

| Messaggio | Cosa fare |
|---|---|
| Non esiste un livello sopra Livello 2 che il pilastro possa raggiungere. Aggiungere prima un livello. | Aggiungere un livello in {{ui:Livelli}}, oppure fare clic su un livello più basso |
| Scegliere un'intersezione diversa per l'altra estremità. | Si è fatto clic due volte sullo stesso punto |
| Le due estremità sono lo stesso punto. | In {{ui:Aggiungi per griglia}}, le scelte "Da" e "A" coincidono |
| Aggiungere linee di griglia a sinistra per posizionare le aste. | Il modello non ha linee di griglia in una direzione |
| Profilo sconosciuto "…" | Il profilo non è nel catalogo né tra i profili personalizzati del modello. Sceglierne uno dall'elenco |
| Digitare un numero. | Un campo numerico è vuoto o contiene testo |

## Le unioni non si costruiscono

### "Questa trave non termina su una linea di pilastro."

Le piastre di testa richiedono che l'estremità della trave sia esattamente sulla linea di un pilastro verticale, tra la sua base e la sua sommità (entro 1 mm). Controllare {{ui:Estremità (x, y, z mm)}} della trave e la posizione del pilastro.

### "Questa trave incontra l'anima di un pilastro o con un angolo"

Oppure in {{ui:Problemi}}: "Le travi che si collegano all'anima di un pilastro non sono ancora realizzate: ruotare il pilastro di 90° o usare un'altra unione."

La trave si collega all'anima del pilastro. Selezionare il pilastro e impostare {{ui:Rotazione (°)}} a 90, poi riprovare. I nodi obliqui non sono ancora realizzati.

### "Le piastre di testa sono realizzate solo per travi orizzontali (questa trave è inclinata)."

Entrambe le estremità della trave devono essere alla stessa altezza.

### "Le piastre di testa richiedono la trave dritta (rotazione 0)."

Riportare la {{ui:Rotazione (°)}} della trave a 0.

### "Le piastre di testa richiedono una trave a I." / "Le piastre di testa richiedono un pilastro a I."

Solo i profili a I (W, IPE, HEA, HEB o una I personalizzata) accettano piastre di testa.

### "L'estremità della trave non è più sulla linea del pilastro."

Si è spostata la trave o il pilastro dopo aver aggiunto l'unione. Riportarli indietro, oppure eliminare l'unione.

### "Le unioni tagliano quest'asta fino a nulla."

Le unioni alle due estremità tagliano l'asta più indietro della sua lunghezza, per esempio una trave molto corta tra due pilastri profondi. Controllare le estremità dell'asta e lo spessore della piastra.

### "Non ci sono altri nodi come questo … senza un'unione."

{{ui:Applica a simili (n)}} copia solo nei nodi con lo stesso profilo di trave, stesso profilo di pilastro e stesso tipo di unione (trave su una flangia) che non hanno ancora un'unione.

### "Entrambe le estremità hanno già un'unione." / "Questo pilastro ha già una piastra di base."

Selezionare l'unione esistente per modificarla, oppure eliminarla prima.

## Avvisi nella scheda Problemi

Gli avvisi non impediscono a un'unione o a un plinto di essere costruiti; chiedono di verificarli. Quelli su distanza dal bordo e interasse usano i minimi di EN 1993-1-8 Tabella 3.3 (bordo 1.2 × foro, passo 2.2 × foro, calibro 2.4 × foro). Se il progetto usa altre regole, l'avviso potrebbe non applicarsi; DetailCraft non progetta le unioni.

"un foro è fuori dall'estremità della parte" significa che la x di un foro è minore di 0 o maggiore della lunghezza di taglio. Ricordare che x si misura dall'inizio del taglio, dopo che le unioni hanno accorciato la parte.

## Modifiche ai plinti rifiutate

| Messaggio | Cosa fare |
|---|---|
| Il copriferro non lascia spazio per i ferri in questo plinto. | Rendere il plinto più grande o il copriferro più piccolo |
| Il plinto è troppo basso per due strati di ferri entro il copriferro. | Renderlo più profondo o ridurre il copriferro |
| I ferri di ripresa non entrano nel plinto con un copriferro di 75 mm. | Meno ferri di ripresa, interasse più stretto, oppure un plinto più grande |
| L'interasse dei ferri deve essere 50–1000 mm. | Digitare un interasse entro quell'intervallo |
| La lunghezza deve essere 300–50000 mm. | I plinti hanno dei limiti: lunghezza e larghezza da 300 a 50000, profondità da 150 a 10000 |

## Griglie e livelli rifiutati

| Messaggio | Cosa fare |
|---|---|
| Griglie numerate: indicare una distanza tra ogni coppia di linee (4). | Contare gli intervalli: cinque linee richiedono quattro distanze |
| Griglie con lettere: le distanze devono essere millimetri positivi. | Niente zero, negativi o testo |
| Griglie numerate: le etichette di griglia devono essere diverse. | Due linee hanno la stessa etichetta |
| Al massimo 60 linee di griglia in ciascuna direzione. | Dividere il modello |
| Mantenere almeno un livello. | Sono state rimosse tutte le righe dei livelli |
| Ogni livello deve avere un nome. / Due livelli si chiamano "…". | Dare a ogni livello un nome diverso |

## Apertura di un file non riuscita

| Messaggio | Causa |
|---|---|
| DetailCraft apre i propri modelli (.detailcraft, o un .detailcraft.json precedente). L'importazione IFC non è ancora realizzata. | Il file non è un file `.detailcraft` o `.json` |
| Questo non è un modello DetailCraft (non è JSON). | Il file è danneggiato o è un altro JSON |
| Questo non è un modello DetailCraft. | Un file JSON di un altro programma |
| Questo modello è stato salvato da un DetailCraft più recente (formato 2). | Aprirlo nel DetailCraft più recente che lo ha salvato |
| Quel file è troppo grande per essere un modello DetailCraft. | Oltre 50 MB |

Quando un file si apre con avvisi come "2 aste non valide sono state escluse.", il resto del modello è a posto. Non salvare sopra l'originale finché non si è verificato ciò che è stato escluso.

## Esportazioni

| Messaggio | Causa |
|---|---|
| Ancora nulla da esportare. | {{ui:IFC}} con un modello vuoto |
| Nessuna parte a I o piastra per cui scrivere file NC. | Nel modello ci sono solo profili a U, angolari o tubi |
| Non scritto (finora solo profili a I e piastre): … | Quelle marche non sono profili a I o piastre; le altre sono state scritte |
| Nessun plinto, quindi nessun ferro da riportare nell'abaco. | {{ui:Piegatura}} senza plinti |
| … carattere/i fuori dal font PDF stampato come "?". | Il nome del modello o una qualità ha caratteri che il font PDF non ha |

{{ui:Disegno di officina}} grigio: il modello non ha ancora parti.

## I download non compaiono

Ogni salvataggio ed esportazione è un download del browser. Controllare l'elenco dei download del browser. Se il browser chiede prima di scaricare più file, o blocca i download da questo sito, consentirli. In Safari, controllare il pulsante dei download nella barra degli strumenti.

## I tasti non fanno nulla

- Il cursore è in un campo di testo o numerico: i tasti degli strumenti e {{key:Delete}} vengono ignorati lì, per poter digitare. Premere {{key:Tab}} o fare clic sulla vista.
- È aperta una finestra di dialogo: chiuderla prima.
- Il browser ha la tastiera (per esempio la barra degli indirizzi): fare clic dentro DetailCraft.
- {{key:Ctrl+Shift+F}} usa Control anche su Mac.

## Problemi offline

Il pulsante {{ui:Salva per l'uso offline}} nella barra dell'app mostra lo stato della copia offline. Come funziona il salvataggio: [Lavorare offline](common:offline).

| Il pulsante mostra | Significato | Cosa fare |
|---|---|---|
| {{ui:Salva per l'uso offline}} | Nessuna copia offline in questo browser | Sceglierlo mentre si è online |
| Salvataggio 5 di 20 | Il salvataggio è in corso | Attendere {{ui:Pronto per l'uso offline}}; tenere aperta la scheda |
| {{ui:Pronto per l'uso offline}} | DetailCraft, la sua vista 3D, ogni esportazione e questa guida funzionano senza connessione | Nulla. Fare clic per {{ui:Salva di nuovo (scarica la versione più recente)}} o {{ui:Rimuovi la copia offline}} |
| {{ui:Salvataggio non riuscito}} | Alcuni file non sono stati scaricati | Controllare la connessione e fare clic per riprovare |
| {{ui:Offline non disponibile}} | Questa finestra non può conservare una copia offline: le finestre private e alcuni computer gestiti lo bloccano | Usare una finestra normale, oppure lavorare online |

Se si è offline e il pulsante non mostra {{ui:Pronto per l'uso offline}}, non ricaricare né chiudere la scheda: ciò che è stato caricato continua a funzionare. Salvare il modello con {{key:Mod+S}} e attendere di tornare online.

## Lavoro non salvato

Se il browser chiede se lasciare la pagina, DetailCraft ha modifiche non salvate. Scegliere di restare, poi premere {{key:Mod+S}}. Finché il modello ha modifiche non salvate, DetailCraft conserva una copia in questo browser. Se la scheda o il browser si chiudono prima del salvataggio, alla successiva apertura di DetailCraft chiede **Recuperare il lavoro?**: recuperare la copia, oppure scartarla. Vedere [Recupera il lavoro](common:recover).

## Ancora bloccati

Annotare cosa si è fatto e il messaggio esatto, e segnalarlo tramite la [pagina di supporto](https://getcadcraft.com/support).

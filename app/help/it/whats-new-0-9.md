---
title: Novità nella versione 0.9 (precedente)
summary: Profili UK del Blue Book e angolari disuguali, disegni di officina per ogni parte in un unico set PDF, I miei profili per le sezioni personalizzate, P-Delta e frequenze naturali, carichi da vento ASCE 7, sito sismico e combinazioni, cursori dal vivo e Segui.
keywords: novità 0.9, versione precedente, novità, what's new, note di rilascio, changelog, 0.9, acciaio UK, blue book, ub, uc, pfc, shs, rhs, chs, angolare disuguale, disegno di officina, disegni di officina, set di tavole, marca di parte, pdf, i miei profili, profilo personalizzato, p-delta, secondo ordine, frequenza naturale, elementi finiti, massa modale, carico da vento, asce 7, sismico, classe di sito, usgs, combinazioni di carico, lrfd, asd, live, cursori, segui, persone, suggerimenti, changelog, modifiche, 0.8, 0.8.1, versione, nuove funzionalità, montaggio, gru, diagramma di carico, filmato, autopilota, unioni, armatura, congestione, fondazione, plinto, platea, cedimento, ossatura, legno, acciaio sottile, distinta di taglio, costruibilità, accesso alla saldatura, fornitore, scorte, tempi di consegna, cosa cede per primo, live, calcestruzzo, sismico, solaio, lingue, assistente
from: 35494642
---

Ecco cosa è cambiato in DetailCraft 0.9, rispetto alla 0.8.1. La 0.9 introduce le misure UK dell'acciaio, un disegno di officina per ogni parte in una sola volta, una scheda {{ui:Analisi}} più ampia per i telai, e la vista dei cursori degli altri quando si lavora insieme.

## Novità

### Acciaio UK e disegni di officina

- **Misure UK dell'acciaio.** Gli elenchi dei profili contengono ora 976 misure dal Steel for Life Blue Book: UB, UC, PFC, EA, UEA, CHS, SHS e RHS, con le sezioni cave formate a freddo tenute a parte (i loro nomi iniziano per CF). I nomi si scrivono prima con la famiglia, come UB305x165x40 o SHS100x100x5.0, e digitarli come li scrivono i disegni funziona anche: 305x165x40 UB, L100x100x10, SHS100x5. Vedere [Catalogo dei profili](topic:profile-catalog).
- **Angolari disuguali.** Gli angolari UEA mantengono entrambe le ali attraverso IFC in entrata e in uscita e attraverso i file NC, e uno specchio ribalta il pezzo da un'estremità all'altra.
- **Tutti i disegni di officina insieme.** Scegliere {{ui:Disegno di officina}} nel gruppo {{ui:Uscita}} senza nulla selezionato. La finestra elenca ogni marca di parte, mostra in anteprima una qualsiasi di esse, e {{ui:Scarica tutto}} salva un unico PDF con una pagina per marca, ciascuna intitolata "Tavola 3 di 42". {{ui:Scarica PDF}} salva quella che si sta guardando. Anche profili a U, angolari e sezioni cave ora hanno le loro tavole. Vedere [Creare i disegni di officina](topic:shop-drawings).
- **I miei profili.** Un profilo personalizzato può ora essere conservato per ogni nuovo modello. Nel modulo {{ui:Profilo personalizzato}}, lasciare selezionato {{ui:Mantieni in I miei profili}}; l'elenco {{ui:I miei profili}} sotto di esso ha {{ui:Mantieni}}, {{ui:Usa qui}} e {{ui:Rimuovi}}. L'elenco è conservato in questo browser (fino a 200), non nell'account. Vedere [Piastre e profili](topic:plates-and-profiles).

### Analisi

- **Secondo ordine (P-Delta).** Selezionare {{ui:Secondo ordine (P-Delta)}} accanto a {{ui:Esegui}} nella scheda {{ui:Analisi}} e le forze assiali agiscono sul telaio deformato. Piastre e solai rigidi restano al primo ordine, con un avviso. Vedere [Forze, reazioni e spostamenti](topic:frame-analysis).
- **Frequenze naturali.** Il blocco {{ui:Elementi finiti: frequenze naturali}} sotto i risultati trova i modi più bassi dello stesso modello, con periodo e massa modale efficace, e mostra un modo sul modello. Vedere [Forze, reazioni e spostamenti](topic:frame-analysis).
- **Carichi da vento e sito sismico.** Tre nuovi blocchi nella scheda {{ui:Analisi}}: {{ui:Carichi da vento (procedura direzionale ASCE 7)}}, {{ui:Sito e sistema sismici (ASCE 7)}} e {{ui:Combinazioni di carico ASCE 7}}. Vedere [Vento, sito sismico e combinazioni ASCE 7](topic:wind-seismic-combinations).

### Lavorare insieme

- **Cursori e nomi.** In una sessione Live il puntatore di ciascuno è disegnato nel modello con il suo nome e colore, e ciò che ha selezionato riceve un riquadro.
- **Seguire una persona.** Aprire {{ui:Persone}} nella sessione e scegliere {{ui:Segui}} su un nome; la vista si sposta con quella della persona. L'ospite può scegliere {{ui:Chiedi a tutti di seguirmi}}. Vedere [Seguire una persona in una sessione Live](topic:follow-in-live).

### In ogni app

- I suggerimenti sono tooltip Bootstrap, la scheda dei suggerimenti iniziali ha un pulsante di chiusura, le barre delle schede scorrono di lato quando non ci stanno, e il titolo della scheda del browser riporta il documento aperto seguito da DetailCraft e CadCraft.

## Corretto

- Un profilo personalizzato andava perso quando si avviava un nuovo modello.
- Profili a U, angolari e sezioni cave mancavano dall'insieme dei disegni di officina.

## Limiti dichiarati

- I blocchi di vento, sismica ed elementi finiti sono aiuti alla verifica. L'ingegnere rivede i risultati; non sono una verifica di norma. La ricerca USGS è stata provata su un sostituto, non sul servizio reale.
- Elementi finiti e P-Delta sono stati verificati con risultati calcolati a mano e in forma chiusa, non su un edificio reale. L'analisi di instabilità non è realizzata.
- Nessun fabbricante UK ha ancora provato le misure UK, e i file NC per angolari disuguali non sono stati eseguiti su una macchina.
- L'insieme dei disegni di officina è solo in PDF.
- Le lingue diverse dall'inglese sono bozze automatiche.
- I programmi di installazione per Windows non sono firmati digitalmente ({{ui:Ulteriori informazioni}}, poi {{ui:Esegui comunque}}); l'immagine disco per macOS non è notarizzata (clic destro, poi {{ui:Apri}}).

Le modifiche precedenti sono nelle note della 0.8 e 0.8.1 più in basso in questa pagina.

## Precedenti: 0.8 e 0.8.1

Ecco cosa è cambiato in DetailCraft 0.8 (1 novembre 2026) e 0.8.1 (2 novembre 2026), rispetto alla 0.7. La 0.7 verificava le aste in acciaio; la 0.8 pianifica i sollevamenti, propone le unioni, verifica le fondazioni e l'armatura, e progetta l'ossatura di pareti, solai e coperture in legno e in acciaio sottile.

### Novità

**Montaggio**

- **Piano di montaggio e filmato.** Nella scheda {{ui:Montaggio}}, descrivere una gru (dove si trova, il gancio più alto, l'imbracatura che non è nella tabella) e digitare le righe della sua tabella dei carichi. DetailCraft solleva il modello un assieme alla volta, in ordine di fase e livello per livello, e verifica ogni sollevamento rispetto alla tabella al suo raggio e rispetto al margine impostato. {{ui:Salva filmato}} scrive un unico file HTML che si riproduce offline in qualsiasi browser, anche su telefono. I sollevamenti oltre la tabella, oltre il suo limite o troppo in alto sono in {{ui:Problemi}}. È un piano basato sui propri valori, non un piano di sollevamento. Vedere [Piano di montaggio e filmato](topic:erection-movie).

**Unioni**

- **Pilota automatico delle unioni.** La scheda {{ui:Autopilota}} esamina ogni nodo senza unione e ne propone una a partire dai profili: piastre di base, piastre di taglio, piastre di testa per le travi che si indicano come travi a momento, giunzioni e fazzoletti. Indicare un carico uniforme o un taglio a un'estremità e il numero di bulloni segue la resistenza di progetto del bullone. {{ui:Aggiungile tutte}} aggiunge le proposte come un solo passo di annullamento. Sono valori di partenza da rivedere, non un progetto di unione.
- **Verifiche di costruibilità.** {{ui:Problemi}} per un bullone che una chiave non può raggiungere, bulloni troppo vicini per la chiave a bussola, cordoni d'angolo fuori dai limiti di dimensione e sezioni cave che trattengono acqua. L'accesso alla saldatura è nuovo: un cordone d'angolo perimetrale che la torcia del saldatore non può raggiungere è elencato con la parte che ostacola e la quota della saldatura interessata. Vedere [Verifiche di costruibilità](topic:constructability).

**Fondazioni e armatura**

- **Verifiche delle fondazioni.** La scheda {{ui:Fondazioni}} verifica plinti, plinti combinati e platee sul terreno descritto: portanza, scorrimento e ribaltamento per i carichi di esercizio; flessione, taglio, punzonamento, ancoraggio e armatura minima per i carichi di calcolo (ACI 318-19). Un pilastro vicino a un bordo o a uno spigolo è verificato con la sezione tagliata dal bordo del plinto. Il cedimento deriva dal modulo del terreno, una platea flessibile è risolta su molle da un modulo di sottofondo, e i gruppi di pali e i muri di sostegno hanno pannelli propri. I carichi dei pilastri possono essere digitati o presi dall'{{ui:Analisi}}. Vedere [Verifiche delle fondazioni](topic:foundation-checks).
- **Mappa di congestione dell'armatura.** La scheda {{ui:Congestione}} disegna una mappa di calore di ogni plinto visto dall'alto: dove i ferri lasciano troppo poco spazio per far scendere il calcestruzzo, rispetto alla regola dell'interferro libero e, se li si indica, all'inerte più grande e alla testa del vibratore. Vedere [Mappa di congestione dell'armatura](topic:rebar-congestion).

**Ossatura e fornitura**

- **Ossatura in legno e in acciaio sottile.** La scheda {{ui:Ossatura}} progetta i pannelli di parete, solaio e copertura con ogni pezzo, una lista di taglio, il materiale da acquistare e un disegno di officina in scala. {{ui:Colloca come aste}} inserisce i pezzi nel modello, e {{ui:Tavole PDF}} salva una tavola per ogni pannello. Le dimensioni, l'interasse e gli architravi sono a carico di chi progetta: DetailCraft non verifica che portino il carico. Vedere [Pannelli di ossatura in legno e acciaio sottile](topic:framing-panels).
- **Scorte del fornitore e tempi di consegna.** La scheda {{ui:Fornitura}} legge l'elenco delle scorte di un fornitore (CSV) e mostra, per ogni profilo acquistato dalla lista di taglio, se ce n'è abbastanza in magazzino e quanto dura l'attesa. Le mancanze e i profili in ritardo sono in {{ui:Problemi}}. Nulla viene ordinato. Vedere [Scorte del fornitore e tempi di consegna](topic:supplier-stock).

**Analisi e progetto**

- **Cosa cede per primo?** Nella scheda {{ui:Analisi}}, il pulsante trova la combinazione di resistenza che governa, l'asta più debole, di quanto possono crescere i carichi prima che la prima asta raggiunga il suo limite, e la piastra di testa o di taglio più debole dove è nota la resistenza a taglio dei bulloni. Servono prima le combinazioni e una norma di progetto. Rifollamento, taglio a blocco, saldature e leva non sono verificati. Anche il proprio assistente collegato può chiedere lo stesso.
- **Live.** Selezionare {{ui:Live: risolvi di nuovo dopo ogni modifica}} e il telaio viene risolto di nuovo dopo ogni modifica.
- **Calcestruzzo, altro.** Un pilastro snello in un telaio senza spostamento laterale è progettato per il suo momento amplificato (ACI 318-19 6.6.4.5). Il periodo sismico può essere ricavato dall'analisi con il metodo di Rayleigh. Un solaio fatto di piastre riceve l'acciaio che ogni strato richiede dai suoi momenti, e dal taglio a una direzione. Vedere [Verificare gli elementi in calcestruzzo e creare i carichi sismici](topic:concrete-and-seismic).
- **Da verificare da un ingegnere.** I risultati di fondazioni, calcestruzzo e Cosa cede per primo sono aiuti. I carichi da vento non sono realizzati.

**In ogni app**

- **Lingue.** La guida è in 54 lingue. Quelle diverse dall'inglese sono bozze automatiche finché un madrelingua non le legge; dieci sono nuove (lituano, lettone, bosniaco, marathi, telugu, albanese, afrikaans, filippino, swahili, uzbeko).
- **Righe della barra degli strumenti.** {{ui:Impostazioni}} › {{ui:Generali}} › {{ui:Righe della barra degli strumenti}} sceglie a capo, 2 righe o 1 riga. Una barra che già sta nello spazio resta com'è; le altre scorrono di lato.
- **Griglia delle proprietà.** I campi del plinto usano la griglia condivisa: categorie ripiegabili e densità compatta. Il calcolo digitato come 2*450 funziona ancora.
- **Dispositivi di input.** Trackpad, penna, mouse 3D, controller e MIDI possono comandare le app. Vedere [Spostarsi nella vista 3D](topic:navigate-3d).
- **Pannello Problemi.** Gli avvisi delle nuove verifiche sopra compaiono nello stesso pannello {{ui:Problemi}} di prima.
- **Collegare la propria IA.** Il proprio assistente, collegato tramite CadCraft Studio, funziona con tutte e otto le app e vede solo ciò che si consente. Il collegamento con un clic, il connettore ospitato e la propria chiave API in Studio arriveranno ancora. Vedere [Usare DetailCraft con un assistente IA](topic:use-with-ai-assistants).

### Corretto nella 0.8.1

- **Lingue in Studio.** Studio e le edizioni confezionate possono cambiare lingua a runtime; prima erano solo in inglese. Non è ancora provato su tutte le piattaforme: segnalare se la lingua non cambia.
- **Selezione con finestra di intersezione.** I programmi di installazione 0.8.1 includono già il comportamento corretto della selezione con finestra presente nella versione web 0.8; un programma di installazione più vecchio no.
- **Tablet in verticale.** L'altezza libera della griglia va alla tela, e il layout della tavola inizia a 760 px o meno.

### Non ancora in questa versione

- **Invio NC alla macchina** non è ancora rilasciato.
- **Carichi da vento** per il calcestruzzo non sono realizzati, e le verifiche del calcestruzzo e delle fondazioni sono da rivedere da un ingegnere.
- **Firma del codice.** I programmi di installazione per Windows e il .dmg per macOS non sono firmati, quindi Windows può avvisare e macOS chiede un clic destro, poi Apri.

Le modifiche precedenti sono in [Novità nella versione 0.7](topic:whats-new-0-7).

---
title: Novità nella versione 0.7 (precedente)
summary: Verifiche di progetto dei profili a I in acciaio con combinazioni di carico da ASCE 7 o EN 1990 e verifiche delle aste secondo AISC 360 o EN 1993-1-1, esportazione USD del modello in acciaio, uno strumento USD per l'assistente, una barra multifunzione acciaio con pulsanti grandi e piccoli, pannelli che si riordinano e finestre di dialogo mobili.
keywords: novità 0.7, versione precedente, note di rilascio, changelog, modifiche, 0.7, versione, nuove funzionalità, verifiche di progetto, progetto dell'acciaio, sfruttamento, combinazioni di carico, ASCE 7, EN 1990, AISC 360, EN 1993-1-1, Eurocodice, Appendice Nazionale, sovraccarico variabile sul tetto, limite di freccia, usd, usda, usdc, usdz, openusd, assistente, mcp, barra multifunzione acciaio, barra multifunzione, pannelli, finestre di dialogo, portoghese
from: 1e25f25c
---

Ecco cosa è cambiato in DetailCraft 0.7, rispetto alla 0.6. L'analisi del telaio della 0.6 ha ora un secondo passo: la verifica delle aste in acciaio secondo una norma di progetto.

## Novità

### Giunti a sbieco (0.7.1)

- **Due profili a I che si incontrano con un angolo**, come un ginocchio di portale o un colmo: selezionare entrambi, scegliere {{ui:Taglio a sbieco}} nel menu {{ui:Altro}} del gruppo {{ui:Collega}}, e entrambe le estremità vengono tagliate sul piano che divide a metà l'angolo. Le piastre di testa bullonate insieme e gli irrigidimenti d'anima sono caselle di spunta nella nuova finestra Taglio a sbieco, i cui campi numerati corrispondono a un disegno del proprio giunto realizzato mentre si digita. Il giunto a sbieco segue le aste quando si spostano, e si riflette su disegni, file NC (tagli obliqui), IFC e distinta dei materiali. Vedere [Giunti a sbieco](topic:mitres).

### Verifiche di progetto

- **Combinazioni di carico dalla norma.** Nella scheda {{ui:Analisi}}, il nuovo blocco {{ui:Verifiche di progetto}} ha una {{ui:Norma di progetto}}: ASCE 7 + AISC 360 (USA, LRFD) oppure EN 1990 + EN 1993-1-1 (Eurocodice). Assegnare a ogni caso di carico il suo tipo (permanente, variabile, il nuovo sovraccarico variabile sul tetto, neve, vento, sisma), premere {{ui:Crea combinazioni}}, e DetailCraft scrive le combinazioni di resistenza e di esercizio della norma per i propri casi. Le combinazioni digitate a mano restano. Vedere [Creare le combinazioni](topic:design-checks#make-the-combinations).
- **Valori dell'Appendice Nazionale.** Per l'Eurocodice i coefficienti partono dai valori raccomandati; {{ui:Valori dell'Appendice Nazionale}} consente di digitare quelli del proprio paese, e vengono salvati nel modello. Vedere [Creare le combinazioni](topic:design-checks#make-the-combinations).
- **Verifica aste.** {{ui:Verifica aste}} controlla ogni profilo a I in acciaio per trazione, compressione con instabilità, flessione con svergolamento, taglio, flessione con sforzo normale e freccia rispetto al {{ui:Limite di freccia}} impostato. La tabella mostra lo sfruttamento di ciascuna asta, la verifica che governa e la sua combinazione, e le aste sono colorate nel modello (blu, verde, ocra, rosso, grigio per non verificate). Vedere [Verificare le aste](topic:design-checks#check-the-members).
- **Nel rapporto.** {{ui:Rapporto (PDF)}} e {{ui:Rapporto (CSV)}} aggiungono le edizioni della norma, le impostazioni, lo sfruttamento per asta e ogni clausola usata. Vedere [Il rapporto](topic:design-checks#the-report).
- **Un aiuto finché un ingegnere non l'ha verificato.** Usa solo le forze del primo ordine. Tubi, angolari, profili a U, forme saldate e parti snelle o di classe 4 risultano "non verificati", con il motivo; torsione, unioni e calcestruzzo non sono verificati. Vedere [Cosa non è verificato](topic:design-checks#what-is-not-checked).

### USD

- **Esportare il modello in acciaio come USD.** {{ui:USD}} nel gruppo {{ui:Uscita}} scrive il modello come {{ui:Testo (.usda)}}, {{ui:Binario (.usdc)}} o {{ui:Pacchetto (.usdz)}} per i programmi di rendering e l'assemblaggio di scene: ogni assieme contiene le sue parti, ogni parte è la sua sezione lungo la lunghezza con gli scassi tagliati, e ciascuna riporta la sua marca di parte, il profilo, la qualità, la lunghezza e il peso. I fori dei bulloni, i bulloni, le saldature e i plinti non sono nelle mesh USD. Vedere [Esportare il modello in acciaio come USD](topic:usd).

### Assistenti IA

- **USD per gli assistenti.** Il proprio assistente, collegato tramite CadCraft Studio, può esportare il modello come USD (`usd_export`), e in Studio scriverlo in una cartella consentita. Vedere [Cosa può chiedere un assistente](topic:use-with-ai-assistants#what-an-assistant-can-ask-for).

## Modificato

- **La barra multifunzione acciaio** ha pulsanti grandi e piccoli: una {{ui:Trave}} grande accanto a {{ui:Pilastro}}, {{ui:Controvento}} e {{ui:Piastra}} piccoli su {{ui:Modellazione}} › {{ui:Aste}}; {{ui:Piastre di testa}} grande su {{ui:Dettaglio}} › {{ui:Unioni}}, con {{ui:Giunzione}} e {{ui:Fazzoletto}} che condividono un unico pulsante a scomparsa; {{ui:Incolla}} grande su {{ui:Modifica}} › {{ui:Appunti}}, con {{ui:Incolla nella stessa posizione}} e {{ui:Duplica}} dietro la freccia del gruppo. {{ui:Fabbricazione}} › {{ui:Scambio}} ha {{ui:Esporta USD}} accanto a IFC. Gli altri stili di menu restano come erano. Vedere [Menu, tasti e mouse](topic:menus-keys-and-mouse#the-three-styles).
- [Analizzare il telaio](topic:frame-analysis) ora rimanda alle verifiche di progetto, e le sue combinazioni possono essere create dalla norma.

## In ogni app

- **Unità.** {{ui:Impostazioni}} › {{ui:Generali}} › {{ui:Unità}} ha un elenco per ciascuno di lunghezza, area, volume, angolo e pendenza, con le misure esatte che danno le definizioni delle unità (il piede americano dei rilievi è un'unità a sé). Disattivare le unità che non si usano mai e lasciano gli elenchi; contrassegnarne una con la stella e il nuovo lavoro parte da essa. Un file mantiene sempre la propria unità. I campi propri di DetailCraft non seguono ancora gli elenchi: le sue lunghezze si digitano ancora in millimetri. Vedere [Unità, valori digitati ed elenchi di unità](common:unit-lists).
- **Un layout più denso e pannelli che si riordinano.** {{ui:Impostazioni}} › {{ui:Generali}} › {{ui:Densità della disposizione}} › {{ui:Compatta}} fa stare di più sullo schermo (gli schermi tattili e i telefoni mantengono i pulsanti grandi). Ogni pannello laterale ha una sottile barra del titolo: trascinarla per agganciare o rendere mobile il pannello, rilasciarla sulla barra di un altro pannello per condividere una cornice a schede, bloccarlo per farlo scorrere verso il bordo, oppure nasconderlo e farlo riapparire dal bordo. Vedere [Disporre i pannelli](common:arrange-panels#make-the-layout-denser).
- **Le finestre di dialogo si spostano.** Trascinare una finestra di dialogo dalla sua barra del titolo per spostarla dal disegno; torna nella posizione in cui era stata lasciata. Fare doppio clic sulla barra del titolo per ricentrarla. Vedere [Spostare una finestra di dialogo](common:arrange-panels#move-a-dialog).
- **Ricette per assistenti IA.** Dieci richieste svolte per il proprio assistente (riordinare un disegno, stampare un insieme, verificare i disegni, porre domande su un modello, totalizzare un computo, provare una variante di parte…), ciascuna con gli strumenti che chiama e i permessi che richiede, e ciascuna riprodotta dai nostri test. Le app non contengono IA. Vedere [Ricette per assistenti IA](common:assistants-recipes).
- **Lingue.** **Português (Portugal)** è nuovo in {{ui:Impostazioni}} › {{ui:Generali}} › {{ui:Lingua}}. Le lingue **Português (Brasil)**, **Español (México)** e **Bahasa Indonesia** ora hanno ogni parola delle app, come bozze non ancora riviste da un madrelingua. Gli argomenti della guida sono in inglese.
- **CadCraft Studio** indica perché un controllo di aggiornamento non è riuscito (nessun file per il proprio sistema, nessuna rete, firma non valida) invece di mostrare solo "Fatto", e smette di riproporre una scheda Novità che si è chiusa finché non c'è una versione più recente.

## Non ancora in questa versione

- **La 0.7 non è firmata digitalmente.** La firma, e il pacchetto Microsoft Store, sono passati alla 0.8 perché la convalida del certificato non è ancora arrivata. Verificare lo SHA-256 accanto a ciascun file su getcadcraft.com/download. Su Windows, se SmartScreen blocca il programma di installazione, scegliere {{ui:Ulteriori informazioni}}, poi {{ui:Esegui comunque}}. Su Mac, la prima volta, fare clic destro su CadCraft Studio e scegliere {{ui:Apri}}. CadCraft Studio non è ancora in uno store di app, e non esiste ancora una versione per iPad o iPhone.
- Gli elenchi di angolo e pendenza in {{ui:Unità}} sono salvati, ma nessun campo li legge ancora.
- **Le verifiche di progetto non sono ancora state riviste da un ingegnere.** I nostri test le confrontano con valori di tabelle stampate e formule svolte a mano, non ancora con gli esempi svolti di una guida di progetto. Finché non c'è una revisione, sono un aiuto: verificare a mano le aste importanti.
- Le verifiche di progetto usano forze del primo ordine (senza effetti del secondo ordine) e verificano solo profili a I. Non realizzati: tubi, angolari, profili a U, forme saldate, parti snelle (AISC) o di classe 4 (Eurocodice) a flessione, torsione, instabilità a taglio combinata con la flessione, unioni, fatica, incendio, dettagli sismici e calcestruzzo. Una parte snella a compressione esclude le verifiche a compressione, e l'asta risulta "superata, verificata in parte".
- L'analisi del telaio è ancora del primo ordine e lineare, e non è ancora stata provata da un ingegnere su un lavoro reale.
- I fori dei bulloni, i bulloni, le saldature e i plinti non sono nell'esportazione USD.

Tutto il resto è in [Cosa non è ancora implementato](topic:not-built-yet).

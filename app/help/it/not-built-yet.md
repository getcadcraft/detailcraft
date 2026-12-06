---
title: Cosa non è ancora implementato
summary: Ciò che questa versione iniziale di DetailCraft non sa ancora fare, e cosa fare al suo posto oggi.
keywords: limiti, limitazioni, mancanti, roadmap, non supportato, in arrivo, pianificato, soluzione alternativa, da fare
from: 4128e89b
---

DetailCraft è una versione iniziale. Questa pagina elenca ciò che non fa ancora, per poter pianificare. Nulla qui è una promessa di una data.

## Modellazione

| Non ancora | Invece, oggi |
|---|---|
| Trascinare un'estremità di un'asta (allungarla) | Modificare {{ui:Inizio}} o {{ui:Fine}} sotto {{ui:Estremità (x, y, z mm)}} nel pannello {{ui:Proprietà}} |
| Un filtro di selezione (solo travi, solo un profilo) | Trascinare una finestra, poi {{key:Shift}}+clic per togliere parti |
| Creare una serie di una selezione; ruotare attorno a un asse inclinato; specchiare in un piano inclinato | Copiare e incollare con uno scostamento, oppure {{ui:Duplica}}; ruotare e specchiare funzionano in pianta ([Selezionare con una finestra, spostare, ruotare, specchiare, modificare molti](topic:select-and-change)) |
| Punti fuori griglia durante il clic | Posizionare sulla griglia, poi digitare le coordinate delle estremità |
| Prospetti lungo le linee di griglia numerate; viste salvate; piani di lavoro | Usare {{ui:3D}}, o {{ui:Aggiungi per griglia}} |
| Fori disegnati come tagli reali nella vista 3D | I fori appaiono come tappi scuri; sono reali in ogni esportazione |
| Scassi arrotondati o inclinati, altri tagli e raccordi | Scassi squadrati solo su profili a I |
| Fori da aggiungere ad angolari e tubi tondi | I fori degli angolari derivano solo dai [fazzoletti dei controventi](topic:brace-gussets) |
| Input in unità imperiali | Digitare millimetri (25.4 per pollice) |
| Modificare o rimuovere un profilo personalizzato | Aggiungere un profilo corretto con un nuovo nome |

## Scale

| Non ancora | Invece, oggi |
|---|---|
| Corrimano, pianerottoli, fermapiede, pedate grigliate, scale a chiocciola e a due rampe | Solo rampe rettilinee; vedere [Scale](topic:stairs) |
| Tagli d'estremità dei cosciali contro i solai | Cosciali tagliati squadrati; tagliarli nel software di officina |

## Unioni

DetailCraft realizza sei unioni: un fazzoletto di controvento (vedere [Fazzoletti dei controventi](topic:brace-gussets)); una giunzione bullonata tra due pezzi di uno stesso profilo a I (vedere [Giunzioni](topic:splices)); un giunto a sbieco tra due profili a I che si incontrano con un angolo, solo tagliato o con piastre di testa bullonate (vedere [Giunti a sbieco](topic:mitres)); una piastra di testa bullonata a filo o prolungata, da una trave a I verticale di un livello alla flangia o all'anima di un pilastro a I; una piastra di taglio da una trave (squadrata, obliqua o inclinata) alla flangia o all'anima di un pilastro; e una piastra di base del pilastro con quattro tirafondi.

| Non ancora | Invece, oggi |
|---|---|
| Piastre di testa oblique o inclinate | Usare le [piastre di taglio](topic:shear-tabs), che accettano travi oblique e inclinate |
| Angolari di collegamento; piastre di riempimento per giunzioni e giunzioni tra misure diverse; fazzoletti d'angolo saldati a trave e pilastro, fazzoletti smussati | Dettagliarli in altro software, oppure aggiungere piastre e fori a mano come parti sciolte; vedere [Giunzioni](topic:splices), [Fazzoletti dei controventi](topic:brace-gussets) |
| Irrigidimenti di base smussati o rastremati; fori per la malta; la tasca del plinto per un dente di taglio | Irrigidimenti rettangolari; vedere [Piastre di base](topic:base-plates) |
| Ispessimenti (haunch); giunti a sbieco saldati con saldatura di testa; irrigidimenti allineati alle ali dell'altra asta | Un [giunto a sbieco](topic:mitres) con piastre di testa e irrigidimenti d'anima, oppure un semplice taglio a sbieco; aggiungere altre piastre a mano come parti sciolte |
| Verifiche di progetto delle unioni (resistenza) | Verificare le unioni con i calcoli dell'ingegnere; DetailCraft avvisa solo su distanza dal bordo e interasse |
| Fori asolati | Solo fori tondi |

## Analisi

| Non ancora | Invece, oggi |
|---|---|
| Verifiche di progetto oltre i profili a I in acciaio: tubi, angolari, profili a U, forme saldate, parti snelle o di classe 4, torsione, unioni; calcestruzzo: snellezza per spostamento laterale, torsione, dettagli sismici, solai e pareti | La scheda {{ui:Analisi}} verifica i profili a I in acciaio secondo AISC 360 o EN 1993-1-1 ([Verifica aste in acciaio secondo una norma di progetto](topic:design-checks)); il resto è lasciato segnato "non verificato"; un ingegnere rivede tutto |
| Analisi di instabilità, vibrazioni | Il secondo ordine è solo P-Delta (elastico); nessuna analisi di instabilità (modale, spettro di risposta, storia nel tempo e pushover sono nella scheda {{ui:Analisi}}) |
| Verifiche di progetto revisionate da un ingegnere | Fino ad allora sono un aiuto: verificare due o tre aste a mano o nel software dell'ingegnere prima di farvi affidamento |
| Carichi di solaio, vento e neve calcolati dalle aree | Applicare i carichi alle aste a mano, in kN/m o kN |
| Scostamenti delle aste, unioni eccentriche, controventi solo a trazione, piastre e plinti nel telaio | Le aste sono analizzate sulle linee di lavoro; i controventi portano trazione e compressione |

## Armatura

| Non ancora | Invece, oggi |
|---|---|
| Pilastri tondi, spirali, travi inclinate o curve, solai diversi dai rettangoli, pareti non rettilinee | Travi, pilastri, solai e pareti rettangolari ([Dettagliare il calcestruzzo armato](topic:reinforced-concrete)) |
| Ferri piegati a sovrapposizione, sovrapposizioni sfalsate, sovrapposizioni collocate a scelta | Sovrapposizioni a passi uguali, ogni ferro sovrapposto in una stessa sezione (ACI Classe B, EN α6 = 1.5) |
| Ferri d'angolo alle aperture, armatura a punzonamento, dettagli sismici (ACI 318-19 capitolo 18) | Ferri di bordatura su ogni lato di un'apertura; verificare il resto da sé |
| Leggere i file propri di un programma di progetto strutturale | Esportare l'IFC da esso: i suoi IfcReinforcingBar arrivano come ferri ([Ferri da un file IFC](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Codici di forma oltre dritto, una piegatura e una U; tipi ACI 315 per barre dritte e con un uncino | Le tre forme sono stampate come BS 8666 00, 11, 21 o ACI Tipo 2; vedere [Riferimento per l'armatura](topic:rebar-reference) |
| Barre metriche diverse da BS 4449 H8–H40 (per es. CSA 10M–35M) | Nomi metrici soft ASTM #10–#36, oppure barre BS |

## Disegni ed esportazioni

| Non ancora | Invece, oggi |
|---|---|
| Tavole in verticale, A0, e tavole di formato proprio; viste di disposizione generale su griglie oblique | Formati orizzontali da A4 ad A1 e da ANSI B a D ([Disegni di disposizione generale e di assieme](topic:drawings)); scalare il PDF per stampare su un altro formato |
| Simboli di saldatura sui disegni di officina di singola parte; simboli diversi dai cordoni d'angolo | I disegni di assieme riportano i simboli dei cordoni d'angolo; il disegno di officina indica la saldatura come testo |
| Modificare un disegno nell'app | Cambiare il modello e creare di nuovo il disegno; annotare il PDF con un'app PDF come MarkupCraft |
| Disegni in DWG con oggetti quota, oppure il modello a grandezza naturale nello spazio modello con le tavole come layout | Ogni tavola è un DWG o DXF a grandezza naturale del foglio, con le quote come linee e cifre ([Disegni di disposizione generale e di assieme](topic:drawings#download)) |
| Fori NC in tubi tondi, scassi su angolari e tubi tondi nei file NC | Non scritti; vedere [Campi dei file NC](topic:nc1-fields) |
| Smussi, segnature e contorni interni nei file NC | Nessuno per ora |
| Fori dei bulloni, bulloni, saldature e plinti nell'esportazione USD | Sono nelle uscite IFC, NC e distinta; vedere [Esportare il modello in acciaio come USD](topic:usd) |
| Importare da un file IFC unioni, plinti, fori asolati o rettangolari e fori in tubi tondi | {{ui:Importa IFC}} importa travi, pilastri, aste, piastre, griglie, livelli, fori tondi, scassi, bulloni e ferri, e il suo rapporto elenca ciò che ha lasciato fuori |
| Layout personalizzati dei report | I tre file CSV |

## Pannelli

| Non ancora | Invece, oggi |
|---|---|
| Spostare i report in basso ({{ui:Problemi}}, {{ui:Distinta dei materiali}}, {{ui:Distinta di piegatura}}) | Solo i pannelli {{ui:Modello}} e {{ui:Proprietà}} si spostano. Vedere [Disporre i pannelli](common:arrange-panels) |

## Lavorare insieme e salvare

| Non ancora | Invece, oggi |
|---|---|
| Salvataggio nel cloud e sincronizzazione tra computer | Salvare i file `.detailcraft` e condividerli come qualsiasi file. Il salvataggio nel cloud non è ancora disponibile |
| I cursori di altre persone e le etichette "sta modificando" in una sessione Live TeamWork; griglie, livelli e fasi uniti voce per voce | Le modifiche si uniscono comunque (griglie, livelli e fasi passano per intero, vince la modifica successiva); vedere [Dettagliare una struttura insieme, in tempo reale](topic:work-live) |
| Link di invito a una sessione Live TeamWork via internet | Unirsi con un codice breve sulla stessa rete |

## Piattaforme

- DetailCraft è pensato per uno schermo di desktop, laptop o tablet. Funziona anche su telefono: il modello mantiene lo schermo e i pannelli e i report si aprono come fogli da una barra in basso, ma c'è poco spazio per i pannelli.
- L'uso offline richiede prima di salvare DetailCraft per l'uso offline, con {{ui:Salva per l'uso offline}} nella barra dell'app; una volta che mostra {{ui:Pronto per l'uso offline}}, tutto in questa versione funziona senza connessione. Vedere [Lavorare offline](common:offline).

Se una di queste lacune blocca il lavoro, segnalarlo tramite la [pagina di supporto](https://getcadcraft.com/support); aiuta a decidere cosa costruire dopo.

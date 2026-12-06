---
title: Disegni di disposizione generale e di assieme
summary: Creare piante, prospetti e un disegno di assieme per ogni marca di assieme dal modello, su tavole da A4 ad A1 o ANSI B a D, emetterli con lettere di revisione e scaricarli come PDF, DWG o DXF.
keywords: linee nascoste, rimozione linee nascoste, tratteggiato, nuvola di revisione, nuvole, triangolo di revisione, pianta dei tirafondi, tirafondi, abaco dei tirafondi, abaco delle piastre di base, tracciamento, emissione, revisione, rev, tabella delle revisioni, riemissione, registro delle emissioni, transmittal, dwg, dxf, file CAD, esportare disegni, disegni, disposizione generale, ga, pianta, prospetto, disegno di assieme, formato tavola, formato carta, a4, a3, a2, a1, ansi b, ansi c, ansi d, tabloid, 11 x 17, 22 x 34, pdf, stampa, scala, cartiglio, riferimento modello
from: 79c5b0db
---

Scegliere {{ui:Disegni}} nel gruppo {{ui:Uscita}}. DetailCraft crea l'intero insieme dal modello così com'è ora. Non si memorizza nulla: cambiare il modello, riaprire {{ui:Disegni}} e l'insieme viene ricreato.

## Contenuto dell'insieme

- **Piante**, una per livello che ha qualcosa, viste dall'alto.
- **Prospetti**, uno per linea di griglia con le aste entro la sua profondità: 1 m per lato, a meno che non si [imposti un'altra profondità](topic:elevation-depth). La tavola indica la profondità sotto il titolo.
- **La pianta dei tirafondi**, quando il modello ha piastre di base: ogni piastra di base vista dall'alto con il pilastro e i tirafondi, le griglie con le loro quote, un dettaglio tipico di ogni schema di tirafondi (BP1, BP2 …) con l'interasse dei tirafondi e le distanze dal bordo, e due abachi: i tirafondi per marca (R1, R2 …: quantità, diametro, lunghezza, sporgenza sopra la piastra, ancoraggio nel calcestruzzo, qualità) e le piastre di base per griglia (pilastro, schema, piastra, tirafondi, sommità della piastra). Un pilastro fuori griglia è individuato dalle sue coordinate.
- **Disegni di assieme**, uno per marca di assieme: viste frontale, dall'alto e laterali, quote in catena verso fori e bordi delle piastre, l'elenco dei pezzi, bulloni e tirafondi sfusi, e note di saldatura e di fori. Ogni piastra saldata ha un simbolo di saldatura a cordone d'angolo nella vista frontale (AWS A2.4): la freccia punta al giunto, il triangolo sotto la linea di riferimento indica il lato della freccia, la cifra alla sua sinistra è la dimensione della saldatura in mm, e un cerchio dove la freccia incontra la linea significa lungo tutto il perimetro.

**Linee nascoste.** Piante e prospetti omettono le linee di una parte coperta da una parte interamente davanti ad essa (una trave vista di testa dietro un pilastro). I disegni di assieme disegnano una piastra tratteggiata dove la parte principale la copre: dietro l'anima nella vista frontale (vista dal lato −u della parte), sotto l'ala superiore nella vista dall'alto. Le parti che si trovano alla stessa profondità, o si sovrappongono in profondità, sono entrambe disegnate per intero.

Ogni tavola ha un cartiglio con il numero del disegno, la scala, il nome del modello, la data, il numero della tavola con il formato, e il riferimento modello: un codice ricavato dal modello salvato, così una stampa può essere abbinata al modello da cui proviene.

## Scegliere il formato della tavola

Scegliere il formato nell'elenco in alto nella finestra {{ui:Disegni}}: A4, A3, A2, A1, ANSI B (11 × 17 in), ANSI C (17 × 22 in) o ANSI D (22 × 34 in). Ogni tavola è orizzontale. L'insieme viene ricreato subito sul nuovo formato, e lo stesso formato è usato per i disegni di officina. È anche nelle [impostazioni di DetailCraft](topic:settings#drawings), e questo browser lo ricorda.

- Un formato più grande disegna a una scala maggiore. Le scale sono sempre quelle standard (1:10, 1:20, 1:25, 1:50, 1:100 e così via).
- Il testo ha sempre la stessa dimensione su ogni tavola, così resta leggibile in stampa.
- Su una tavola piccola un assieme lungo e sottile può avere una scala maggiore in profondità che in lunghezza. Il titolo della vista indica allora entrambe le scale, e prevalgono le quote.

## Emettere i disegni e le revisioni

La riga sopra l'anteprima indica la situazione della tavola mostrata: **Non ancora emessa**, **Rev B, emessa … ; invariata da allora**, oppure, in rosso, **Modificata dalla rev B: va riemessa**. L'elenco delle tavole indica le tavole emesse con la loro revisione e quelle che vanno riemesse.

- Digitare a cosa serve l'emissione (inizia come "Emessa per la fabbricazione") e scegliere {{ui:Emetti questa tavola}}, oppure {{ui:Emetti tavole modificate}} per ogni tavola nuova o modificata dall'ultima emissione.
- La prima emissione di una tavola è la revisione A, poi B, C e così via (I e O sono saltate).
- Il cartiglio mostra il numero del disegno con la sua revisione ("A-B1  rev B"), e accanto una tabella delle revisioni elenca le ultime emissioni: revisione, data e descrizione. Su una tavola piccola ne mostra quante ci stanno.
- Una tavola "cambia" quando cambia ciò che vi è disegnato: un'asta spostata, un nuovo foro, una marca rinumerata. La data, il conteggio delle tavole e la tabella delle revisioni in sé non contano. Cambiare il formato della tavola modifica ogni tavola.
- Il registro delle emissioni è salvato nel file del modello, e l'emissione è un solo passo di annullamento. Il [file KISS](topic:kiss-export) riporta l'ultima revisione di ogni disegno.

### Nuvole di revisione

Dalla seconda emissione di una tavola in poi, ogni parte o plinto modificato è disegnato dentro una nuvola di revisione con un triangolo di revisione che riporta la lettera.

- Finché una tavola è cambiata dall'ultima emissione, le nuvole mostrano ciò che è cambiato da allora, con la revisione in arrivo nel triangolo (rev B emessa e modificata: i triangoli riportano C).
- Una volta emessa, le nuvole restano sulla tavola di quella revisione, come in un insieme stampato, finché la tavola non cambia di nuovo.
- Ogni tavola racchiude in nuvole solo le modifiche che mostra. Piante e prospetti non disegnano fori né scassi, quindi racchiudono un'asta spostata, ruotata o ridimensionata, oppure la cui marca è cambiata. I disegni di assieme e la pianta dei tirafondi racchiudono in nuvole anche fori e scassi nuovi o spostati.
- Una marca rinumerata conta: quando una modifica rende una trave un nuovo assieme, le travi la cui marca è passata a un numero superiore (B1 a B2) sono racchiuse in nuvole su piante e prospetti.
- Una parte eliminata non lascia nulla da racchiudere in nuvola.
- Le tavole emesse prima dell'introduzione delle nuvole di revisione (DetailCraft 0.4) iniziano a usare le nuvole dalla loro emissione successiva.
- Le nuvole sono nei download PDF, DXF e DWG, e non contano mai come modifica in sé.

## Download

Scegliere il formato nell'elenco accanto ai pulsanti, poi {{ui:Questa tavola}} per la tavola mostrata o {{ui:Tutte le tavole}} per l'intero insieme.

- **PDF**: per stampare o inviare. {{ui:Tutte le tavole}} crea un unico PDF, una pagina per tavola, ogni pagina nel formato scelto.
- **DWG**, nel formato 2018, 2013, 2010, 2007, 2004 o 2000: per aprire le tavole in un programma CAD. Scegliere un formato più vecchio per un programma più vecchio.
- **DXF (R12)**: la versione che quasi ogni programma CAD apre.

Una tavola DWG o DXF è disegnata a grandezza naturale: un'unità di disegno è un millimetro sulla carta, quindi stampa a 1:1 e ogni vista mantiene la scala indicata nel titolo. Ogni penna ha un suo layer: DC-OUTLINE, DC-THICK, DC-THIN, DC-HIDDEN, DC-CENTER, DC-GRID e così via, con il suo spessore di linea (DWG) e i suoi tratteggi. Le parole sono testo nello stile di testo DetailCraft (Arial). Le quote sono le linee e le cifre che si vedono, non oggetti quota. {{ui:Tutte le tavole}} mette i file DWG o DXF in un unico archivio zip, un file per tavola.

:::note
DXF R12 non ha spessori di linea né riempimenti: i layer mantengono i loro nomi, quindi impostare le penne per layer quando si stampa, e le forme piene sono omesse (la barra di stato indica quante).
:::

Stampare al 100% (senza "adatta alla pagina") su carta dello stesso formato, se si vogliono mantenere le scale indicate.

---
title: Impostazioni di DetailCraft
summary: Avviare le nuove aste come profili americani o europei, impostare quanto lontano Duplica sposta una copia, scegliere se le copie portano le loro unioni, e mostrare o nascondere i bulloni nella vista 3D.
keywords: impostazioni, preferenze, formato tavola, formato carta, disegni, opzioni, acciaio, aisc, en, profili europei, profili americani, profilo predefinito, qualità, s355, a992, offset duplica, offset incolla, copia unioni, bulloni, tirafondi, nascondi bulloni, reimposta, cerca impostazioni, trova un'impostazione
from: 78049982
---

Aprire {{ui:Impostazioni}} con l'ingranaggio nella barra dell'app o con {{key:Mod+,}}. La prima scheda, {{ui:DetailCraft}}, contiene le impostazioni proprie di questa app; {{ui:Generali}} contiene quelle che tutte le app CadCraft condividono (tema, barra degli strumenti, pannelli). Le impostazioni di DetailCraft esistono solo nell'app: si cambiano qui, hanno effetto subito, e questo browser le ricorda. Non sono salvate nel file del modello.

## Nuove aste

Quali profili e qualità gli strumenti di posizionamento usano all'inizio:

| Strumento | Profili americani (AISC), A992 | Profili europei (EN), S355 |
|---|---|---|
| {{ui:Trave}} | W16x26, A992 | IPE300, S355 |
| {{ui:Pilastro}} | W12x50, A992 | HEB200, S355 |
| {{ui:Controvento}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Piastra}} | A36 | S355 |

I profili americani sono quelli di partenza. La scelta europea usa un HEA160 per i controventi perché il catalogo EN di DetailCraft non ha ancora sezioni cave ([Catalogo dei profili](topic:profile-catalog)). Si può comunque scegliere qualsiasi profilo e qualità per il pezzo successivo nel pannello {{ui:Proprietà}} mentre uno strumento di posizionamento è attivo. Le aste già presenti nel modello mantengono il proprio profilo e la propria qualità.

## Duplica e incolla

- **Offset (mm)**: x, y e z. {{ui:Duplica}} ({{key:Mod+D}}) mette la copia a questa distanza dall'originale, e il modulo {{ui:Incolla con un offset (mm, dall'originale)}} parte da essa. Inizia da 6000, 0, 0: una campata di 6 m lungo le griglie numerate. Impostarla alla distanza tra le campate, oppure a un'altezza di livello in z per copiare un piano più in alto.
- **{{ui:Copia piastre di testa e piastre di base insieme alle loro aste}}** (attivo all'avvio): un'unione viene con una copia solo quando ogni asta che collega è copiata. Deselezionarla per copiare aste e plinti senza le loro unioni, per esempio per provare un'unione diversa sulla copia.

Vedere [Copia, incolla e duplica](topic:copy-paste).

## Vista 3D

**Mostra bulloni e tirafondi** (attivo all'avvio). Deselezionarla per nasconderli nella vista e vedere i fori e le piastre di un nodo affollato. I bulloni nascosti non possono essere selezionati con un clic; fare clic sulla piastra per selezionare l'unione. La distinta dei materiali, i disegni e ogni esportazione includono comunque ogni bullone e tirafondo.

## Indicatore d'angolo

Cosa appare nell'angolo della vista 3D: **Cubo di navigazione** (quello di partenza; in alto a destra — fare clic su una faccia, uno spigolo o un vertice per guardare da lì, trascinarlo per orbitare, trascinare il suo anello della bussola per ruotare il modello), **Icona assi** (un piccolo marcatore X, Y, Z in basso a sinistra che ruota con la vista: X rosso, Y verde, Z blu) oppure **Nessuno**. Solo in 3D; Pianta e Prospetto non mostrano nessuno dei due. Vedere [Il cubo di navigazione](topic:view-cube).

## Reimposta

{{ui:Reimposta impostazioni di DetailCraft}} in fondo alla finestra di dialogo le riporta all'avvio (profili americani, offset 6000, 0, 0, unioni copiate, bulloni mostrati), insieme a quelle di {{ui:Generali}}.

## Disegni

**Formato della tavola**: i disegni di tavola e i disegni di officina sono creati su formato orizzontale: A4, A3 (all'avvio), A2, A1, ANSI B, ANSI C o ANSI D. Le finestre {{ui:Disegni}} e dei disegni di officina hanno lo stesso elenco. Vedere [Disegni di disposizione generale e di assieme](topic:drawings).

## Armatura

- **Nomi delle barre ASTM**: da #3 a #11, oppure i nomi metrici soft da #10 a #36 per le stesse barre.
- **Codici di forma dell'abaco di piegatura**: S, L, U di DetailCraft; tipi ACI 315; oppure codici di forma BS 8666. Vedere [Riferimento per l'armatura](topic:rebar-reference).

## Trascinamento per selezionare

**Rettangolo** (come prima) oppure **Lazo**: una linea a mano libera, con {{key:Space}} che passa tra interno, toccando e recinto mentre si trascina. Vedere [Selezionare con una finestra](topic:select-and-change#select-with-a-window).

## Cerca nelle impostazioni

Digitare nella casella **Cerca impostazioni** in alto in {{ui:Impostazioni}} (oppure premere {{key:Ctrl+F}} mentre Impostazioni è aperto) per trovare un'impostazione senza sapere in quale scheda o sezione si trova. La ricerca guarda il nome dell'impostazione, il suo testo di aiuto e il nome della sezione in cui si trova, su entrambe le schede. Ogni parola digitata restringe l'elenco; una sezione il cui nome corrisponde mostra tutto ciò che contiene. Durante la ricerca, l'elenco delle sezioni si fa da parte e ogni corrispondenza è mostrata una dopo l'altra, con le parti ripiegate che contengono una corrispondenza aperte. Se nulla corrisponde, Impostazioni indica "Nessuna impostazione corrisponde". Premere {{key:Esc}} per svuotare la casella (premerlo di nuovo per chiudere Impostazioni), oppure scegliere una scheda per tornare alla vista normale.

---
title: Esportare IFC per il coordinamento
summary: Scrivere un file IFC 4.3 o IFC4 dell'intero modello, acciaio, bulloni, plinti e armatura, da condividere con architetti, ingegneri e altri software.
keywords: ifc, ifc4, ifc 4.3, ifc4x3, versione ifc, ifc2x3, bim, esportazione, importazione, importa ifc, fori, bulloni, bulloni sfusi, aperture, elementi di fissaggio, coordinamento, scambio di modelli, step, openbim, interferenza, visualizzatore
from: 04c2af1a
---

L'esportazione IFC scrive l'intero modello come un unico file IFC, IFC 4.3 o IFC4, che i software BIM e i visualizzatori IFC possono aprire.

## Esportazione

1. Scegliere {{ui:IFC}} nel gruppo {{ui:Uscita}}.
2. Scegliere la {{ui:Versione IFC}}: {{ui:IFC 4.3 (ADD2)}} o {{ui:IFC4 (ADD2 TC1)}}. L'ultima scelta è evidenziata.
3. Il browser scarica `<name>.ifc`. Per IFC4 la barra di stato indica cosa è stato incluso, per esempio "IFC4 esportato: 25 parti, 88 elementi di fissaggio, 7 plinti, 132 ferri."

IFC 4.3 viene scritto prima come IFC4, poi portato a 4.3 con ogni valore verificato rispetto allo schema 4.3. Nulla viene escluso senza una nota: quando il passaggio ha qualcosa da segnalare, la barra di stato mostra quante note ci sono e le prime.

Se il modello non ha parti, plinti o ferri, la barra di stato indica "Ancora nulla da esportare."

## Contenuto del file

| In DetailCraft | Nel file IFC |
|---|---|
| Ogni livello | Un piano dell'edificio (IfcBuildingStorey), sotto un unico progetto, sito ed edificio |
| Griglie | Un IfcGrid con i suoi assi ed etichette |
| Pilastri, travi, controventi | IfcColumn, IfcBeam, IfcMember (controvento), ciascuno un'estrusione di una forma di profilo standard con le sue dimensioni reali |
| Piastre, piastre di testa, piastre di base | IfcPlate |
| Fori e scassi | Aperture (IfcOpeningElement) tagliate dalla parte |
| Un'asta e le sue piastre saldate | Un assieme (IfcElementAssembly) con la marca di assieme |
| Bulloni e tirafondi | IfcMechanicalFastener con diametro e lunghezza |
| Plinti | IfcFooting (plinto isolato), con il nome del calcestruzzo come materiale |
| Ogni ferro | IfcReinforcingBar con la sua marca, diametro, area e lunghezza, tracciato lungo l'asse reale con archi veri nelle piegature |

Il tag di ogni parte è la sua marca di parte. Ogni elemento porta anche un set di proprietà "DetailCraft" con le sue marche, il profilo e il peso. Ogni elemento si trova nel piano più alto a o sotto il suo punto più basso. I materiali sono raggruppati per qualità.

## Id stabili per le riesportazioni

L'id IFC (GlobalId) di ogni elemento è ricavato dal nome del modello e dall'id dell'elemento nel modello. Esportando due volte lo stesso modello, gli id coincidono, così il software che confronta le versioni può capire cosa è cambiato.

:::warning
Rinominare il modello cambia ogni id. Mantenere lo stesso nome del modello tra le emissioni di un progetto.
:::

## Verificarlo

I file IFC di DetailCraft vengono riletti da un lettore IFC indipendente nella sua suite di test. I programmi differiscono nel modo di leggere IFC, quindi aprire il file nel software usato dal proprio team prima di farvi affidamento. Anche l'app BimCraft di CadCraft apre i file IFC.

## Non ancora

- Importare da un file IFC unioni, plinti e armatura. {{ui:Importa IFC}} importa travi, pilastri, aste, piastre, griglie, livelli, fori, scassi e bulloni, ed elenca ciò che ha lasciato fuori.
- Dati analitici o di analisi strutturale.
- Qualsiasi cosa diversa dalla vista di riferimento IFC4.

## Importazione

{{ui:Importa IFC}} nel gruppo {{ui:File}} (o rilasciando un file `.ifc` sulla vista) crea un nuovo modello da un file IFC2X3 o IFC4:

- **Travi, pilastri, aste (controventi) e piastre** il cui corpo è un unico profilo estruso che DetailCraft conosce, abbinato al catalogo o mantenuto come profilo personalizzato; **griglie** e **livelli** dalla griglia e dai piani del file.
- **Fori:** ogni apertura circolare (IfcOpeningElement che svuota una parte importata) perpendicolare a una delle facce della parte: anima o ali di un profilo a I o a U, pareti di un tubo, una piastra, le ali di un angolare. Un foro attraverso entrambe le pareti di un tubo viene importato una sola volta.
- **Scassi:** un'apertura rettangolare che occupa tutta la larghezza di un profilo a I o a U a partire da un'estremità, dall'alto verso il basso o dal basso verso l'alto.
- **Bulloni:** ogni IfcMechanicalFastener o IfcFastener, con il suo diametro, lunghezza, qualità e tipo (bullone o tirafondo), come **bullone sfuso**. I bulloni sfusi compaiono nella vista, nella distinta dei materiali e nell'esportazione IFC, e restano dove sono quando si spostano le aste. Il pannello {{ui:Proprietà}}, senza nulla selezionato, li conta e ha {{ui:Rimuovi i bulloni sfusi}} per quando si aggiungono invece unioni.

Il rapporto elenca tutto il resto per classe con il motivo per cui è stato escluso: muri e solai, plinti e ferri, fori asolati, fori in tubi tondi, unioni (un file IFC contiene le loro piastre e bulloni, non la regola che le ha generate).

---
title: Usare DetailCraft con un assistente IA
summary: Lasciare che il proprio assistente IA o script legga il modello, le sue parti, i problemi e le interferenze, aggiunga aste e unioni, salvi ed esporti (anche USD); permessi, collegamento tramite CadCraft Studio e registro delle attività.
keywords: ia, assistente, agente, mcp, model context protocol, script, automazione, parti, interferenze, unioni, permessi, disconnetti, attività, annulla
from: d2220e3a
---

## Cosa si imparerà

Come lasciare che un assistente IA (o uno script scritto per l'occasione) lavori con DetailCraft, e come decidere cosa gli è permesso toccare.

DetailCraft **non ha una propria IA** e non invia nulla da nessuna parte. Si porta l'assistente: qualsiasi programma che parla il Model Context Protocol (MCP). DetailCraft gli fornisce solo strumenti, e si sceglie quali.

## Attivarlo

1. Aprire {{ui:Impostazioni}} (l'ingranaggio nella barra dell'app, oppure {{key:Mod+,}}) e andare alla scheda {{ui:DetailCraft}}.
2. Sotto {{ui:Assistenti}}, selezionare **Consenti agli assistenti IA e agli script di usare DetailCraft**. È disattivato finché non lo si fa.
3. Scegliere cosa può fare: **Lettura** è selezionata all'inizio; selezionare **Modifica**, **Salva** o **Esporta** solo quando servono.

Gli strumenti fuori dai permessi selezionati non vengono offerti all'assistente, e se lo chiede comunque, DetailCraft lo rifiuta e lo scrive nel registro delle attività. Disattivare l'interruttore chiude subito ogni connessione.

## Collegare l'assistente

Gli assistenti si collegano tramite **CadCraft Studio** sul proprio computer: Studio avvia un piccolo server raggiungibile solo da questo computer, protetto da un token che crea ogni volta che si avvia. In Studio, scegliere {{ui:Collega un assistente}} e copiare l'indirizzo e il token nell'assistente (Studio mostra le impostazioni esatte da incollare). Non condividere mai il token.

:::note
Una scheda del browser non può aprire una connessione per un assistente: nelle app del browser l'interruttore non ha effetto finché non si usa CadCraft Studio sul proprio computer.
:::

## Il controllo resta a chi usa l'app

- **Ogni modifica è un solo passo di annullamento**, etichettato come dell'assistente (per esempio "Assistente: aggiungi trave", "Assistente: aggiungi fazzoletti"). {{key:Mod+Z}} annulla per intero l'ultima modifica dell'assistente. Il comando undo dell'assistente annulla solo i suoi passi, mai quelli di chi usa l'app, a meno che non lo chieda esplicitamente.
- **Attende l'utente.** Mentre si posiziona un'asta, si spostano parti o si incolla, DetailCraft rifiuta le modifiche dell'assistente e gli dice di riprovare.
- **Si sa quando è collegato.** Un pulsante nella barra dell'app indica l'assistente mentre è collegato; fare clic per vedere cosa può fare, oppure per **Disconnetti**.
- **Attività.** {{ui:Impostazioni}} › {{ui:DetailCraft}} › {{ui:Assistenti}} › {{ui:Attività}} elenca ogni chiamata: quando, quale strumento, eseguita o rifiutata. {{ui:Salva il registro}} conserva una copia.

## Cosa può chiedere un assistente

Tutte le lunghezze sono in millimetri, punti `[x, y, z]` con z verso l'alto, come nel modello.

| Strumento | Permesso | Cosa fa |
|---|---|---|
| `app_info`, `model_describe` | Lettura | Il modello aperto: griglie, livelli, fasi, aste per tipo e profilo, unioni, plinti, scale, parti, peso dell'acciaio, problemi |
| `parts_list` | Lettura | Marche di parti con profilo, materiale, lunghezza di taglio, quantità, peso, fase e marche di assieme; per tipo, profilo, marca o fase |
| `problems_list` | Lettura | Ciò che elenca la scheda {{ui:Problemi}}, ciascuno con l'argomento |
| `clash_check` | Lettura | La [verifica delle interferenze](topic:clash-check), con la sua tolleranza e le fasi |
| `selection_get` | Lettura | Ciò che è selezionato |
| `selection_set` | Modifica | Seleziona aste, unioni, plinti o scale (per id o marca di parte) per mostrarle; non cambia nulla |
| `member_add` | Modifica | Una trave, pilastro, controvento o piastra tra due punti |
| `connection_add` | Modifica | Piastre di testa, piastre di taglio, piastre di base, giunzioni o fazzoletti dove si incontrano le aste indicate, come fanno i pulsanti {{ui:Collega}} |
| `connection_get` | Lettura | Un'unione per id: il suo tipo, le aste che unisce e ogni parametro come lo mostra il pannello a destra (millimetri, qualità); usare questi nomi con `connection_set` |
| `connection_set` | Modifica | Modifica i parametri di una o più unioni per id, come fa il pannello a destra. I nomi che non riconosce per quell'unione sono elencati come ignorati, e tornano i problemi trovati nelle unioni modificate |
| `connection_delete` | Modifica | Elimina unioni per id; le aste restano |
| `member_set` | Modifica | Modifica un'asta: punti di inizio e fine, profilo, materiale, rotazione, posizione (in alto, al centro, in basso), nome o fase. I campi omessi restano invariati |
| `member_delete` | Modifica | Elimina aste per id; le loro unioni vanno con esse |
| `footing_add` | Modifica | Un plinto isolato in calcestruzzo armato, come lo crea lo strumento {{ui:Plinto}}: punto centrale, sommità, lunghezza, larghezza, profondità, rotazione, calcestruzzo, ferri della rete e ferri di ripresa |
| `footing_set` | Modifica | Modifica un plinto (i campi di `footing_add`; rete e ferri di ripresa si uniscono a quelli esistenti) |
| `bolt_add` | Modifica | Bulloni sfusi o tirafondi: per ciascuno, diametro, lunghezza, qualità, tipo (bullone o tirafondo), punto della testa e asse (la direzione dalla testa alla punta) |
| `undo` | Modifica | Annulla gli ultimi passi dell'assistente |
| `model_save` | Salva | Il proprio {{ui:Salva}} di DetailCraft. Con un `path` (un file `.detailcraft` in una cartella consentita) è Salva con nome, e i salvataggi successivi vanno lì; un modello senza ancora un file richiede un path |
| `model_export` | Esporta | IFC, file NC, distinta dei materiali, abaco di piegatura, file KISS o lista di taglio, come li creano i pulsanti {{ui:Uscita}} |
| `usd_export` | Esporta | Il modello in acciaio come USD (.usda, .usdc o .usdz), come lo scrive {{ui:Uscita}} › {{ui:USD}} (vedere [Esportare il modello in acciaio come USD](topic:usd)); in Studio può scrivere il file in una cartella consentita |

## Su un server senza schermo

Studio può funzionare su un computer Linux senza schermo: `cadcraft-studio --headless --root ~/jobs --allow read,edit,save,export`. Non serve aprire le impostazioni e non serve scegliere una cartella: le app si attivano da sole. L'assistente apre DetailCraft con `studio_apps_open`, legge il modello (`model_describe`, `parts_list`), aggiunge aste e unioni, e scrive OpenUSD (`usd_export`) nella cartella `--root`. Può raggiungere solo quella cartella, e solo ciò che `--allow` indica. I passaggi completi, la riga di comando e come un assistente si collega sono nella guida di Studio: **Eseguire Studio su un server senza schermo** (nella finestra iniziale di Studio, premere {{key:F1}}).

## Se qualcosa non funziona

- **L'assistente non vede gli strumenti di DetailCraft:** verificare che l'interruttore sia attivo in questa finestra, e che la finestra sia aperta in Studio.
- **"richiede il permesso di modifica"** (o di salvataggio, di esportazione): selezionarlo sotto {{ui:Assistenti}}, poi richiederlo di nuovo.
- **"L'utente sta posizionando un'asta":** terminare ciò che si sta facendo (oppure premere {{key:Esc}}), poi lasciare che l'assistente riprovi.
- **Errori "401" o "token":** il token è cambiato (Studio è stato riavviato, oppure {{ui:Nuovo token}}). Copiare il nuovo nelle impostazioni dell'assistente.

## Iniziare da ciò che può fare, e lavori lunghi

Prima di iniziare, un assistente collegato tramite Studio può chiedere una panoramica: quali app sono aperte e accettano assistenti, cosa si è consentito in ciascuna, cosa possono leggere, modificare, salvare o esportare gli strumenti di ogni app (una riga per ciascuna), quali soltanto verificano, le unità in cui lavora l'app, i flussi di lavoro pronti che la accompagnano, e quali strumenti vanno insieme (per esempio: provare prima una modifica con un'anteprima, poi eseguire una verifica). È costruita da ciò che le app e i componenti aggiuntivi consentiti offrono in questo momento, quindi non è mai obsoleta.

L'assistente viene anche avvisato quando quell'elenco cambia. Quando si apre un'app, si attivano o disattivano gli assistenti, si cambia ciò che è consentito, o si consentono o si revocano gli strumenti di un componente aggiuntivo, un assistente collegato con il comando di collegamento di Studio ne viene informato entro pochi secondi e chiede da sé il nuovo elenco. Quello che si collega tramite indirizzo e token vede il cambiamento la volta successiva che lo chiede.

I lavori lunghi indicano a che punto sono e possono essere interrotti. Quando un assistente smette di aspettare una chiamata lunga, Studio smette di aspettare anch'esso e dice all'app di fermarsi. Una modifica già in corso viene completata, mai lasciata a metà, quindi resta un passo che si può annullare. Le note di avanzamento arrivano agli assistenti che usano il server a riga di comando; tramite Studio non ancora.

## Vedere anche

- [Ricette per assistenti IA](common:assistants-recipes): esempi svolti, ciascuno con gli strumenti che chiama.

---
title: Usar o DetailCraft com um assistente de IA
summary: Deixe seu próprio assistente de IA ou script ler o modelo, suas peças, problemas e interferências, adicionar barras e ligações, salvar e exportar (USD também): permissões, conexão pelo CadCraft Studio e o registro de atividades.
keywords: ia, assistente, agente, mcp, model context protocol, script, automação, peças, interferências, ligações, permissões, desconectar, atividade, desfazer
from: d2220e3a
---

## O que você vai aprender

Como permitir que um assistente de IA (ou um script que você escreveu) trabalhe com o DetailCraft, e como decidir o que ele pode alterar.

O DetailCraft **não tem IA própria** e não envia nada para lugar nenhum. Você traz o assistente: qualquer programa que fale o Model Context Protocol (MCP). O DetailCraft apenas oferece ferramentas a ele, e você escolhe quais.

## Ativar

1. Abra {{ui:Configurações}} (a engrenagem na barra do aplicativo, ou {{key:Mod+,}}) e vá para a guia {{ui:DetailCraft}}.
2. Em {{ui:Assistentes}}, marque **Permitir que assistentes de IA e scripts usem o DetailCraft**. Ela fica desligada até você marcá-la.
3. Escolha o que ele pode fazer: **Ler** já vem marcado; marque **Editar**, **Salvar** ou **Exportar** somente quando precisar.

As ferramentas fora das permissões marcadas não são oferecidas ao assistente, e se ele pedir uma assim mesmo, o DetailCraft recusa e registra a tentativa no registro de atividades. Desligar a chave encerra todas as conexões de uma vez.

## Conectar seu assistente

Os assistentes se conectam pelo **CadCraft Studio** no seu computador: o Studio executa um pequeno servidor que só este computador consegue acessar, protegido por um token que ele gera toda vez que inicia. No Studio, escolha {{ui:Conectar um assistente}} e copie o endereço e o token para o seu assistente (o Studio mostra as configurações exatas para colar). Nunca compartilhe o token.

:::note
Uma guia do navegador não consegue abrir uma conexão para um assistente: nos aplicativos de navegador, a chave não tem efeito até que você use o CadCraft Studio no seu computador.
:::

## Você continua no controle

- **Cada alteração é uma etapa de desfazer**, identificada como do assistente (por exemplo, "Assistente: adicionar viga", "Assistente: adicionar chapas de ligação"). {{key:Mod+Z}} desfaz a última alteração do assistente por inteiro. O `undo` próprio do assistente desfaz somente as etapas dele, nunca as suas, a menos que ele peça isso explicitamente.
- **Ele espera por você.** Enquanto você posiciona uma barra, move peças ou cola, o DetailCraft recusa as alterações do assistente e pede que ele tente de novo.
- **Você sabe quando há um conectado.** Um botão na barra do aplicativo identifica o assistente enquanto ele está conectado; clique nele para ver o que ele pode fazer, ou para **Desconectar** o assistente.
- **Atividade.** {{ui:Configurações}} › {{ui:DetailCraft}} › {{ui:Assistentes}} › {{ui:Atividade}} lista cada chamada: quando, qual ferramenta, concluída ou recusada. {{ui:Salvar o registro}} mantém uma cópia.

## O que um assistente pode pedir

Todos os comprimentos estão em milímetros, pontos `[x, y, z]` com z para cima, como no modelo.

| Ferramenta | Permissão | O que faz |
|---|---|---|
| `app_info`, `model_describe` | Ler | O modelo aberto: eixos, níveis, fases, barras por tipo e perfil, ligações, sapatas, escadas, peças, peso do aço, problemas |
| `parts_list` | Ler | Marcas de peças com perfil, material, comprimento de corte, quantidade, peso, fase e marcas de montagem; por tipo, perfil, marca ou fase |
| `problems_list` | Ler | O que a guia {{ui:Problemas}} lista, cada um com o assunto dele |
| `clash_check` | Ler | A [verificação de interferências](topic:clash-check), com sua tolerância e fases |
| `selection_get` | Ler | O que você tem selecionado |
| `selection_set` | Editar | Seleciona barras, ligações, sapatas ou escadas (por id ou marca de peça) para mostrá-los a você; não altera nada |
| `member_add` | Editar | Uma viga, pilar, contraventamento ou chapa entre dois pontos |
| `connection_add` | Editar | Chapas de extremidade, chapas de cisalhamento, chapas de base, emendas ou chapas de ligação onde as barras indicadas se encontram, como fazem os botões {{ui:Ligar}} |
| `connection_get` | Ler | Uma ligação pelo id: seu tipo, as barras que ela une e cada parâmetro como o painel da direita o mostra (milímetros, graus); use esses nomes com `connection_set` |
| `connection_set` | Editar | Altera parâmetros de uma ou mais ligações pelo id, como faz o painel da direita. Nomes que não conhece para aquela ligação são listados como ignorados, e os problemas encontrados nas ligações alteradas voltam |
| `connection_delete` | Editar | Exclui ligações pelo id; as barras permanecem |
| `member_set` | Editar | Altera uma barra: pontos inicial e final, perfil, material, rotação, posição (topo, meio, base), nome ou fase. Campos omitidos são mantidos |
| `member_delete` | Editar | Exclui barras pelo id; as ligações delas vão junto |
| `footing_add` | Editar | Uma sapata isolada de concreto armado, como a ferramenta {{ui:Sapata}} faz: ponto médio, topo, comprimento, largura, profundidade, rotação, concreto, armadura da malha e barras de espera |
| `footing_set` | Editar | Altera uma sapata (os campos de `footing_add`; malha e barras de espera são mesclados ao que ela já tem) |
| `bolt_add` | Editar | Parafusos avulsos ou chumbadores: para cada um, seu diâmetro, comprimento, grau, tipo (parafuso ou chumbador), ponto da cabeça e eixo (a direção da cabeça para a ponta) |
| `undo` | Editar | Desfaz as últimas etapas do assistente |
| `model_save` | Salvar | O {{ui:Salvar}} do próprio DetailCraft. Com um `path` (um arquivo `.detailcraft` em uma pasta permitida), é Salvar como, e os salvamentos seguintes vão para lá; um modelo sem arquivo ainda precisa de um caminho |
| `model_export` | Exportar | IFC, arquivos NC, lista de materiais, tabela de dobramento, arquivo KISS ou lista de cortes, como fazem os botões de {{ui:Saída}} |
| `usd_export` | Exportar | O modelo de aço como USD (.usda, .usdc ou .usdz), como {{ui:Saída}} › {{ui:USD}} grava (veja [Exportar o modelo de aço como USD](topic:usd)); no Studio pode gravar o arquivo em uma pasta permitida |

## Em um servidor sem tela

O Studio pode executar em um computador Linux sem tela: `cadcraft-studio --headless --root ~/jobs --allow read,edit,save,export`. Não é preciso abrir as configurações nem escolher pasta: os aplicativos se ativam sozinhos. Seu assistente abre o DetailCraft com `studio_apps_open`, lê o modelo (`model_describe`, `parts_list`), adiciona barras e ligações, e grava o OpenUSD (`usd_export`) na pasta `--root`. Ele só consegue acessar essa pasta, e somente o que `--allow` indicar. As etapas completas, a linha de comando e como um assistente se conecta estão na ajuda do Studio: **Executar o Studio em um servidor sem tela** (na janela inicial do Studio, pressione {{key:F1}}).

## Se algo não funcionar

- **O assistente não vê ferramentas do DetailCraft:** verifique se a chave está ativada nesta janela e se a janela está aberta no Studio.
- **"precisa da permissão de edição"** (ou de salvar, exportar): marque-a em {{ui:Assistentes}} e peça de novo.
- **"A pessoa está posicionando uma barra":** termine o que está fazendo (ou pressione {{key:Esc}}) e depois deixe o assistente tentar de novo.
- **Erros "401" ou "token":** o token mudou (o Studio foi reiniciado, ou {{ui:Novo token}}). Copie o novo para as configurações do assistente.

## Comece pelo que ele pode fazer, e trabalhos longos

Antes de começar, um assistente conectado pelo Studio pode pedir uma visão geral: quais aplicativos estão abertos e aceitando assistentes, o que você permitiu em cada um, o que as ferramentas de cada aplicativo podem ler, alterar, salvar ou exportar (uma linha para cada), quais delas apenas verificam, as unidades em que o aplicativo trabalha, os fluxos de trabalho prontos que o acompanham e quais ferramentas funcionam juntas (por exemplo: testar uma alteração com uma visualização primeiro, e depois executar uma verificação). Ela é montada a partir do que os aplicativos e os seus complementos permitidos oferecem neste momento, então nunca fica desatualizada.

O assistente também fica sabendo quando essa lista muda. Quando você abre um aplicativo, liga ou desliga assistentes, altera o que é permitido, ou permite ou retira as ferramentas de um complemento, um assistente conectado pelo comando de conexão do Studio é avisado em poucos segundos e pede a nova lista por conta própria. Um que se conecta por endereço e token vê a mudança na próxima vez que pedir.

Trabalhos longos mostram até onde chegaram e podem ser interrompidos. Quando um assistente desiste de esperar uma chamada longa, o Studio também para de esperar e manda o aplicativo parar. Uma alteração que já está sendo feita é concluída, nunca fica pela metade, então continua sendo uma etapa que você pode desfazer. As notas de progresso chegam aos assistentes que usam o servidor de linha de comando; pelo Studio, ainda não chegam.

## Veja também

- [Receitas para assistentes de IA](common:assistants-recipes): exemplos práticos, cada um com as ferramentas que chama.

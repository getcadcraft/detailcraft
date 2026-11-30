---
title: Menus, teclas e mouse
summary: Escolha um estilo de menu que combine com o seu jeito de trabalhar, dê a qualquer comando a sua própria tecla, mova comandos entre as guias da faixa de opções, e defina o que a roda e os botões do mouse fazem.
keywords: estilo de menu, menus, faixa de opções, barra de ferramentas, linha de comando, atalhos de teclado, teclas de atalho, teclas, personalizar, remapear, mouse, roda, inverter, sentido do zoom, botão do meio, botão direito, pan, órbita, exportar, importar, troca, familiar, desenho clássico, faixa de aço
from: b388f564
---

Os comandos do DetailCraft são os mesmos, não importa por onde você os acesse. Um **estilo de menu** apenas decide onde eles ficam na tela, como são chamados ali e quais teclas os executam. Escolha um em {{ui:Configurações}} ({{key:Mod+,}}) › {{ui:DetailCraft}} › {{ui:Menus, teclas e mouse}}; a mudança é imediata, e este navegador a lembra.

## Os três estilos

| Estilo | O que você obtém |
|---|---|
| {{ui:DetailCraft}} | A barra de ferramentas própria do DetailCraft ({{ui:Arquivo}}, {{ui:Editar}}, {{ui:Inserir}}, {{ui:Ligar}}, {{ui:Saída}}) e suas teclas de uma letra: {{key:V}} selecionar, {{key:B}} viga, {{key:C}} pilar, {{key:R}} contraventamento, {{key:P}} chapa, {{key:F}} sapata, {{key:S}} escada. O ponto de partida. |
| {{ui:Desenho clássico}} | Para quem digita comandos: uma faixa de opções pequena ({{ui:Início}}, {{ui:Vista}}, {{ui:Saída}}) e uma linha de comando. Digite BEAM, COLUMN, BRACE, PLATE, FOOTING, STAIR, ENDPLATE, BASEPLATE, SHEARTAB, SPLICE, GUSSET, U (desfazer), ZOOM, PLAN, 3D, DRAWINGS, NC ou HELP e pressione {{key:Enter}}; {{key:Enter}} sem nada repete o último comando, {{key:Esc}} limpa a linha. Comece a digitar em qualquer lugar e as letras vão para a linha de comando. O botão do meio faz pan; em 3D, {{key:Shift}} e o botão do meio orbitam, e um arrasto com o botão esquerdo ou direito não faz nada. |
| {{ui:Faixa de aço}} | Guias do jeito que os programas de detalhamento de aço as organizam: {{ui:Modelagem}} (barras, concreto, escadas), {{ui:Detalhamento}} (ligações), {{ui:Editar}}, {{ui:Desenhos}} (desenhos e relatórios), {{ui:Fabricação}} (arquivos NC, IFC) e {{ui:Vista}}, com um menu {{ui:Arquivo}} e botões rápidos à direita. As teclas de uma letra permanecem. O botão do meio faz pan; em 3D o botão esquerdo orbita. |

Todo estilo mantém {{key:Mod+Z}}, {{key:Mod+Y}}, {{key:Mod+S}}, {{key:Mod+O}}, {{key:Mod+C}}, {{key:Mod+X}}, {{key:Mod+V}}, {{key:Mod+Shift+V}}, {{key:Mod+D}} e {{key:Mod+A}}. As faixas de opções também trazem os botões da barra de vista {{ui:3D}}, {{ui:Planta}}, {{ui:Elevação}} e {{ui:Ajustar}}.

:::tip
Uma tecla que pertence ao layout próprio do DetailCraft, mas que o seu estilo deu a outro comando, não faz nada, e a linha de status diz para onde foi o comando ("Em Minha faixa de aço, Pilar é Ctrl+Alt+C"). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} e as setas sempre mantêm seu significado, e enquanto uma barra está meio inserida ou uma cópia segue o ponteiro, as letras pertencem ao DetailCraft.
:::

## O que muda com o estilo

Um estilo muda mais do que a posição dos botões. Ele também pode mudar seus atalhos de teclado e o que os botões do mouse fazem. Abaixo dos cartões de estilo, {{ui:Configurações}} lista o que o estilo escolhido faz: o que aparece na tela, o que um arrasto faz em 3D, quais botões fazem pan, a roda e o teclado. O layout da tela em {{ui:Configurações}} › {{ui:Global}} › Layout é uma escolha separada: um layout com "Ribbon" no nome não é o mesmo que um estilo de menu em faixa de opções.

:::tip
**Um arrasto com o botão esquerdo não gira mais o modelo 3D?** {{ui:Desenho clássico}} faz isso de propósito, como os programas que ele segue. Nesse estilo, segure {{key:Shift}} e arraste com o botão do meio para orbitar, ou use o cubo de vista. Para voltar a orbitar com o arrasto esquerdo, escolha o estilo próprio do aplicativo (o primeiro cartão), ou clique em {{ui:Personalizar…}}, abra {{ui:Mouse}} e defina o botão esquerdo em {{ui:Arrastar nas vistas 3D}} para orbitar.
:::

## Personalize

1. Escolha o estilo mais próximo do que você quer, depois clique em {{ui:Personalizar…}}.
2. Em {{ui:Teclas e menus}}, encontre um comando (a caixa de busca ajuda). {{ui:Adicionar uma tecla}} e pressione a tecla, ou duas teclas seguidas para uma tecla de duas letras. Clique em uma tecla para removê-la.
3. Com uma faixa de opções, {{ui:Onde fica}} move o comando para outra guia e painel, para o menu {{ui:Arquivo}}, ou para {{ui:Só por teclas}}.
4. Em {{ui:Mouse}}, defina a roda, os botões que fazem pan na planta e na elevação, e o que cada botão faz na vista 3D.
5. Dê um nome e clique em {{ui:Salvar}}.

Salvar um estilo embutido cria a sua própria cópia ("Minha faixa de aço"); o embutido nunca muda. Uma tecla atribuída a dois comandos aparece em vermelho e precisa ser corrigida antes que você possa salvar.

## Mouse

- **Roda do mouse**: {{ui:Rolar para cima aproxima}} (o padrão) ou {{ui:Rolar para cima afasta}}, e a velocidade. Uma pinça no trackpad sempre aproxima no sentido em que os dedos se movem.
- **Fazer pan na planta e nas elevações com**: o botão do meio, o botão direito, ou ambos. Com a ferramenta Selecionar, o botão esquerdo sempre desenha uma janela de seleção.
- **Arrastar na vista 3D**: {{ui:Cada vista própria}} mantém os botões do DetailCraft (esquerdo orbita, do meio aproxima, direito faz pan). Ou defina cada botão para orbitar, fazer pan, aproximar ou nada; {{key:Shift}} com um botão que orbita ou faz pan troca os dois.

## Leve com você

{{ui:Exportar}} salva o estilo em uso como um pequeno arquivo `.ccinput.json`; {{ui:Importar…}} adiciona um, vindo de outro computador ou de um colega. Um arquivo importado só pode apontar para os comandos próprios do DetailCraft: o restante dele é deixado de fora e contado na linha de status. {{ui:Excluir este estilo}} remove um dos seus.

:::note
Estas configurações ficam neste navegador. {{ui:Usar este estilo em todos os aplicativos}} abaixo dos cartões de estilo faz com que todos os aplicativos abram no estilo correspondente (a própria barra de ferramentas, uma faixa de opções ou Desenho clássico), com as alterações que você fez em cada aplicativo. O DetailCraft não tem estilo de barra de menus: quando a barra de menus de outro aplicativo é escolhida para todos, o DetailCraft mantém a sua própria barra de ferramentas.
:::

Relacionados: [Teclado e mouse](topic:keyboard) · [Configurações do DetailCraft](topic:settings) · [Vindo de outro software de detalhamento](topic:coming-from)

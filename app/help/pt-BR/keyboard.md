---
title: Teclas e ações do mouse
summary: Cada atalho de teclado e cada ação de mouse, trackpad e toque no DetailCraft, a partir do código.
keywords: teclado, atalhos, teclas de atalho, teclas, mouse, trackpad, toque, ctrl, comando, resumo de atalhos
from: ba5e1e54
---

Como as teclas são escritas nesta ajuda: [Teclas, mouse e trackpads](common:keys). No Mac, {{key:Mod}} é a tecla Command; nos demais sistemas é Ctrl.

## Ferramentas

Estas funcionam quando o cursor não está em um campo de texto ou de número.

| Tecla | Faz |
|---|---|
| {{key:V}} | {{ui:Selecionar}} |
| {{key:B}} | {{ui:Viga}} |
| {{key:C}} | {{ui:Pilar}} |
| {{key:R}} | {{ui:Contraventamento}} |
| {{key:P}} | {{ui:Chapa}} |
| {{key:F}} | {{ui:Sapata}} |
| {{key:S}} | {{ui:Escada}} |
| {{key:M}} | Move a seleção escolhendo duas interseções de eixos ([Selecionar por janela, mover, girar, espelhar, alterar várias](topic:select-and-change)) |
| {{key:Esc}} | Solta uma janela de seleção que está sendo arrastada, ou devolve as peças arrastadas ao lugar; cancela um movimento, o primeiro ponto de uma viga, contraventamento ou chapa, ou uma colagem; pressione de novo para voltar a {{ui:Selecionar}}; em {{ui:Selecionar}}, limpa a seleção. Com o menu {{ui:Mais}} aberto, fecha-o |
| {{key:Delete}} ou {{key:Backspace}} | Exclui a seleção (tudo o que está selecionado, em um único passo de desfazer) |

## Arquivo e edição

| Tecla | Faz |
|---|---|
| {{key:Mod+S}} | Salva o modelo (download). Funciona mesmo enquanto você digita em um campo |
| {{key:Mod+O}} | Abre um modelo. Funciona mesmo enquanto você digita em um campo |
| {{key:Mod+Z}} | Desfazer (fora dos campos de texto; dentro de um, desfaz o que você digitou) |
| {{key:Mod+Y}} ou {{key:Mod+Shift+Z}} | Refazer |

## Copiar e colar

Estas funcionam quando o cursor não está em um campo de texto ou de número (ali elas copiam, colam e selecionam o seu texto normalmente). Cada colagem, recorte, duplicação ou exclusão é um passo de desfazer. Mais: [Copiar, colar e duplicar](topic:copy-paste).

| Tecla | Faz |
|---|---|
| {{key:Mod+C}} | {{ui:Copiar}} as barras e sapatas selecionadas (com seus furos, rebaixos e ligações) |
| {{key:Mod+X}} | {{ui:Recortar}}: copia a seleção e depois a exclui |
| {{key:Mod+V}} | {{ui:Colar}}: a cópia segue o ponteiro; clique em uma interseção de eixos para colocá-la |
| {{key:Mod+Shift+V}} | {{ui:Colar no mesmo local}}: nas coordenadas de onde foi copiada |
| {{key:Mod+D}} | {{ui:Duplicar}}: uma cópia imediata, deslocada pelo deslocamento definido em [Configurações do DetailCraft](topic:settings) |
| {{key:Mod+A}} | {{ui:Selecionar tudo}}: cada barra, ligação e sapata |
| {{key:Esc}} | {{ui:Limpar seleção}} |

Se você tiver selecionado texto na página (em uma tabela de relatório, por exemplo) e nada no modelo, {{key:Mod+C}} copia o texto, como de costume.

{{ui:Novo}}, {{ui:Exemplo}} e as exportações não têm teclas; use a barra de ferramentas.

Nenhuma dessas teclas faz nada enquanto uma caixa de diálogo (a visualização do desenho de fabricação ou uma pergunta) estiver aberta.

## Campos e painéis

| Tecla | Faz |
|---|---|
| {{key:Enter}} ou {{key:Tab}} | Aplica um valor digitado (cada alteração é um passo de desfazer) |
| {{key:Enter}} em um campo de {{ui:Eixos}}, {{ui:Níveis}}, {{ui:Perfil personalizado}}, furo ou rebaixo | O mesmo que escolher o botão desse formulário |
| {{key:Left}} {{key:Right}} | Move entre as guias {{ui:Problemas}}, {{ui:Lista de materiais}} e {{ui:Tabela de dobramento}} quando uma guia tem o foco |
| {{key:Esc}} | Fecha a visualização do desenho de fabricação ou uma caixa de pergunta (o mesmo que {{ui:Cancelar}}) |

## Tela e ajuda

| Tecla | Faz |
|---|---|
| {{key:Ctrl+Shift+F}} | Alterna entre normal, tela cheia e tela cheia com as barras ocultas. Control em todos os computadores, inclusive no Mac |
| {{key:Mod+,}} | Abre {{ui:Configurações}} ([Configurações do DetailCraft](topic:settings)) |
| {{key:Esc}} | Sai da tela cheia |
| {{key:F1}} | Abre esta ajuda |

## Mouse

| Ação | Em 3D | Em Planta e Elevação |
|---|---|---|
| Clique | Seleciona uma peça, ou insere na interseção mais próxima quando uma ferramenta de inserção está ativa (ou cola ali durante uma colagem) | O mesmo |
| {{key:Shift}}, {{key:Ctrl}} ou {{key:Mod}} e clique | Adiciona a peça à seleção, ou a tira dela | O mesmo |
| Pressionar sobre uma peça selecionada e arrastar | Move a seleção pelo nível; com {{key:Mod}} pressionada, para cima e para baixo | Move a seleção (em uma elevação: ao longo dela e para cima e para baixo) |
| Arrastar com o botão esquerdo | Gira o modelo | Com {{ui:Selecionar}}: uma janela de seleção (para a direita: totalmente dentro; para a esquerda: tocando). Ao inserir: pan |
| {{key:Shift}} e arrastar com o botão esquerdo | Com {{ui:Selecionar}}: uma janela de seleção, adicionada à seleção. Ao inserir: pan | Com {{ui:Selecionar}}: uma janela de seleção, adicionada à seleção |
| {{key:Ctrl}} ou {{key:Mod}} e arrastar com o botão esquerdo | Pan | Nada |
| Arrastar com o botão direito | Pan | Pan |
| Roda | Aproxima em direção ao centro da vista | Aproxima |
| Arrastar com o botão do meio | Aproxima | Com {{ui:Selecionar}}: pan. Caso contrário, aproxima |
| Soltar um arquivo `.detailcraft` no aplicativo | Abre o arquivo | Abre o arquivo |

Um clique só conta se o ponteiro se mover menos de cerca de 5 pixels entre o pressionar e o soltar; um movimento maior é um arrasto.

## Trackpad

| Ação | Faz |
|---|---|
| Deslizar dois dedos para cima ou para baixo, ou pinça | Aproxima |
| Pressionar e arrastar | Gira (3D) ou faz pan (Planta e Elevação) |
| {{key:Shift}} e pressionar e arrastar | Pan em 3D |
| Clique com dois dedos | Clique com o botão direito (não há menu na vista) |

## Toque

Em um tablet ou uma tela de toque:

| Ação | Faz |
|---|---|
| Toque | Seleciona uma peça, ou insere na interseção de eixos mais próxima quando uma ferramenta de inserção está ativa (um toque a menos de uma largura de dedo dela conta) |
| Toque longo sobre uma peça | Adiciona-a à seleção, ou a tira dela (o que {{key:Shift}}+clique faz com o mouse) |
| Um dedo sobre uma peça selecionada, depois arrastar | Move a seleção, encaixando nas interseções de eixos |
| Um dedo em outro lugar | Gira o modelo (3D) ou faz pan (Planta e Elevação) |
| Dois dedos | Pinça para aproximar, mover juntos para fazer pan |

Botões, listas e campos ficam maiores quando a tela é só de toque. Janelas de seleção precisam de mouse; com os dedos, use toque e toque longo.

## Teclas que o navegador mantém

Alguns atalhos pertencem ao navegador e nenhuma página pode usá-los, por exemplo {{key:Mod+W}} (fechar aba), {{key:Mod+T}} (nova aba) e {{key:Mod+N}} (nova janela). Se {{key:Mod+Y}} abrir o histórico do navegador em vez de refazer, use {{key:Mod+Shift+Z}}.

Os atalhos chegam ao DetailCraft somente quando a página tem o teclado. Se uma tecla não fizer nada, ou se o navegador agir no lugar dela, clique primeiro em uma parte vazia da janela do DetailCraft (por exemplo, depois de digitar na barra de endereços).

## Onde fica Mover

Não há comando Mover: selecione uma peça e arraste-a pelo nível (segure {{key:Mod}} para arrastar para cima e para baixo), ou edite seus {{ui:Início}} e {{ui:Fim}} em {{ui:Propriedades}}.

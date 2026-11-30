---
title: Um tour pela tela
summary: Cada barra, painel e guia do DetailCraft pelo seu nome na tela, e para que serve cada um.
keywords: tela, layout, barra de ferramentas, painéis, propriedades, barra de status, relatórios, interface, ui, guias
from: fb2d9153
---

O DetailCraft ocupa a janela do navegador abaixo da barra do aplicativo. De cima para baixo: a barra de ferramentas, depois três colunas (o painel {{ui:Modelo}}, a vista, o painel {{ui:Propriedades}}), depois as guias de relatórios, e então a barra de status.

## A barra do aplicativo

A barra fina no topo pertence ao site da CadCraft, não ao modelo. Ela mostra o nome e a versão do aplicativo, um link para {{ui:Sobre o DetailCraft}}, {{ui:Ajuda}} (ou {{key:F1}}) para esta ajuda, {{ui:Salvar para uso off-line}}, o botão de modo de tela e a alternância {{ui:Papel}} / {{ui:Modelo}}.

- {{ui:Salvar para uso off-line}} mantém o DetailCraft, sua vista 3D e esta ajuda no seu navegador, para que abram sem conexão. Depois de salvo, ele mostra {{ui:Pronto para uso off-line}}; clique nele então para {{ui:Salvar de novo (obter a versão mais nova)}} ou {{ui:Remover a cópia off-line}}. Veja [Trabalhar offline](common:offline).
- {{ui:Papel}} deixa a tela clara e {{ui:Modelo}} a deixa escura. A vista 3D acompanha de imediato; nada no seu modelo muda.
- O botão de modo de tela e {{key:Ctrl+Shift+F}} alternam entre normal, tela cheia e tela cheia com as barras ocultas. {{key:Ctrl+Shift+F}} usa a tecla Control em todos os computadores, inclusive no Mac. Com as barras ocultas, aponte para a borda superior da tela (ou toque nela) para trazê-las de volta. {{key:Esc}} sai da tela cheia.

## A barra de ferramentas

A barra de ferramentas tem cinco grupos; {{ui:Arquivo}} e {{ui:Editar}} vêm primeiro. Em um layout com linhas de ferramentas, uma caixa de ferramentas ou conjuntos de ferramentas, um grupo {{ui:Vista}} vem depois deles. Passe o ponteiro sobre um botão para ver o que ele faz e sua tecla.

| Grupo | Botões | O que fazem |
|---|---|---|
| {{ui:Arquivo}} | {{ui:Novo}}, {{ui:Abrir}}, {{ui:Importar IFC}}, {{ui:Salvar}}, {{ui:Exemplo}} | Inicia um modelo, abre um arquivo `.detailcraft` salvo (ou um `.detailcraft.json` mais antigo) ou um arquivo IFC, salva um, ou abre o pórtico de exemplo |
| {{ui:Inserir}} | {{ui:Selecionar}}, {{ui:Viga}}, {{ui:Pilar}}, {{ui:Contraventamento}}, {{ui:Chapa}}, {{ui:Sapata}}, {{ui:Escada}} | A ferramenta que o próximo clique na vista usa |
| {{ui:Ligar}} | {{ui:Chapas de extremidade}}, {{ui:Chapa de base}}, e em {{ui:Mais}}: {{ui:Chapas de cisalhamento}}, {{ui:Emenda}}, {{ui:Chapa de ligação}}, {{ui:Semelhante}} | Adiciona uma ligação à viga, pilar ou contraventamento selecionado, ou copia a ligação selecionada para cada junta semelhante |
| {{ui:Editar}} | {{ui:Desfazer}}, {{ui:Refazer}}, {{ui:Copiar}}, {{ui:Colar}}, {{ui:Mais}} | Volta e avança pelas edições; copia a seleção e a cola. {{ui:Mais}} abre um menu com {{ui:Recortar}}, {{ui:Copiar}}, {{ui:Colar}}, {{ui:Colar no mesmo local}}, {{ui:Duplicar}}, {{ui:Excluir}}, {{ui:Selecionar tudo}} e {{ui:Limpar seleção}}, cada um com sua tecla |
| {{ui:Saída}} | {{ui:IFC}}, {{ui:Arquivos NC}}, {{ui:LM}}, {{ui:Desenho de fabricação}}, {{ui:Desenhos}}, e em {{ui:Mais}}: {{ui:Dobramento}}, {{ui:Relatório de pesos por fase}}, {{ui:Arquivo KISS para software de fabricação}} | Baixa uma exportação, ou abre as folhas de desenho |

Botões e itens de menu que não podem agir agora ficam desativados, e passar o ponteiro sobre um deles diz o motivo. {{ui:Chapas de extremidade}} precisa de uma viga selecionada, {{ui:Chapa de base}} de um pilar selecionado, {{ui:Semelhante}} de uma ligação selecionada, {{ui:Desenho de fabricação}} de um modelo com peças, {{ui:Copiar}} de uma barra ou sapata selecionada, e {{ui:Colar}} de algo copiado. Veja [Copiar, colar e duplicar](topic:copy-paste).

## O painel Modelo (à esquerda)

- {{ui:Modelo}}: o {{ui:Nome}} do modelo. Ele dá nome a cada arquivo que você salva ou exporta.
- {{ui:Eixos}}: as linhas de eixo e seus espaçamentos, e {{ui:Aplicar eixos}}. Veja [Configurar eixos e níveis](topic:grids-and-levels).
- {{ui:Níveis}}: uma linha por nível (nome e cota em mm), {{ui:Adicionar nível}} e {{ui:Aplicar níveis}}.
- {{ui:Perfil personalizado}}: crie sua própria seção paramétrica. Fechado até você abri-lo.
- {{ui:Marcas das peças}}: cada marca de peça do modelo com seu perfil, comprimento e quantidade. Clique em uma marca para selecionar a primeira peça com ela.

{{ui:Eixos}}, {{ui:Níveis}} e {{ui:Perfil personalizado}} se recolhem: clique em seus títulos.

## A vista (no centro)

A vista mostra o modelo em 3D. Acima dela, a barra de vista tem três botões e uma lista:

- {{ui:3D}}: gira livremente em torno do modelo.
- {{ui:Planta}}: olha diretamente de cima para um nível. Uma lista de níveis aparece ao lado dos botões. Tudo que estiver mais de 1.5 m acima do nível é cortado para que você veja e clique no nível com clareza.
- {{ui:Elevação}}: olha diretamente para uma linha de eixo com letra (Eixo A, Eixo B …). Aparece uma lista de eixos com letras. Só o aço dentro da profundidade dessa linha é mostrado (1 m para cada lado, a menos que você o defina: {{ui:Altura}} na barra de vista). Veja [Definir a profundidade de uma elevação](topic:elevation-depth).
- O botão ajustar no extremo direito da barra de vista aproxima para mostrar o modelo inteiro.

Pequenos pontos marcam cada interseção de eixos em cada nível. Enquanto uma ferramenta de inserção estiver ativa, o ponto mais próximo do ponteiro acende e a barra de status o nomeia, por exemplo "A/2 no Nível 1". As cores distinguem os tipos de barra: pilares, vigas, contraventamentos e chapas têm cada um sua cor, parafusos e chumbadores têm outra, as sapatas são transparentes e a armadura é desenhada como tubos. Os furos aparecem como tampões escuros; os rebaixos são cortados.

Como girar, fazer pan e aproximar: [Navegar na vista 3D](topic:navigate-3d).

Quando o modelo está vazio, a vista mostra uma pequena lista "Iniciar um modelo". Você também pode soltar um arquivo de modelo salvo em qualquer lugar da vista para abri-lo.

## O painel Propriedades (à direita)

O que este painel mostra depende do que você está fazendo, e seu título indica qual: "Modelo", "Inserir uma viga", "Viga b2", "Ligação de chapa de extremidade", "Chapa de base", "Sapata F1", "3 selecionados" ou "Colar".

- **Nada selecionado:** um resumo do modelo (barras, ligações, sapatas, peças, marcas, parafusos, peso do aço e da armadura, eixos, níveis).
- **Uma ferramenta de inserção ativa:** as opções da próxima peça (perfil, material, posição, rotação e, para pilares, {{ui:Até}}), um resumo do perfil escolhido, e um formulário {{ui:Adicionar por eixo}} para inserir sem clicar na vista.
- **Uma barra selecionada:** seu nome, perfil, material, posição, rotação, as coordenadas das suas duas extremidades, suas marcas, comprimento de corte e peso, seus furos e rebaixos, e botões para ligações, seu desenho de fabricação e {{ui:Excluir}}.
- **Uma ligação selecionada:** todas as configurações de chapas, parafusos e solda, os parafusos e a solda que ela cria, seus avisos, e {{ui:Aplicar a semelhantes}}.
- **Uma sapata selecionada:** sua posição e tamanho, a malha inferior, as barras de espera e as marcas de barra que ela usa.
- **Várias coisas selecionadas:** quantas barras de cada tipo, ligações e sapatas, seu peso de aço, e {{ui:Copiar}}, {{ui:Duplicar}} e {{ui:Excluir}}.
- **Colando:** o que está na área de transferência, e formulários para colar por um deslocamento digitado ou em uma interseção de eixos que você escolhe nas listas.

Os campos numéricos têm efeito quando você pressiona {{key:Enter}} ou sai do campo. Cada alteração é um passo que você pode desfazer.

## As guias de relatório (embaixo)

- {{ui:Problemas}}: tudo o que o DetailCraft não conseguiu criar ou quer que você verifique, com um botão {{ui:Selecionar}} em cada linha. A guia mostra a contagem entre colchetes.
- {{ui:Lista de materiais}}: peças, montagens, e parafusos e chumbadores, com pesos e um link {{ui:Baixar CSV}}. Clique em uma marca de peça para selecionar essa peça.
- {{ui:Tabela de dobramento}}: cada marca de barra em cada sapata, com um link {{ui:Baixar CSV}}.

Com uma guia em foco, {{key:Left}} e {{key:Right}} movem entre as guias.

## A barra de status

A barra na parte inferior tem três partes: a interseção de eixos sob o ponteiro durante a inserção, a mensagem mais recente (o que acabou de acontecer, ou por que algo foi recusado), e os totais correntes de peças, parafusos, peso do aço e peso da armadura. Quando uma ação parece não fazer nada, leia primeiro a mensagem aqui.

O título da aba do navegador começa com um ponto (•) enquanto o modelo tiver alterações não salvas.

## Em uma tela estreita

Abaixo de cerca de 760 pixels de largura, as colunas se empilham: barra de ferramentas, vista, barra de status, {{ui:Propriedades}}, guias de relatório, e por último o painel {{ui:Modelo}}. Role a página para chegar até elas. O DetailCraft é organizado para uma tela de desktop ou notebook; um celular serve para ver, não para detalhar.

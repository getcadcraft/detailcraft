---
title: Navegar na vista 3D
summary: Gire, faça pan e aproxime com mouse, trackpad ou tela de toque, e quando usar Planta e Elevação.
keywords: orbitar, girar, pan, zoom, navegar, vista, câmera, trackpad, toque, planta, elevação, ajustar, mouse
from: f3734c22
---

A vista tem três modos, escolhidos na barra de vista acima dela: {{ui:3D}}, {{ui:Planta}} e {{ui:Elevação}}. Os botões do mouse fazem coisas diferentes em 3D e em Planta e Elevação, então leia as duas tabelas.

## Em 3D

:::mouse
| Para | Faça isto |
|---|---|
| Girar em torno do modelo | Arraste com o botão esquerdo |
| Fazer pan | Arraste com o botão direito, ou segure {{key:Shift}} e arraste com o botão esquerdo |
| Aproximar | Gire a roda, ou arraste para cima e para baixo com o botão do meio (roda pressionada) |
| Selecionar uma peça | Clique nela (um clique que se move menos de alguns pixels) |
| Ver o modelo inteiro | O botão ajustar no extremo direito da barra de vista |
:::

:::touch
| Para | Faça isto |
|---|---|
| Girar em torno do modelo | Arraste com um dedo |
| Fazer pan | Arraste com dois dedos |
| Aproximar | Faça pinça com dois dedos |
| Selecionar uma peça | Toque nela |
| Ver o modelo inteiro | O botão ajustar no extremo direito da barra de vista |
:::

O cubo de vista no canto superior direito (abaixo da barra de vista) gira com o modelo: clique em uma face, aresta ou canto para olhar dali, arraste-o para girar, ou clique em seu botão de casa para voltar ao início. Veja [O cubo de vista](topic:view-cube).

O modelo gira em torno do centro da vista, e a roda aproxima em direção ao centro da vista, não em direção ao ponteiro. Para ver um canto de perto, faça pan dele até o centro primeiro e depois aproxime.

## Em Planta e Elevação

Estas vistas olham diretamente para o modelo e não podem ser giradas.

:::mouse
| Para | Faça isto |
|---|---|
| Fazer pan | Arraste com o botão esquerdo ou o direito |
| Aproximar | Gire a roda, ou arraste para cima e para baixo com o botão do meio |
| Selecionar uma peça | Clique nela |
:::

:::touch
| Para | Faça isto |
|---|---|
| Fazer pan | Arraste com um dedo |
| Aproximar | Faça pinça com dois dedos (arrastar com dois dedos também faz pan) |
| Selecionar uma peça | Toque nela |
:::

## Em um trackpad de Mac

:::mac
- **Aproximar:** deslize dois dedos para cima ou para baixo, ou faça pinça. Ambos chegam à vista como aproximação.
- **Girar (3D):** pressione o trackpad e arraste com um dedo. Se você usa toque para clicar, tocar duas vezes e arrastar também funciona quando o arrasto estiver ativado em **Ajustes do Sistema, Acessibilidade, Controle do Ponteiro, Opções do Trackpad**.
- **Fazer pan (3D):** segure {{key:Shift}} e arraste. Segurar {{key:Ctrl}} ou {{key:Mod}} enquanto arrasta também faz pan. Um clique com dois dedos é um clique com o botão direito, mas arrastar com ele é incômodo em um trackpad.
- **Fazer pan (Planta e Elevação):** basta arrastar.
- O Magic Mouse não tem botão do meio: use o arrasto com {{key:Shift}} para fazer pan e um deslize na sua superfície para aproximar.
:::

Mais sobre clique com o botão direito e pan sem mouse: [Teclas, mouse e trackpads](common:keys).

## Planta e Elevação facilitam a inserção

Em {{ui:3D}}, interseções de níveis diferentes podem ficar uma sobre a outra na tela, e um clique vai para o ponto mais próximo. Em {{ui:Planta}} e {{ui:Elevação}} só podem ser escolhidos os pontos do nível ou da linha de eixo que você está olhando.

1. Escolha {{ui:Planta}}, depois escolha um nível na lista ao lado dos botões. A vista olha de cima para aquele nível; tudo que estiver mais de 1.5 m acima dele é cortado.
2. Ou escolha {{ui:Elevação}}, depois escolha uma linha de eixo com letra ("Eixo A", "Eixo B" …). A vista olha diretamente para essa linha; só o aço dentro da sua profundidade é mostrado (1 m para cada lado, a menos que você [defina outra profundidade](topic:elevation-depth)). Uma caixa {{ui:Altura}} aparece na barra de vista.

Elevações existem somente em linhas de eixo com letras. Para trabalhar em uma linha de eixos numerados (um pórtico que vai de A a B), use {{ui:3D}}, ou insira digitando no formulário {{ui:Adicionar por eixo}}. Veja [Inserir pilares, vigas e contraventamentos](topic:place-members#place-by-grid-without-clicking).

## Seleção

- Clique em uma peça para selecioná-la. Ela muda para a cor de destaque, e o painel {{ui:Propriedades}} a mostra.
- Clique em espaço vazio, ou pressione {{key:Esc}}, para limpar a seleção.
- O aço tem prioridade sobre o concreto: um clique em um pilar dentro de uma sapata transparente seleciona o pilar. Clique na sapata longe do pilar, ou em uma de suas barras, para selecionar a sapata.
- Clicar em um parafuso ou em uma chapa de extremidade seleciona a sua ligação.
- Em Planta e Elevação, as peças que foram cortadas não podem ser clicadas.
- Segure {{key:Shift}} (ou {{key:Ctrl}}, ou {{key:Mod}}) e clique para adicionar uma peça à seleção ou tirá-la dela; {{key:Mod+A}} seleciona tudo. Ainda não há seleção por janela (arrastando uma caixa). O que você pode fazer com várias: [Copiar, colar e duplicar](topic:copy-paste).

Você também pode selecionar a partir de listas: clique em uma marca em {{ui:Marcas das peças}} à esquerda, em uma marca de peça na guia {{ui:Lista de materiais}}, ou em {{ui:Selecionar}} ao lado de uma linha em {{ui:Problemas}}.

## Se a vista parecer errada

- Perdeu o modelo? Escolha o botão ajustar.
- A vista está em branco ou cinza com uma mensagem sobre WebGL: veja [Solução de problemas](topic:troubleshooting#the-3d-view-is-missing).
- Tudo continua funcionando sem a vista 3D, exceto clicar nela: os painéis, relatórios e exportações funcionam, e {{ui:Adicionar por eixo}} insere barras digitando.

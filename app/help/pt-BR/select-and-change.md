---
title: Selecionar por janela, mover, girar, espelhar, alterar várias
summary: Arraste uma janela para selecionar, arraste as peças selecionadas para movê-las, mova, gire ou espelhe a seleção (ou uma cópia dela), ou altere o perfil, o material, a posição ou a rotação de várias barras de uma vez.
keywords: laço, cerca, seleção à mão livre, arrastar, arrastar e soltar, mover arrastando, snap, janela, cruzamento, seleção em caixa, seleção por arrasto, selecionar várias, mover, girar, espelhar, inverter, copiar, alterar várias, várias barras, perfil, material, posição, rotação, varia, linha de eixo
from: 3898a008
---

Cada uma destas é um único passo de desfazer: um {{key:Mod+Z}} desfaz tudo.

## Selecionar com uma janela

- Em {{ui:Planta}} e {{ui:Elevação}}, arraste com o botão esquerdo a partir de um ponto vazio. Em {{ui:3D}}, segure {{key:Shift}} e arraste (um arrasto simples gira o modelo).
- Arraste **para a direita** para uma janela: ela pega o que está totalmente dentro, desenhada com borda contínua.
- Arraste **para a esquerda** para uma janela de cruzamento: ela pega tudo o que toca, desenhada tracejada.
- Segure {{key:Shift}} ao iniciar o arrasto para adicionar à seleção em vez de substituí-la.
- Uma planta ou elevação só oferece o que mostra: peças cortadas acima da planta, ou mais distantes da linha de eixo da elevação do que a sua [profundidade](topic:elevation-depth) (1 m, a menos que você defina outra), não são selecionadas.
- {{key:Esc}} durante o arrasto descarta a janela.

### Laço

Escolha **Laço** em {{ui:Arrastar para selecionar}} em [Configurações do DetailCraft](topic:settings), e o mesmo arrasto desenha uma linha à mão livre em vez de um retângulo.

- Seu primeiro movimento para o lado decide como seleciona: **para a direita**, o que está totalmente dentro (linha contínua); **para a esquerda**, o que toca (tracejada).
- Pressione {{key:Space}} durante o arrasto para alternar entre dentro, tocando e **cerca**: uma linha aberta que pega tudo o que ela cruza (pontilhada, laranja).
- {{key:Shift}} para adicionar e {{key:Esc}} para descartar funcionam como na janela.

:::touch
Em uma tela de toque, um dedo faz pan na planta e na elevação como antes; selecione peças tocando nelas.
:::

Em {{ui:Planta}} e {{ui:Elevação}}, faça pan com o botão direito ou do meio enquanto a ferramenta {{ui:Selecionar}} estiver ativa.

## Arraste as peças para movê-las

1. Selecione as peças primeiro (clique, {{key:Shift}}+clique ou uma janela).
2. Pressione sobre uma das peças selecionadas e arraste. A seleção inteira se move; um contorno tracejado mostra para onde ela vai.
3. Solte para posicionar. {{key:Esc}} antes de soltar devolve tudo ao lugar.

- Em {{ui:3D}} e {{ui:Planta}} as peças se movem pelo nível. Segure {{key:Mod}} ao iniciar o arrasto em {{ui:3D}} para movê-las para cima e para baixo.
- Em {{ui:Elevação}} elas se movem dentro da elevação: ao longo da linha de eixo e para cima e para baixo.
- A peça que você segura encaixa em uma interseção de eixos quando a sua extremidade chega a alguns pixels de uma delas (a interseção acende e a barra de status a nomeia). Em outros lugares, o movimento vai em passos de 10 mm.
- Pressionar uma peça que não está selecionada ainda gira ou faz pan na vista, então um arrasto nunca move algo por acidente.
- O arrasto é um único passo de desfazer, como {{ui:Mover}}. As ligações acompanham suas barras.

## Altere uma propriedade em várias barras

Selecione duas ou mais barras. Em **Alterar em todas elas** no painel {{ui:Propriedades}}:

- {{ui:Perfil}}, {{ui:Posição}}: para as vigas, pilares e contraventamentos entre elas.
- {{ui:Espessura da chapa (mm)}} e {{ui:Largura da chapa (mm)}}: para as chapas.
- {{ui:Material}} e {{ui:Rotação (°)}}: para todas elas.

Um campo mostra **Varia** quando as barras não coincidem. Escolha ou digite um valor e cada barra à qual ele se aplica o recebe; a barra de status diz quantas mudaram e quantas mantiveram o seu próprio.

Os campos numéricos do painel {{ui:Propriedades}} também aceitam um cálculo: `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. Um cálculo que não pode ser lido é recusado, e a barra de status diz onde deu errado.

## Mover, girar ou espelhar

Selecione barras e sapatas (uma só também funciona), depois use **Mover, girar, espelhar** no painel {{ui:Propriedades}}. As ligações não se movem sozinhas: elas acompanham suas barras. Se você mover uma viga, mas não o seu pilar, a barra de status diz quantas ligações agora unem uma barra movida a uma que ficou no lugar, e [Problemas](topic:troubleshooting) diz se elas não encaixam mais.

- **Mover:** digite x, y e z em milímetros e escolha {{ui:Mover}}. Ou escolha {{ui:Escolher dois pontos}} (ou pressione {{key:M}}): clique na interseção de eixos de onde mover, depois na de destino. Um contorno tracejado acompanha o ponteiro.
- **Girar em planta:** digite o ângulo (anti-horário, visto de cima) e escolha em torno de quê girar: o centro da seleção, ou uma interseção de eixos. Os pilares giram com o pórtico.
- **Espelhar:** escolha uma linha de eixo. A imagem espelhada é o mesmo perfil virado ao contrário: um perfil I mantém suas mesas, um U fica voltado para o outro lado (seu topo e sua base trocam de lugar), e os furos e rebaixos acompanham a peça.
- Marque **Manter o original (criar uma cópia)** para deixar a seleção onde está e mover, girar ou espelhar uma cópia. Suas ligações vêm junto quando {{ui:Copiar chapas de extremidade e chapas de base junto com as barras}} estiver ativado em [Configurações do DetailCraft](topic:settings).

Girar ocorre em torno de uma linha vertical e espelhar ocorre em um plano vertical, então os níveis permanecem nivelados e as sapatas permanecem verticais.

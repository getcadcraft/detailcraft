---
title: Solução de problemas
summary: O que as mensagens do DetailCraft significam e o que fazer, desde uma vista 3D ausente até ligações que não são criadas.
keywords: problema, erro, não funciona, ajuda, corrigir, mensagem, recusado, webgl, em branco, aviso, não é possível, pendência
from: a5dc1615
---

A maioria das recusas é explicada na barra de status na parte inferior da tela, ou na guia {{ui:Problemas}}. Leia isso primeiro. As mensagens abaixo são citadas como o DetailCraft as mostra.

## A vista 3D está faltando

**"Este navegador não pôde iniciar os gráficos 3D (WebGL). O modelo, os relatórios e as exportações continuam funcionando."**

O navegador não pôde iniciar o WebGL, os gráficos 3D com os quais o DetailCraft desenha.

1. Atualize o navegador para a versão mais recente.
2. Ative a aceleração de hardware e reinicie o navegador (veja abaixo).
3. Atualize o driver de vídeo, ou tente outro navegador. Áreas de trabalho remotas e máquinas virtuais geralmente não têm WebGL.
4. Enquanto isso, você ainda pode trabalhar: insira barras com o formulário {{ui:Adicionar por eixo}}, leia os relatórios e exporte. Somente clicar na vista precisa de WebGL.

:::chromium
Para ativar a aceleração de hardware, abra **Configurações, Sistema** e ative **Usar aceleração de gráficos quando disponível**, depois reinicie.
:::

:::firefox
Para ativar a aceleração de hardware, abra **Configurações, Geral, Desempenho**, desmarque **Usar configurações de desempenho recomendadas** e marque **Usar aceleração de hardware quando disponível**. Reinicie o Firefox.
:::

:::safari
O Safari tem WebGL ativado por padrão. Atualize o macOS se a vista ainda não iniciar, e verifique se nenhuma extensão o bloqueia.
:::

Mais em [Navegadores e computadores](common:browsers).

## Clicar na vista não faz nada

- **Nenhuma interseção perto do clique.** As ferramentas de inserção encaixam somente em interseções de eixos. Um clique longe de todos os pontos não faz nada. Aproxime-se até o ponto acender.
- **A ferramenta é {{ui:Selecionar}} e você clicou em espaço vazio.** Isso limpa a seleção.
- **Você arrastou.** Um pressionar e soltar separados por mais de alguns pixels é um arrasto: ele gira ou faz pan na vista.
- **A peça está cortada.** Em {{ui:Planta}} e {{ui:Elevação}}, o aço fora do corte fica oculto e não pode ser clicado. Mude para {{ui:3D}}.
- **A interseção está no nível errado.** Em {{ui:3D}}, interseções de vários níveis podem se sobrepor na tela; o clique pega a mais próxima. Use {{ui:Planta}} ou {{ui:Elevação}}.

## Mensagens de inserção

| Mensagem | O que fazer |
|---|---|
| Não há nível acima do Nível 2 para o pilar alcançar. Adicione um nível primeiro. | Adicione um nível em {{ui:Níveis}}, ou clique em um nível mais baixo |
| Escolha uma interseção diferente para a outra extremidade. | Você clicou duas vezes no mesmo ponto |
| As duas extremidades são o mesmo ponto. | Em {{ui:Adicionar por eixo}}, as escolhas "De" e "Até" são iguais |
| Adicione linhas de eixo no painel à esquerda para inserir barras. | O modelo não tem linhas de eixo em uma direção |
| Perfil desconhecido "…" | O perfil não está no catálogo nem nos perfis personalizados do modelo. Escolha um na lista |
| Digite um número. | Um campo numérico ficou vazio ou tem texto |

## As ligações não são criadas

### "Esta viga não termina em uma linha de pilar."

As chapas de extremidade exigem que a extremidade da viga esteja exatamente sobre a linha de um pilar vertical, entre sua base e seu topo (dentro de 1 mm). Verifique {{ui:Extremidades (x, y, z mm)}} da viga e a posição do pilar.

### "Esta viga encontra a alma de um pilar ou está em ângulo"

Ou em {{ui:Problemas}}: "Vigas que se ligam à alma de um pilar ainda não estão implementadas: gire o pilar 90° ou use outra ligação."

A viga se liga à alma do pilar. Selecione o pilar e defina {{ui:Rotação (°)}} como 90, depois tente de novo. Juntas esconsas ainda não estão implementadas.

### "Chapas de extremidade são criadas somente para vigas em nível (esta viga é inclinada)."

As duas extremidades da viga devem estar na mesma altura.

### "Chapas de extremidade exigem a viga vertical (rotação 0)."

Defina a {{ui:Rotação (°)}} da viga de volta para 0.

### "Chapas de extremidade exigem uma viga de perfil I." / "Chapas de extremidade exigem um pilar de perfil I."

Somente perfis I (W, IPE, HEA, HEB ou um I personalizado) recebem chapas de extremidade.

### "A extremidade da viga não está mais na linha do pilar."

Você moveu a viga ou o pilar depois de adicionar a ligação. Mova-o de volta, ou exclua a ligação.

### "As ligações cortam esta barra até não sobrar nada."

As ligações nas duas extremidades recortam a barra além do seu comprimento, por exemplo uma viga muito curta entre dois pilares altos. Verifique as extremidades da barra e a espessura da chapa.

### "Nenhuma outra junta como esta … está sem ligação."

{{ui:Semelhante}} copia somente para juntas com o mesmo perfil de viga, o mesmo perfil de pilar e o mesmo tipo de ligação, viga na mesa, que ainda não têm ligação.

### "As duas extremidades já têm ligações." / "Este pilar já tem uma chapa de base."

Selecione a ligação existente para alterá-la, ou exclua-a primeiro.

## Avisos na guia Problemas

Avisos não impedem uma ligação ou sapata de ser criada; eles pedem que você a verifique. Os de borda e espaçamento usam os mínimos da EN 1993-1-8, Tabela 3.3 (borda 1.2 × furo, passo 2.2 × furo, gabarito 2.4 × furo). Se o seu projeto usa outras regras, o aviso pode não se aplicar; o DetailCraft não dimensiona ligações.

"um furo está fora da extremidade da peça" significa que o x de um furo é menor que 0 ou maior que o comprimento de corte. Lembre-se de que x é contado a partir do início do corte, depois que as ligações recortam a peça.

## Alterações de sapata são recusadas

| Mensagem | O que fazer |
|---|---|
| O cobrimento não deixa espaço para barras nesta sapata. | Aumente a sapata ou diminua o cobrimento |
| A sapata é rasa demais para duas camadas de barras dentro do cobrimento. | Torne-a mais profunda ou reduza o cobrimento |
| As barras de espera não cabem dentro da sapata com cobrimento de 75 mm. | Menos barras de espera, espaçamento menor, ou uma sapata maior |
| O espaçamento das barras deve ser de 50–1000 mm. | Digite um espaçamento nessa faixa |
| O comprimento deve ser de 300–50000 mm. | As dimensões de sapata têm limites: comprimento e largura de 300 a 50000, profundidade de 150 a 10000 |

## Eixos e níveis são recusados

| Mensagem | O que fazer |
|---|---|
| Eixos numerados: informe um espaçamento entre cada par de linhas (4). | Conte seus intervalos: cinco linhas precisam de quatro espaçamentos |
| Eixos com letras: os espaçamentos devem ser milímetros positivos. | Sem zeros, negativos ou texto |
| Eixos numerados: os rótulos dos eixos devem ser diferentes. | Duas linhas têm o mesmo rótulo |
| No máximo 60 linhas de eixo em cada direção. | Divida o modelo |
| Mantenha pelo menos um nível. | Você removeu todas as linhas de nível |
| Cada nível precisa de um nome. / Dois níveis se chamam "…". | Dê a cada nível um nome diferente |

## Falha ao abrir um arquivo

| Mensagem | Causa |
|---|---|
| O DetailCraft abre seus próprios modelos (.detailcraft, ou um .detailcraft.json mais antigo). A importação IFC ainda não está implementada. | O arquivo não é um `.detailcraft` nem um `.json` |
| Este não é um modelo do DetailCraft (não é JSON). | O arquivo está danificado ou é outro JSON |
| Este não é um modelo do DetailCraft. | Um arquivo JSON de outro programa |
| Este modelo foi salvo por um DetailCraft mais novo (formato 2). | Abra-o no DetailCraft mais novo que o salvou |
| Este arquivo é grande demais para ser um modelo do DetailCraft. | Mais de 50 MB |

Quando um arquivo abre com avisos como "2 barras não eram válidas e foram deixadas de fora.", o restante do modelo está bem. Não salve por cima do original antes de verificar o que foi deixado de fora.

## Exportações

| Mensagem | Causa |
|---|---|
| Nada para exportar ainda. | {{ui:IFC}} com um modelo vazio |
| Não há peças de perfil I ou chapas para gerar arquivos NC. | Só há perfis U, cantoneiras ou tubos no modelo |
| Não gravado (até agora, só perfis I e chapas): … | Essas marcas não são perfis I nem chapas; as demais foram gravadas |
| Não há sapatas, então não há barras para a tabela. | {{ui:Dobramento}} sem sapatas |
| … caractere(s) fora da fonte do PDF impresso(s) como "?". | O nome do modelo ou um grau tem caracteres que a fonte do PDF não tem |

{{ui:Desenho de fabricação}} desativado: o modelo ainda não tem peças.

## Os downloads não aparecem

Cada salvamento e exportação é um download do navegador. Verifique a lista de downloads do seu navegador. Se o navegador perguntar antes de baixar vários arquivos, ou bloquear downloads deste site, permita-os. No Safari, verifique o botão de downloads na barra de ferramentas.

## As teclas não fazem nada

- O cursor está em um campo de texto ou número: as teclas de ferramenta e {{key:Delete}} são ignoradas ali para que você possa digitar. Pressione {{key:Tab}} ou clique na vista.
- Uma caixa de diálogo está aberta: feche-a primeiro.
- O navegador está com o teclado (por exemplo, a barra de endereços): clique dentro do DetailCraft.
- {{key:Ctrl+Shift+F}} usa Control, mesmo no Mac.

## Problemas offline

O botão {{ui:Salvar para uso off-line}} na barra do aplicativo mostra em que estado está a cópia offline. Como o salvamento funciona: [Trabalhar offline](common:offline).

| O botão mostra | O que significa | O que fazer |
|---|---|---|
| {{ui:Salvar para uso off-line}} | Ainda não há cópia offline neste navegador | Escolha-o enquanto estiver online |
| Salvando 5 de 20 | O salvamento está em andamento | Aguarde {{ui:Pronto para uso off-line}}; mantenha a aba aberta |
| {{ui:Pronto para uso off-line}} | O DetailCraft, sua vista 3D, cada exportação e esta ajuda funcionam sem conexão | Nada. Clique nele para {{ui:Salvar de novo (obter a versão mais nova)}} ou {{ui:Remover a cópia off-line}} |
| {{ui:Não foi possível salvar}} | Alguns arquivos não foram baixados | Verifique sua conexão e clique nele para tentar de novo |
| {{ui:Uso off-line indisponível}} | Esta janela não pode manter uma cópia offline: janelas privadas e alguns computadores gerenciados bloqueiam isso | Use uma janela normal, ou trabalhe online |

Se você estiver offline e o botão não mostrar {{ui:Pronto para uso off-line}}, não recarregue nem feche a aba: o que já carregou continua funcionando. Salve seu modelo com {{key:Mod+S}} e aguarde até estar online novamente.

## Trabalho não salvo

Se o navegador perguntar se você quer sair da página, o DetailCraft tem alterações não salvas. Escolha ficar, depois pressione {{key:Mod+S}}. Enquanto o modelo tiver alterações não salvas, o DetailCraft mantém uma cópia neste navegador. Se a guia ou o navegador forem fechados antes de você salvar, na próxima vez que abrir o DetailCraft ele pergunta **Recuperar seu trabalho?**: recupere a cópia ou descarte-a. Veja [Recuperar seu trabalho](common:recover).

## Ainda com problemas

Anote o que você fez e a mensagem exata, e nos conte pela [página de suporte](https://getcadcraft.com/support).

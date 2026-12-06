---
title: Novidades da 0.7 (anterior)
summary: Verificações de dimensionamento de perfis I de aço com combinações de carga da ASCE 7 ou da EN 1990, e verificações de barras pela AISC 360 ou pela EN 1993-1-1, exportação USD do modelo de aço, uma ferramenta de assistente para USD, uma faixa de opções Aço com botões grandes e pequenos, painéis que se recolhem e caixas de diálogo que se movem.
keywords: novidades 0.7, versão anterior, notas de versão, registro de alterações, alterações, 0.7, versão, novos recursos, verificações de dimensionamento, dimensionamento de aço, utilização, combinações de carga, ASCE 7, EN 1990, AISC 360, EN 1993-1-1, Eurocódigo, Anexo Nacional, sobrecarga de cobertura, limite de flecha, usd, usda, usdc, usdz, openusd, assistente, mcp, faixa de opções aço, faixa de opções, botão dividido, unidades, compacto, painéis, caixas de diálogo, português
from: 1e25f25c
---

Estas são as mudanças do DetailCraft 0.7, em comparação com a 0.6. A análise de pórticos da 0.6 agora tem uma segunda etapa: verificar as barras de aço segundo uma norma de projeto.

## Novidades

### Juntas em esquadria (0.7.1)

- **Dois perfis I encontrando-se em um ângulo**, como um joelho de pórtico ou uma cumeeira: selecione os dois, escolha {{ui:Esquadria}} no menu {{ui:Mais}} do grupo {{ui:Ligar}}, e as duas extremidades são cortadas no plano que divide o ângulo ao meio. Chapas de extremidade aparafusadas juntas e enrijecedores de alma são caixas de seleção na nova caixa de diálogo Esquadria, cujos campos numerados correspondem a um desenho da sua junta feito enquanto você digita. A esquadria acompanha as barras quando elas são movidas, e passa para os desenhos, arquivos NC (cortes oblíquos), IFC e a lista de materiais. Veja [Juntas em esquadria](topic:mitres).

### Verificações de dimensionamento

- **Combinações de carga da norma.** Na guia {{ui:Análise}}, o novo bloco {{ui:Verificações de dimensionamento}} tem uma {{ui:Norma de projeto}}: ASCE 7 + AISC 360 (EUA, LRFD) ou EN 1990 + EN 1993-1-1 (Eurocódigo). Atribua a cada caso de carga o seu tipo (permanente, sobrecarga, a nova sobrecarga de cobertura, neve, vento, sísmica), pressione {{ui:Criar combinações}}, e o DetailCraft grava as combinações de resistência e de serviço dos seus casos segundo a norma. As combinações que você digitou continuam. Veja [Criar as combinações](topic:design-checks#make-the-combinations).
- **Valores do Anexo Nacional.** Para o Eurocódigo, os fatores começam nos valores recomendados; {{ui:Valores do Anexo Nacional}} permite digitar os do seu país, e eles são salvos no modelo. Veja [Criar as combinações](topic:design-checks#make-the-combinations).
- **Verificar barras.** {{ui:Verificar barras}} verifica cada perfil I de aço quanto a tração, compressão com flambagem, flexão com flambagem lateral com torção, cisalhamento, flexão com força axial e flecha contra o {{ui:Limite de flecha}} que você definir. A tabela mostra a utilização de cada barra, a verificação que governa e a combinação dela, e as barras são coloridas no modelo (azul, verde, ocre, vermelho, cinza para não verificadas). Veja [Verificar as barras](topic:design-checks#check-the-members).
- **No relatório.** {{ui:Relatório (PDF)}} e {{ui:Relatório (CSV)}} acrescentam as edições da norma, as configurações, a utilização por barra e cada cláusula usada. Veja [O relatório](topic:design-checks#the-report).
- **Uma ajuda até que um engenheiro revise.** Usa apenas esforços de primeira ordem. Tubos, cantoneiras, perfis U, perfis soldados e peças esbeltas ou de classe 4 aparecem como "não verificado", com o motivo; torção, ligações e concreto não são verificados. Veja [O que não é verificado](topic:design-checks#what-is-not-checked).

### USD

- **Exportar o modelo de aço como USD.** {{ui:USD}} no grupo {{ui:Saída}} grava o modelo como {{ui:Texto (.usda)}}, {{ui:Binário (.usdc)}} ou {{ui:Pacote (.usdz)}} para programas de renderização e montagem de cenas: cada montagem contém suas peças, cada peça é a sua seção que se estende ao longo do comprimento com os rebaixos cortados, e cada uma traz sua marca de peça, perfil, grau, comprimento e peso. Furos de parafusos, parafusos, soldas e sapatas não estão nas malhas USD. Veja [Exportar o modelo de aço como USD](topic:usd).

### Assistentes de IA

- **USD para assistentes.** O seu próprio assistente, conectado pelo CadCraft Studio, pode exportar o modelo como USD (`usd_export`), e no Studio gravá-lo em uma pasta que você permitiu. Veja [O que um assistente pode pedir](topic:use-with-ai-assistants#what-an-assistant-can-ask-for).

## Alterações

- **A faixa de opções Aço** tem botões grandes e pequenos: um {{ui:Viga}} grande ao lado de {{ui:Pilar}}, {{ui:Contraventamento}} e {{ui:Chapa}} pequenos em {{ui:Modelagem}} › {{ui:Barras}}; um {{ui:Chapas de extremidade}} grande em {{ui:Detalhamento}} › {{ui:Ligações}}, com {{ui:Emenda}} e {{ui:Chapa de ligação}} dividindo um único botão dividido; um {{ui:Colar}} grande em {{ui:Editar}} › {{ui:Área de transferência}}, com {{ui:Colar no mesmo local}} e {{ui:Duplicar}} atrás da seta do grupo. {{ui:Fabricação}} › {{ui:Intercâmbio}} tem {{ui:Exportar USD}} ao lado de IFC. Os outros estilos de menu continuam como estavam. Veja [Menus, teclas e mouse](topic:menus-keys-and-mouse#the-three-styles).
- [Analisar o pórtico](topic:frame-analysis) agora aponta para as verificações de dimensionamento, e suas combinações podem ser criadas segundo a norma.

## Em todos os aplicativos

- **Unidades.** {{ui:Configurações}} › {{ui:Geral}} › {{ui:Unidades}} tem uma lista para comprimento, área, volume, ângulo e inclinação, com os tamanhos exatos que as definições das unidades dão (o pé de levantamento dos EUA é uma unidade própria). Desative as unidades que você nunca usa e elas saem das listas de unidades; marque uma como favorita e o novo trabalho começa nela. Um arquivo sempre mantém a sua própria unidade. As caixas do próprio DetailCraft ainda não seguem as listas: seus comprimentos continuam sendo digitados em milímetros. Veja [Unidades, valores digitados e as listas de unidades](common:unit-lists).
- **Um layout mais denso e painéis que se recolhem.** {{ui:Configurações}} › {{ui:Geral}} › {{ui:Densidade do layout}} › {{ui:Compacta}} cabe mais na tela (telas de toque e celulares mantêm os botões grandes). Cada painel lateral tem uma barra de título fina: arraste-a para acoplar ou flutuar o painel, solte-a sobre a barra de outro painel para compartilhar um mesmo quadro em forma de guias, fixe-a para que deslize até a borda, ou oculte-a e a traga de volta pela borda. Veja [Organizar os painéis](common:arrange-panels#make-the-layout-denser).
- **Caixas de diálogo se movem.** Arraste uma caixa de diálogo pela barra de título para tirá-la do caminho do desenho; ela volta ao lugar em que você a deixou. Clique duas vezes na barra de título para centralizá-la de novo. Veja [Mover uma caixa de diálogo](common:arrange-panels#move-a-dialog).
- **Receitas para assistentes de IA.** Dez pedidos prontos para o seu próprio assistente (organizar um desenho, plotar um conjunto, verificar desenhos, fazer perguntas sobre um modelo, totalizar um levantamento de quantitativos, testar uma variante de peça…), cada um com as ferramentas que chama e as permissões de que precisa, e cada um reproduzido pelos nossos testes. Os aplicativos não contêm IA. Veja [Receitas para assistentes de IA](common:assistants-recipes).
- **Idiomas.** **Português (Portugal)** é novo em {{ui:Configurações}} › {{ui:Geral}} › {{ui:Idioma}}. Ele, **Português (Brasil)**, **Español (México)** e **Bahasa Indonesia** agora têm todas as palavras dos aplicativos, como rascunhos ainda não revisados por um falante nativo. Os tópicos de ajuda estão em inglês.
- **O CadCraft Studio** informa por que uma verificação de atualização falhou (ainda não há arquivo para o seu sistema, sem rede, assinatura inválida) em vez de apenas "Concluído", e deixa de trazer de volta um cartão de Novidades que você fechou até haver uma versão mais recente.

## Ainda não disponível nesta versão

- **A versão 0.7 não é assinada digitalmente.** A assinatura digital, e o pacote da Microsoft Store, passaram para a 0.8 porque a validação do certificado ainda não foi concluída. Confira o SHA-256 ao lado de cada arquivo em getcadcraft.com/download. No Windows, se o SmartScreen interromper o instalador, escolha Mais informações e depois Executar mesmo assim. No Mac, na primeira vez, clique com o botão direito no CadCraft Studio e escolha Abrir. O CadCraft Studio ainda não está em uma loja de aplicativos, e ainda não há versão para iPad ou iPhone.
- As listas de ângulo e inclinação em {{ui:Unidades}} são salvas, mas nenhuma caixa as lê ainda.
- **As verificações de dimensionamento ainda não foram revisadas por um engenheiro.** Nossos testes as comparam com valores de tabelas impressas e com fórmulas resolvidas à mão, ainda não com exemplos resolvidos de um guia de projeto. Até a revisão, elas são uma ajuda: verifique à mão as barras que importam.
- As verificações de dimensionamento usam esforços de primeira ordem (sem efeitos de segunda ordem) e verificam apenas perfis I. Ainda não implementado: tubos, cantoneiras, perfis U, perfis soldados, peças esbeltas (AISC) ou de classe 4 (Eurocódigo) em flexão, torção, flambagem por cisalhamento junto com flexão, ligações, fadiga, incêndio, detalhamento sísmico e concreto. Uma peça esbelta comprimida deixa de fora as verificações de compressão, e a barra aparece como "aprovada, parcialmente verificada".
- A análise de pórticos ainda é de primeira ordem e linear, e ainda não foi testada por um engenheiro em uma obra real.
- Furos de parafusos, parafusos, soldas e sapatas não estão na exportação USD.

Todo o resto está em [Ainda não implementado](topic:not-built-yet).

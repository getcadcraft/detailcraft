---
title: O que ainda não está implementado
summary: O que esta versão inicial do DetailCraft ainda não faz, e o que fazer no lugar hoje.
keywords: limites, limitações, faltando, roteiro, não suportado, em breve, planejado, alternativa, pendência
from: 4128e89b
---

O DetailCraft é uma versão inicial. Esta página lista o que ele ainda não faz, para que você possa planejar em torno disso. Nada aqui é uma promessa de data.

## Modelagem

| Ainda não | Em vez disso, hoje |
|---|---|
| Arrastar uma extremidade de uma barra (esticá-la) | Edite {{ui:Início}} ou {{ui:Fim}} em {{ui:Extremidades (x, y, z mm)}} no painel {{ui:Propriedades}} |
| Um filtro de seleção (só vigas, só um perfil) | Arraste uma janela, depois {{key:Shift}}+clique para tirar peças da seleção |
| Criar matriz de uma seleção; girar em torno de um eixo inclinado; espelhar em um plano inclinado | Copie e cole com um deslocamento, ou {{ui:Duplicar}}; girar e espelhar funcionam em planta ([Selecionar por janela, mover, girar, espelhar, alterar várias](topic:select-and-change)) |
| Pontos fora do eixo ao clicar | Insira no eixo, depois digite as coordenadas das extremidades |
| Elevações ao longo de linhas de eixo numeradas; vistas salvas; planos de trabalho | Use {{ui:3D}}, ou {{ui:Adicionar por eixo}} |
| Furos desenhados como cortes reais na vista 3D | Os furos aparecem como tampões escuros; eles são reais em todas as exportações |
| Rebaixos arredondados ou angulados, outros cortes e acessórios | Rebaixos quadrados somente em perfis I |
| Furos que você adiciona em cantoneiras e tubos redondos | Furos em cantoneiras vêm somente de [chapas de ligação de contraventamento](topic:brace-gussets) |
| Entrada em unidades imperiais | Digite milímetros (25.4 por polegada) |
| Editar ou remover um perfil personalizado | Adicione um perfil corrigido com um novo nome |

## Escadas

| Ainda não | Em vez disso, hoje |
|---|---|
| Corrimãos, patamares, rodapés, degraus de grade, escadas helicoidais e em L | Somente lances retos; veja [Escadas](topic:stairs) |
| Cortes de extremidade das longarinas contra os pisos | Longarinas com corte reto; corte-as no seu software de fabricação |

## Ligações

O DetailCraft executa seis ligações: uma chapa de ligação de contraventamento (veja [Chapas de ligação de contraventamento](topic:brace-gussets)); uma emenda parafusada entre duas partes de um mesmo perfil I (veja [Emendas](topic:splices)); uma meia-esquadria entre dois perfis I que se encontram em um ângulo, somente cortada ou com chapas de extremidade parafusadas (veja [Juntas em meia-esquadria](topic:mitres)); uma chapa de extremidade parafusada, rente ou estendida, de uma viga I em nível e vertical até a mesa ou a alma de um pilar I; uma chapa de cisalhamento de uma viga (quadrada, esconsa ou inclinada) até a mesa ou a alma de um pilar; e uma chapa de base de pilar com quatro chumbadores.

| Ainda não | Em vez disso, hoje |
|---|---|
| Chapas de extremidade esconsas ou inclinadas | Use [chapas de cisalhamento](topic:shear-tabs), que aceitam vigas esconsas e inclinadas |
| Cantoneiras de fixação; chapas de preenchimento de emendas e emendas entre tamanhos diferentes; chapas de ligação de canto soldadas à viga e ao pilar, chapas de ligação chanfradas | Detalhe-as em outro software, ou adicione chapas e furos manualmente como peças avulsas; veja [Emendas](topic:splices), [Chapas de ligação de contraventamento](topic:brace-gussets) |
| Enrijecedores de base chanfrados ou afunilados; furos de graute; o bolsão da sapata para um dente de cisalhamento | Enrijecedores retangulares; veja [Chapas de base](topic:base-plates) |
| Mísulas; meias-esquadrias soldadas com solda de topo; enrijecedores alinhados com as mesas da outra barra | Uma [meia-esquadria](topic:mitres) com chapas de extremidade e enrijecedores de alma, ou um corte simples de meia-esquadria; adicione outras chapas manualmente como peças avulsas |
| Verificações de projeto das ligações (resistência) | Verifique as ligações com os cálculos do seu engenheiro; o DetailCraft apenas avisa sobre distância à borda e espaçamento |
| Furos alongados | Somente furos redondos |

## Análise

| Ainda não | Em vez disso, hoje |
|---|---|
| Verificações de projeto além de perfis I de aço: tubos, cantoneiras, perfis U, formas soldadas, peças esbeltas ou de classe 4, torção, ligações; concreto: esbeltez por deslocamento lateral, torção, detalhamento sísmico, lajes e paredes | A guia {{ui:Análise}} verifica perfis I de aço segundo AISC 360 ou EN 1993-1-1 ([Verificar barras de aço segundo uma norma de projeto](topic:design-checks)); o restante ela deixa marcado como "não verificado"; um engenheiro revisa tudo |
| Análise de flambagem, vibração | A segunda ordem é somente P-Delta (elástica); sem análise de flambagem (modal, espectro de resposta, histórico no tempo e pushover estão na guia Análise) |
| Verificações de projeto revisadas por um engenheiro | Até lá, são apenas um auxílio: verifique duas ou três barras à mão ou no software do seu engenheiro antes de confiar nelas |
| Cargas de piso, vento e neve geradas automaticamente a partir de áreas | Aplique as cargas nas barras manualmente, em kN/m ou kN |
| Deslocamentos de barras, juntas excêntricas, contraventamentos somente à tração, chapas e sapatas no pórtico | As barras são analisadas em suas linhas de trabalho; os contraventamentos resistem à tração e à compressão |

## Armadura

| Ainda não | Em vez disso, hoje |
|---|---|
| Pilares redondos, espirais, vigas inclinadas ou curvas, lajes que não sejam retangulares, paredes que não sejam retas | Vigas, pilares, lajes e paredes retangulares ([Detalhar concreto armado](topic:reinforced-concrete)) |
| Barras dobradas para uma emenda por transpasse, emendas escalonadas, emendas posicionadas onde você escolher | Emendas por transpasse em passos iguais, todas as barras emendadas em uma mesma seção (ACI Classe B, EN α6 = 1.5) |
| Barras de canto em aberturas, armadura de punção, detalhamento sísmico (ACI 318-19, capítulo 18) | Barras de reforço de cada lado de uma abertura; verifique o restante por conta própria |
| Ler os arquivos próprios de um programa de projeto estrutural | Exporte IFC dele: seus IfcReinforcingBar entram como barras ([Barras de um arquivo IFC](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Códigos de forma além de reta, uma dobra e U; tipos ACI 315 para barras retas e com um gancho | As três formas são impressas como BS 8666 00, 11, 21 ou ACI Tipo 2; veja [Referência de armadura](topic:rebar-reference) |
| Barras métricas além de BS 4449 H8–H40 (ex.: CSA 10M–35M) | Nomes ASTM soft-metric #10–#36, ou barras BS |

## Desenhos e exportações

| Ainda não | Em vez disso, hoje |
|---|---|
| Folhas em retrato, A0, e folhas de tamanho próprio; vistas de arranjo geral em eixos esconsos | Folhas em paisagem A4 a A1 e ANSI B a D ([Desenhos de arranjo geral e de montagem](topic:drawings)); ajuste a escala do PDF para imprimir em outro tamanho |
| Símbolos de solda em desenhos de fabricação de peças individuais; símbolos que não sejam de filete | Os desenhos de montagem trazem símbolos de solda de filete; o desenho de fabricação informa a solda como texto |
| Editar um desenho no aplicativo | Altere o modelo e gere o desenho de novo; marque o PDF em um aplicativo de PDF, como o MarkupCraft |
| Desenhos em DWG com objetos de cota, ou o modelo em tamanho real no espaço modelo com as folhas como layouts | Cada folha é um DWG ou DXF em tamanho real do papel, com cotas como linhas e números ([Desenhos de arranjo geral e de montagem](topic:drawings#download)) |
| Furos NC em tubos redondos, rebaixos em cantoneiras e tubos redondos nos arquivos NC | Não são gravados; veja [Campos do arquivo NC](topic:nc1-fields) |
| Chanfros, marcações e contornos internos nos arquivos NC | Nenhum hoje |
| Furos de parafuso, parafusos, soldas e sapatas na exportação USD | Estão nas saídas IFC, NC e LM; veja [Exportar o modelo de aço como USD](topic:usd) |
| Trazer ligações, sapatas, furos alongados ou retangulares e furos em tubos redondos de um arquivo IFC | {{ui:Importar IFC}} traz vigas, pilares, barras, chapas, eixos, níveis, furos redondos, rebaixos, parafusos e barras de armadura, e seu relatório lista o que deixou de fora |
| Layouts de relatório personalizados | Os três arquivos CSV |

## Painéis

| Ainda não | Em vez disso, hoje |
|---|---|
| Mover os relatórios na parte inferior ({{ui:Problemas}}, {{ui:Lista de materiais}}, {{ui:Tabela de dobramento}}) | Somente os painéis {{ui:Modelo}} e {{ui:Propriedades}} podem ser movidos. Veja [Organizar os painéis](common:arrange-panels) |

## Trabalho em equipe e salvamento

| Ainda não | Em vez disso, hoje |
|---|---|
| Salvamento na nuvem e sincronização entre computadores | Salve arquivos `.detailcraft` e compartilhe-os como qualquer arquivo. O salvamento na nuvem ainda não está disponível |
| Cursores de outras pessoas e rótulos "está editando" em uma sessão Live TeamWork; eixos, níveis e fases mesclados item a item | As edições ainda são mescladas (eixos, níveis e fases vão inteiros, a alteração mais recente prevalece); veja [Detalhar uma estrutura em conjunto, ao vivo](topic:work-live) |
| Links de convite para uma sessão Live TeamWork pela internet | Entre com um código curto na mesma rede |

## Plataformas

- O DetailCraft é feito para uma tela de desktop, notebook ou tablet. Ele também funciona em celular: o modelo ocupa a tela, e os painéis e relatórios abrem como folhas a partir de uma barra na parte inferior, mas há pouco espaço para os painéis.
- O uso offline exige que o DetailCraft tenha sido salvo para uso offline antes, com {{ui:Salvar para uso off-line}} na barra do aplicativo; quando ela mostrar {{ui:Pronto para uso off-line}}, tudo nesta versão funciona sem conexão. Veja [Trabalhar offline](common:offline).

Se alguma dessas lacunas bloquear seu trabalho, conte-nos pela [página de suporte](https://getcadcraft.com/support); isso nos ajuda a decidir o que construir em seguida.

---
title: Configurações do DetailCraft
summary: Escolha se as novas barras começam como perfis dos EUA ou europeus, defina a distância que Duplicar move uma cópia, escolha se as cópias levam suas ligações e mostre ou oculte parafusos na vista 3D.
keywords: configurações, preferências, tamanho da folha, tamanho do papel, desenhos, opções, aço, aisc, en, europeu, perfis dos eua, perfis métricos, perfil padrão, grau, s355, a992, deslocamento de duplicação, deslocamento de colagem, copiar ligações, parafusos, chumbadores, ocultar parafusos, redefinir, pesquisar configurações, encontrar uma configuração
from: 78049982
---

Abra {{ui:Configurações}} com a engrenagem na barra do aplicativo ou com {{key:Mod+,}}. A primeira guia, {{ui:DetailCraft}}, reúne as configurações deste aplicativo; {{ui:Geral}} reúne as que todos os aplicativos CadCraft compartilham (tema, barra de ferramentas, painéis). As configurações do DetailCraft existem só no aplicativo: você as altera aqui, elas valem de imediato, e este navegador as lembra. Elas não são salvas no seu arquivo de modelo.

## Novas barras

Quais perfis e graus as ferramentas de posicionamento usam no início:

| Ferramenta | Perfis dos EUA (AISC), A992 | Perfis europeus (EN), S355 |
|---|---|---|
| {{ui:Viga}} | W16x26, A992 | IPE300, S355 |
| {{ui:Pilar}} | W12x50, A992 | HEB200, S355 |
| {{ui:Contraventamento}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Chapa}} | A36 | S355 |

Perfis dos EUA é o início. A escolha europeia usa um HEA160 para os contraventamentos porque o catálogo EN do DetailCraft ainda não tem seções ocas ([Catálogo de perfis](topic:profile-catalog)). Você ainda pode escolher qualquer perfil e grau para a próxima peça no painel {{ui:Propriedades}} enquanto uma ferramenta de posicionamento estiver ativa. As barras que já estão no modelo mantêm o próprio perfil e grau.

## Duplicar e colar

- **Deslocamento (mm)**: x, y e z. {{ui:Duplicar}} ({{key:Mod+D}}) coloca a cópia nesta distância do original, e o formulário {{ui:Colar por deslocamento (mm, a partir do original)}} começa com ele. Ele começa em 6000, 0, 0: um vão de 6 m ao longo dos eixos numerados. Ajuste para o espaçamento dos seus vãos, ou para uma altura de nível em z para copiar um pavimento para cima.
- **Copiar chapas de extremidade e chapas de base com as barras** (ativado no início): uma ligação vai junto com a cópia somente quando todas as barras que ela une forem copiadas. Desmarque para copiar barras e sapatas sem as ligações, por exemplo para testar outra ligação na cópia.

Veja [Copiar, colar e duplicar](topic:copy-paste).

## Vista 3D

**Mostrar parafusos e chumbadores** (ativado no início). Desmarque para ocultá-los na vista e ver os furos e as chapas de uma junta congestionada. Parafusos ocultos não podem ser clicados; clique na chapa para selecionar a ligação. A lista de materiais, os desenhos e todas as exportações ainda incluem todos os parafusos e chumbadores.

## Indicador de canto

O que aparece no canto da vista 3D: **Cubo de vista** (o padrão; canto superior direito — clique em uma face, aresta ou canto para olhar a partir dali, arraste para orbitar, arraste o anel da bússola para girar o modelo), **Ícone de eixos** (um pequeno marcador X, Y, Z no canto inferior esquerdo que gira com a vista: X vermelho, Y verde, Z azul) ou **Nenhum**. Só em {{ui:3D}}; {{ui:Planta}} e {{ui:Elevação}} não mostram nenhum dos dois. Veja [O cubo de vista](topic:view-cube).

## Redefinir

{{ui:Redefinir configurações do DetailCraft}} na parte de baixo da caixa de diálogo devolve estas ao padrão (perfis dos EUA, deslocamento 6000, 0, 0, ligações copiadas, parafusos mostrados), junto com as de {{ui:Geral}}.

## Desenhos

**Tamanho da folha**: os desenhos de folha e os desenhos de fabricação são feitos em paisagem: A4, A3 (o padrão), A2, A1, ANSI B, ANSI C ou ANSI D. As janelas {{ui:Desenhos}} e de desenho de fabricação têm a mesma lista. Veja [Desenhos de disposição geral e de montagem](topic:drawings).

## Armadura

- **Nomes de barras ASTM**: de #3 a #11, ou as designações métricas convertidas #10 a #36 para as mesmas barras.
- **Códigos de forma da tabela de dobramento**: os S, L, U do DetailCraft; os tipos da ACI 315; ou os códigos de forma da BS 8666. Veja [Referência de armadura](topic:rebar-reference).

## Arrastar para selecionar

**Retângulo** (como antes) ou **Laço**: uma linha à mão livre, com {{key:Space}} alternando entre dentro, cruzamento e cerca enquanto você arrasta. Veja [Selecionar com uma janela](topic:select-and-change#select-with-a-window).

## Pesquisar nas configurações

Digite na caixa **Pesquisar configurações**, no topo de {{ui:Configurações}} (ou pressione {{key:Ctrl+F}} com Configurações aberto), para encontrar uma configuração sem saber em qual guia ou seção ela está. A pesquisa examina o nome da configuração, o texto de ajuda dela e o nome da seção em que ela está, nas duas guias. Cada palavra digitada reduz a lista; uma seção cujo próprio nome combina mostra tudo o que há nela. Enquanto você pesquisa, a lista de seções sai do caminho e cada resultado aparece em sequência, com as partes recolhidas que contêm um resultado abertas. Se nada combinar, Configurações mostra "Nenhuma configuração corresponde". Pressione {{key:Esc}} para limpar a caixa (pressione de novo para fechar Configurações), ou escolha uma guia para voltar à exibição normal.

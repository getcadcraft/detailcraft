---
title: Abrir, salvar e exportar arquivos
summary: O arquivo de modelo do DetailCraft, cada exportação que ele grava, onde os arquivos são salvos e o que muda conforme o navegador e a conexão.
keywords: abrir, salvar, exportar, baixar, arquivo, json, ifc, nc1, dstv, csv, pdf, zip, formatos, importar
from: f3d41ad6
---

O DetailCraft tem um arquivo próprio, o modelo, e cinco exportações. Todo salvamento e toda exportação é um download. Nada é enviado, e nada fica armazenado em um servidor.

## O arquivo do modelo

{{ui:Fechar}} no grupo {{ui:Arquivo}} fecha o modelo aberto, perguntando antes quando há alterações não salvas; um novo modelo (eixos 1–3 × A–B, dois níveis) ocupa o lugar dele.

Um modelo do DetailCraft é salvo como `<name>.detailcraft` (versões anteriores salvavam `<name>.detailcraft.json`; esses arquivos abrem do mesmo jeito e contêm a mesma coisa), em que `<name>` é o nome do modelo no painel {{ui:Modelo}}. Ele contém os eixos, os níveis, as barras (com seus furos e rebaixos), as ligações e as configurações delas, as sapatas e os seus perfis personalizados.

Peças, marcas, parafusos, soldas e barras de armadura não são armazenados: o DetailCraft os recalcula a partir do modelo toda vez que ele é aberto. Por isso um arquivo de modelo é pequeno.

### Salvar

1. Digite um nome no campo {{ui:Nome}} na parte superior do painel {{ui:Modelo}}.
2. Escolha {{ui:Salvar}} no grupo {{ui:Arquivo}}, ou pressione {{key:Mod+S}}.
3. O navegador baixa `<name>.detailcraft`. A barra de status mostra "Salvo … (baixado)", e o ponto no início do título da guia do navegador desaparece.

Cada salvamento é um novo download. O navegador não sobrescreve o arquivo que você abriu; conforme as configurações dele, acrescenta um número ao nome, como `Frame (1).detailcraft`, ou pergunta onde salvar. Mantenha suas próprias versões renomeando os downloads.

:::chromium
O Chrome e o Edge salvam na pasta Downloads, a menos que **Perguntar onde salvar cada arquivo antes de fazer o download** esteja ativado nas configurações de download do navegador. Ative se quiser escolher uma pasta e um nome de arquivo a cada vez.
:::

:::firefox
O Firefox salva na pasta Downloads, ou pergunta a cada vez se **Sempre perguntar onde salvar arquivos** estiver ativado nas configurações dele.
:::

:::safari
O Safari salva na pasta Downloads. Para mudar a pasta, abra **Safari, Configurações, Geral, Local de download de arquivos**.
:::

### Abrir

1. Escolha {{ui:Abrir}} no grupo {{ui:Arquivo}}, ou pressione {{key:Mod+O}}.
2. Selecione um arquivo `.detailcraft` (ou um `.detailcraft.json` mais antigo).

Ou arraste o arquivo do {{pick:mac=Finder|windows=Explorador de Arquivos|linux=seu gerenciador de arquivos}} e solte-o na vista. Enquanto você arrasta, a vista mostra "Solte um modelo do DetailCraft para abri-lo".

Se o modelo aberto tiver alterações não salvas, o DetailCraft pergunta antes: {{ui:Cancelar}}, {{ui:Descartar alterações}} ou {{ui:Salvar primeiro}}.

O DetailCraft verifica cada campo de um arquivo antes de usá-lo. O que não pode ser usado é deixado de fora, e a barra de status informa o que foi, por exemplo "2 barras não eram válidas e foram deixadas de fora." Um modelo salvo por um DetailCraft mais novo é recusado com uma mensagem, em vez de ser aberto pela metade.

### O que ele abre

Os próprios arquivos de modelo (`.detailcraft`, ou um `.json` mais antigo, de até 50 MB) e arquivos IFC (`.ifc`, IFC2X3 ou IFC4, de até 200 MB). Um arquivo IFC, aberto ou trazido com {{ui:Importar IFC}}, vira um novo modelo com suas vigas, pilares, barras, chapas, eixos e níveis, com os furos e rebaixos cortados nelas e seus parafusos como parafusos avulsos; um relatório lista o que ficou de fora. Veja [Exportação IFC](topic:ifc-export#import). Ele ainda não abre modelos em DWG, DXF nem de outro programa de detalhamento; ao tentar, aparece "O DetailCraft abre os próprios modelos (.detailcraft, ou um .detailcraft.json mais antigo) e arquivos IFC (.ifc)."

## Trabalho perdido, arquivos recentes, aplicativo de desktop

- Enquanto o modelo tiver alterações não salvas, o DetailCraft mantém uma cópia neste navegador. Se a guia ou o navegador forem fechados antes de você salvar, na próxima vez que abrir o DetailCraft ele pergunta **Recuperar seu trabalho?**: recupere a cópia ou descarte-a. Veja [Recuperar seu trabalho](common:recover).
- Os modelos abertos recentemente aparecem na tela inicial quando o navegador permite que o DetailCraft os abra de novo; clique em um para reabri-lo.
- No aplicativo de desktop, {{ui:Salvar}} grava o modelo de volta no arquivo que você abriu (no navegador ele baixa uma cópia), e dar um duplo clique em um modelo do DetailCraft ou em um arquivo IFC o abre no DetailCraft.

## Exportações

Todas as exportações usam o nome do modelo. Escolha-as no grupo {{ui:Saída}}.

| Botão | Arquivo | O que contém |
|---|---|---|
| {{ui:IFC}} | `<name>.ifc` | IFC4: pavimentos, eixos, cada peça de aço como uma extrusão de perfil com seus furos e rebaixos, montagens, parafusos e chumbadores, sapatas e todas as barras de armadura. Veja [Exportar IFC](topic:ifc-export). |
| {{ui:Arquivos NC}} | `<name> NC.zip` | Um arquivo DSTV `.nc1` por marca de peça. Veja [Enviar arquivos NC para a oficina](topic:nc-export). |
| {{ui:LM}} | `<name> BOM.csv` | Três tabelas em um só arquivo: peças, montagens, e parafusos e chumbadores. Veja [Marcas e lista de materiais](topic:marks-and-bom). |
| {{ui:Dobramento}} | `<name> bending schedule.csv` | Cada posição de barra das sapatas. Veja [Sapatas e armadura](topic:footings-and-rebar). |
| {{ui:Desenho de fabricação}} | `<name> <mark>.pdf` | `<name> Shop drawings.pdf` tem uma folha por marca de peça; {{ui:Baixar PDF}} baixa a folha exibida (A3, salvo se você escolheu outro tamanho). Veja [Fazer desenhos de fabricação](topic:shop-drawings). |
| {{ui:Desenhos}} | `<name> drawings.pdf`, `<name> <sheet>.pdf`; `<name> <sheet>.dwg` ou `.dxf`, vários em `<name> drawings DWG.zip` (ou `DXF.zip`) | As plantas, elevações e desenhos de montagem no tamanho de folha escolhido; DWG e DXF em tamanho real, 1 unidade = 1 mm no papel. Veja [Desenhos de disposição geral e de montagem](topic:drawings). |

### Observações sobre os arquivos CSV

- Eles começam com uma marca de ordem de bytes, para que os programas de planilha leiam corretamente os caracteres acentuados.
- Uma célula que começa com `=`, `+`, `-` ou `@` (e que não seja um número simples) recebe um apóstrofo no início, para que a planilha nunca a execute como fórmula.
- Os comprimentos estão em milímetros e os pesos em quilogramas.

### Observações sobre o PDF

O texto do PDF usa a fonte padrão Helvetica. Caracteres que ela não tem (fora do conjunto da Europa Ocidental) são impressos como "?", e a barra de status informa quantos foram.

## Unidades

O DetailCraft trabalha em milímetros em tudo: eixos, níveis, coordenadas, perfis, furos e todas as exportações. Os nomes dos perfis mantêm sua forma publicada (W12x50 é uma designação dos EUA, mesmo que as dimensões sejam mostradas em mm). Ainda não há entrada em unidades imperiais.

## Online e offline

Abrir, salvar e exportar acontecem todos no seu navegador, então funcionam da mesma forma com ou sem conexão depois que o DetailCraft carregou.

Para usar o DetailCraft sem conexão depois, escolha {{ui:Salvar para uso off-line}} na barra do aplicativo enquanto estiver online. O botão conta ("Salvando 3 de 20") e depois mostra {{ui:Pronto para uso off-line}}. A cópia salva inclui a biblioteca de gráficos 3D (cerca de 2.6 MB) e esta ajuda, então, depois de salva, a vista 3D, todas as exportações e a ajuda funcionam offline. Detalhes, e o que ainda precisa de conexão: [Trabalhar offline](common:offline).

:::offline
Você está offline. Se a barra do aplicativo mostrar {{ui:Pronto para uso off-line}}, abrir, salvar e exportar funcionam normalmente. Se não mostrar, mantenha esta guia aberta, não a recarregue até estar online de novo e salve seu modelo agora.
:::

O salvamento na nuvem ainda não está disponível, e ainda não há versões para desktop. Faça backup dos seus arquivos `.detailcraft` da mesma forma que faz com qualquer outro arquivo de trabalho. Mais em [Onde ficam seus arquivos](common:your-files).

## Trabalho não salvo

O DetailCraft mantém o modelo somente na guia aberta. Se você fechar ou recarregar a guia com alterações não salvas, o navegador pergunta se você quer sair da página; o texto é o do próprio navegador. Salve com frequência usando {{key:Mod+S}}.

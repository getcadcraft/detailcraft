---
title: Exportar IFC para coordenação
summary: Gere um arquivo IFC 4.3 ou IFC4 do modelo inteiro, aço, parafusos, sapatas e armadura, para compartilhar com arquitetos, engenheiros e outros softwares.
keywords: ifc, ifc4, ifc 4.3, ifc4x3, versão do ifc, ifc2x3, bim, exportar, importar, importar ifc, furos, parafusos, parafusos avulsos, aberturas, fixadores, coordenação, troca de modelos, step, openbim, interferência, visualizador
from: 04c2af1a
---

A exportação IFC grava o modelo inteiro como um único arquivo IFC, IFC 4.3 ou IFC4, que softwares BIM e visualizadores IFC podem abrir.

## Exportar

1. Escolha {{ui:IFC}} no grupo {{ui:Saída}}.
2. Escolha a {{ui:Versão do IFC}}: {{ui:IFC 4.3 (ADD2)}} ou {{ui:IFC4 (ADD2 TC1)}}. A última que você escolheu fica destacada.
3. O navegador baixa `<name>.ifc`. Para o IFC4, a barra de status informa o que entrou, por exemplo "IFC4 exportado: 25 peças, 88 fixadores, 7 sapatas, 132 barras."

O IFC 4.3 é escrito primeiro como IFC4 e depois convertido para 4.3, com cada valor verificado contra o esquema 4.3. Nada é deixado de fora sem uma nota: quando a conversão tem algo a dizer, a barra de status mostra quantas notas há e as primeiras.

Se o modelo não tiver peças, sapatas nem barras, a barra de status diz "Nada para exportar ainda."

## O que há no arquivo

| No DetailCraft | No arquivo IFC |
|---|---|
| Cada nível | Um pavimento (IfcBuildingStorey), sob um único projeto, terreno e edifício |
| Eixos | Um IfcGrid com seus eixos e rótulos |
| Pilares, vigas, contraventamentos | IfcColumn, IfcBeam, IfcMember (contraventamento), cada um uma extrusão de uma forma de perfil padrão com suas dimensões reais |
| Chapas, chapas de extremidade, chapas de base | IfcPlate |
| Furos e rebaixos | Aberturas (IfcOpeningElement) cortadas da peça |
| Uma barra e suas chapas soldadas | Uma montagem (IfcElementAssembly) marcada com a marca de montagem |
| Parafusos e chumbadores | IfcMechanicalFastener com diâmetro e comprimento |
| Sapatas | IfcFooting (sapata isolada), com o texto do concreto como seu material |
| Cada barra | IfcReinforcingBar com sua marca de barra, diâmetro, área e comprimento, varrida ao longo do seu eixo real, com arcos reais nas dobras |

A etiqueta de cada peça é a sua marca de peça. Cada elemento também carrega um conjunto de propriedades "DetailCraft" com suas marcas, perfil e peso. Cada elemento fica no pavimento mais alto em ou abaixo do seu ponto mais baixo. Os materiais são agrupados por grau.

## IDs estáveis para novas exportações

O id IFC (GlobalId) de cada elemento é calculado a partir do nome do modelo e do id do próprio elemento no modelo. Exporte o mesmo modelo duas vezes e os ids coincidem, então softwares que comparam versões conseguem dizer o que mudou.

:::warning
Renomear o modelo altera todos os ids. Mantenha o nome do modelo igual entre as emissões de um projeto.
:::

## Verifique

Os arquivos IFC do DetailCraft são lidos de volta por um leitor IFC independente em seu conjunto de testes. Os programas diferem em como leem IFC, então abra o arquivo no software que sua equipe usa antes de confiar nele. O aplicativo BimCraft da CadCraft também abre arquivos IFC.

## Ainda não

- Trazer ligações, sapatas e armadura de um arquivo IFC. {{ui:Importar IFC}} traz vigas, pilares, barras, chapas, eixos, níveis, furos, rebaixos e parafusos, e lista o que deixou de fora.
- Dados analíticos ou de análise estrutural.
- Qualquer coisa além da vista de referência IFC4.

## Importar

{{ui:Importar IFC}} no grupo {{ui:Arquivo}} (ou soltando um arquivo `.ifc` na vista) cria um novo modelo a partir de um arquivo IFC2X3 ou IFC4:

- **Vigas, pilares, barras (contraventamentos) e chapas** cujo corpo é um único perfil extrudado que o DetailCraft conhece, associado ao catálogo ou mantido como perfil personalizado; **eixos** e **níveis** a partir da grade e dos pavimentos do arquivo.
- **Furos:** cada abertura redonda (IfcOpeningElement vazando uma peça que foi importada) perpendicular a uma das faces da peça: a alma ou as mesas de um perfil I ou U, as paredes de um tubo, uma chapa, as abas de uma cantoneira. Um furo que atravessa as duas paredes de um tubo entra uma vez só.
- **Rebaixos:** uma abertura retangular que ocupa toda a largura de um perfil I ou U a partir de uma extremidade, para baixo a partir do topo ou para cima a partir da base.
- **Parafusos:** cada IfcMechanicalFastener ou IfcFastener, com seu diâmetro, comprimento, grau e tipo (parafuso ou chumbador), como um **parafuso avulso**. Os parafusos avulsos aparecem na vista, na lista de materiais e na exportação IFC, e permanecem onde estão quando você move as barras. O painel {{ui:Propriedades}}, sem nada selecionado, os conta e tem {{ui:Remover parafusos avulsos}} para quando você adiciona ligações no lugar.

O relatório lista todo o resto por classe, com o motivo de ter sido deixado de fora: paredes e lajes, sapatas e barras, furos alongados, furos em tubos redondos, ligações (um arquivo IFC traz suas chapas e parafusos, não a regra que as criou).

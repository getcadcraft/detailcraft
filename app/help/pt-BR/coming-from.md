---
title: Vindo de outro software de detalhamento
summary: Como os hábitos de um pacote completo de detalhamento se encaixam no DetailCraft, e as diferenças que pegam detalhistas experientes de surpresa.
keywords: troca, migrar, familiar, fluxo de trabalho, comparação, diferenças, numeração, componentes, catálogo, desenhos, hábitos
from: febdada4
---

Se você faz detalhamento no Tekla Structures, a maior parte do DetailCraft vai parecer familiar: eixos, níveis, perfis de catálogo, peças e montagens, ligações, numeração, arquivos NC, IFC. A escala é bem diferente: o Tekla Structures é um sistema completo de produção, e o DetailCraft é um pequeno aplicativo de navegador, ainda em início, que faz algumas tarefas de ponta a ponta. Esta página mostra onde seus hábitos se mantêm e onde não se mantêm.

:::tip
Se você já está acostumado à faixa de opções do Tekla Structures, escolha o estilo de menu {{ui:Faixa de aço}} em {{ui:Configurações}} › {{ui:DetailCraft}} › {{ui:Menus, teclas e mouse}}: as guias Modelagem, Detalhamento, Editar, Desenhos, Fabricação e Vista, e o botão do meio faz pan. Se você vem do AutoCAD e gosta de digitar comandos, {{ui:Desenho clássico}} adiciona uma linha de comando (BEAM, COLUMN, ENDPLATE, ZOOM …). Veja [Menus, teclas e mouse](topic:menus-keys-and-mouse).
:::

## Mapa rápido

| Você está acostumado a | No DetailCraft |
|---|---|
| Criar eixos com coordenadas em uma caixa de diálogo | {{ui:Eixos}} no painel esquerdo: rótulos e espaçamentos entre as linhas, não coordenadas absolutas. As linhas numeradas correm em uma direção, as linhas com letras na outra |
| Níveis como coordenadas Z dos eixos | Uma lista separada de {{ui:Níveis}}, com nome e cota em cada linha, aplicada com {{ui:Aplicar níveis}} |
| Marcar pontos em qualquer lugar com snaps | Os cliques se encaixam somente nas interseções dos eixos. Pontos fora do eixo são digitados em {{ui:Extremidades (x, y, z mm)}} de uma barra |
| Os comandos de pilar, viga e chapa | {{ui:Pilar}} ({{key:C}}), {{ui:Viga}} ({{key:B}}), {{ui:Contraventamento}} ({{key:R}}), {{ui:Chapa}} ({{key:P}}), {{ui:Sapata}} ({{key:F}}) |
| Caixa de propriedades da peça (duplo clique na peça) | Um clique: o painel {{ui:Propriedades}} à direita está sempre ativo; não há caixa de diálogo nem botão Modificar ou Aplicar |
| Posição no plano, rotação e configurações de profundidade | {{ui:Posição}} (topo do aço, centralizado ou inferior na linha) e {{ui:Rotação (°)}}. Não há deslocamentos horizontais separados |
| O catálogo de perfis | Uma lista fixa de 2,311 bitolas publicadas (AISC W, S, C, L, HSS, Pipe; europeus IPE, HEA, HEB, UPN; UK UB, UC, PFC, EA, UEA, SHS, RHS, CHS e seções tubulares formadas a frio), além de chapas paramétricas e suas próprias seções de {{ui:Perfil personalizado}} |
| Catálogo de materiais | Sete graus em uma lista: A992, A36, A572 Gr 50, A500 Gr C, S235, S275, S355 |
| Aplicar um componente de ligação e sua caixa de diálogo | Selecione a viga e escolha {{ui:Chapas de extremidade}}. As configurações aparecem no painel {{ui:Propriedades}}. Só existem duas ligações (chapa de extremidade à mesa do pilar, chapa de base) |
| Ligação automática, ou copiar uma junta para juntas semelhantes | Selecione uma ligação e escolha {{ui:Aplicar a semelhantes (n)}} |
| Numeração com séries e números iniciais | Sem comando: as marcas se atualizam sozinhas após cada alteração, com prefixos fixos c, b, br, p e C, B, BR, P |
| Caixas de parafusos e furos | Os furos são digitados por face e posição. Os parafusos vêm somente das ligações |
| Ferramentas de corte, ajuste e corte por polígono | Rebaixos (no topo ou na base, em qualquer extremidade) somente em perfis I. Os recuos de corte das ligações são automáticos |
| Relatórios e modelos | Três relatórios fixos em guias na parte inferior, e downloads em CSV |
| Criação de desenhos e lista de desenhos | Um desenho de fabricação por marca de peça, todos gerados de uma vez, visualizados e depois baixados como um único PDF ou folha por folha. Nada é mantido nem editado |
| Exportação de arquivo NC | {{ui:Arquivos NC}}: um arquivo DSTV por marca de peça, somente perfis I e chapas, compactado |
| Exportação IFC | {{ui:IFC}}: IFC4 do modelo inteiro, com armadura |
| Armadura em qualquer peça de concreto | Armadura somente em sapatas isoladas retangulares, com bitolas de barras no padrão americano, malha inferior e barras de espera |
| Modelo salvo em uma pasta de projeto, multiusuário | Um arquivo `.detailcraft` que você baixa. Usuário único, no seu computador |
| Histórico de desfazer | {{key:Mod+Z}} e {{key:Mod+Y}}, até 200 passos, mantidos até você abrir ou iniciar outro modelo |

## Diferenças que pegam as pessoas de surpresa

### As marcas mudam sozinhas

Não existe uma etapa de numeração. As marcas são recalculadas após cada alteração, por isso estão sempre atualizadas, mas também podem ser renumeradas: se você adicionar um pilar, o c3 de ontem pode virar c4. Não há um "histórico de numeração" para manter marcas antigas. Termine o modelo e depois emita a LM, os arquivos NC e os desenhos de fabricação juntos, a partir de um único arquivo salvo.

### O botão do meio do mouse aproxima; não faz pan

Na vista 3D: arrastar com o botão esquerdo gira, arrastar com o direito faz pan, a roda aproxima, e arrastar com o botão do meio também aproxima. Segurar {{key:Shift}} ao arrastar com o botão esquerdo também faz pan. A roda aproxima em direção ao centro da vista, não em direção ao ponteiro. Não há escolha de centro de rotação: o modelo gira em torno do centro da vista. Veja [Navegar na vista 3D](topic:navigate-3d).

### Os pilares ficam voltados para um lado por padrão

Com rotação 0, as mesas de um pilar ficam voltadas na direção dos eixos numerados. Vigas que correm entre eixos com letras se ligam à alma, e chapas de extremidade são recusadas ali ("Vigas que se ligam à alma de um pilar ainda não estão implementadas"). Gire esses pilares 90° antes de adicionar ligações.

### Elevações somente em eixos com letras

{{ui:Elevação}} olha somente ao longo dos eixos com letras. Não há vistas ao longo dos eixos numerados, nem vistas salvas, nem planos de trabalho. Use {{ui:3D}} ou {{ui:Adicionar por eixo}} para pórticos em eixos numerados.

### Seleção, cópia e movimentação

Selecione várias peças com {{key:Shift}}+clique ou {{key:Mod+A}}, depois copie, recorte, cole (em uma interseção de eixos, em um deslocamento digitado, ou no mesmo local) e duplique-as, incluindo as ligações ([Copiar, colar e duplicar](topic:copy-paste)). Não há seleção por janela, filtro de seleção, mover, espelhar ou matriz, e as propriedades são alteradas uma barra por vez no painel {{ui:Propriedades}}.

### Os eixos não arrastam as barras

As barras mantêm suas coordenadas quando você altera o espaçamento dos eixos; nada se move com as linhas dos eixos. Altere os eixos antes de inserir o aço, ou edite depois as coordenadas das extremidades de cada barra.

### As ligações não são dimensionadas

As duas ligações inserem chapas, furos, parafusos e soldas a partir dos números que você informa. Não há verificação de projeto de nenhum tipo, apenas avisos de distância à borda e de espaçamento (da EN 1993-1-8, Tabela 3.3).

### Os furos não são cortados na vista 3D

Os furos aparecem como tampões escuros. Eles são furos reais nos arquivos NC, nos desenhos de fabricação e no arquivo IFC. Os rebaixos são cortados na vista.

### Os pesos são brutos

O peso do aço não desconta furos nem rebaixos, e o peso dos parafusos não está incluído.

### Somente milímetros

Tudo é digitado e mostrado em milímetros, mesmo para perfis AISC. Os nomes dos perfis mantêm sua forma publicada (W12x50, HSS6x6x1/4).

### Não há desenhos para gerenciar

Não há lista de desenhos, nem editor de desenhos, nem desenhos de arranjo geral ou de montagem. Um desenho de fabricação é gerado quando você o solicita e é baixado; para alterá-lo, altere o modelo e gere-o de novo.

### Ele roda em um navegador

Salvar baixa um arquivo. Os atalhos de teclado que o navegador reserva para si não podem ser usados. Seus modelos nunca saem do seu computador: veja [Para onde vão seus arquivos](common:your-files).

## O que continuar fazendo no seu software atual

Hoje o DetailCraft serve para pórticos pequenos, para testar uma ideia, para ensino, ou para produzir arquivos NC e desenhos de fabricação de trabalhos simples com vigas e pilares. Mantenha ligações complexas, desenhos de arranjo geral, desenhos de montagem em obra, projetos multiusuário e tudo o que estiver listado em [O que ainda não está implementado](topic:not-built-yet) no software que você usa hoje.

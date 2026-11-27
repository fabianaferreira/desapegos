# Desapegos

Site simples (GitHub Pages) que lista itens à venda a partir de uma planilha do Google Sheets publicada como CSV.

## Como atualizar
Edite a planilha. O site lê a planilha toda vez que alguém abre a página (o Google pode levar alguns minutos para refletir a mudança).

## Colunas da planilha (a primeira linha é o cabeçalho)
| Coluna | Obrigatória | Exemplo |
|---|---|---|
| Nome | sim | Sofá 3 lugares |
| Preço | não | 850 ou R$ 850,00 |
| Preço original | não | 2500 (aparece riscado) |
| Descrição | não | Texto livre |
| Fotos | não | Um ou mais links, separados por espaço ou vírgula. Links do Google Drive são convertidos automaticamente (o arquivo precisa estar como "Qualquer pessoa com o link"). |
| Pasta de fotos | não | Link de uma pasta do Drive com as fotos do item. O script `apps-script.gs` (menu Desapegos na planilha) preenche a coluna Fotos a partir dela. |
| Status | não | Disponível, Reservado ou Vendido |
| Categoria | não | Móveis (vira filtro no topo) |
| Estado | não | Usado, ótimo estado |
| Medidas | não | 2,10 x 0,90 m |

Qualquer outra coluna que você criar (ex.: Marca, Voltagem, Cor) aparece automaticamente na seção Detalhes da página do produto.

Linhas sem Nome são ignoradas. Itens vendidos vão para o fim da lista.

## Configuração
Tudo em `config.js`: título, link CSV da planilha e WhatsApp para o botão "Tenho interesse".

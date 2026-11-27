/**
 * Desapegos: preenche a coluna "Fotos" a partir da coluna "Pasta de fotos".
 *
 * Em cada linha, cole o link de uma pasta do Google Drive com as fotos do item.
 * O script lista as imagens da pasta (em ordem de nome: 1.jpg, 2.jpg...) e escreve
 * os links na coluna "Fotos", que é a que o site lê.
 * Se a pasta estiver privada, o script a deixa como "Qualquer pessoa com o link: Leitor",
 * senão as fotos não aparecem no site.
 */
const ABA = 'Itens';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Desapegos')
    .addItem('Atualizar fotos agora', 'atualizarFotos')
    .addItem('Atualizar fotos automaticamente (a cada 15 min)', 'ativarAutomatico')
    .addToUi();
}

function norm_(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}

function atualizarFotos() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(ABA) || ss.getSheets()[0];
  const dados = sh.getDataRange().getValues();
  const cab = dados[0].map(norm_);
  const cPasta = cab.findIndex((h) => h.startsWith('pasta'));
  const cFotos = cab.indexOf('fotos');
  if (cPasta < 0 || cFotos < 0) throw new Error('Preciso das colunas "Pasta de fotos" e "Fotos" na primeira linha.');

  let alteradas = 0, erros = 0;
  for (let r = 1; r < dados.length; r++) {
    const url = String(dados[r][cPasta]).trim();
    if (!url) continue;
    const celula = sh.getRange(r + 1, cFotos + 1);
    const m = url.match(/folders\/([\w-]{20,})/) || url.match(/[?&]id=([\w-]{20,})/);
    if (!m) { celula.setNote('O link em "Pasta de fotos" não parece ser de uma pasta do Drive.'); erros++; continue; }
    try {
      const pasta = DriveApp.getFolderById(m[1]);
      if (pasta.getSharingAccess() === DriveApp.Access.PRIVATE) {
        try { pasta.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
      }
      const fotos = [];
      const it = pasta.getFiles();
      while (it.hasNext()) {
        const f = it.next();
        if (f.getMimeType().indexOf('image/') === 0) fotos.push(f);
      }
      fotos.sort((a, b) => a.getName().localeCompare(b.getName(), 'pt-BR', { numeric: true }));
      const links = fotos.map((f) => 'https://drive.google.com/file/d/' + f.getId() + '/view').join(' ');
      if (links !== String(dados[r][cFotos])) { celula.setValue(links); alteradas++; }
      celula.clearNote();
    } catch (e) {
      celula.setNote('Não consegui abrir a pasta: ' + e.message);
      erros++;
    }
  }
  try { ss.toast(alteradas + ' item(ns) atualizado(s)' + (erros ? ', ' + erros + ' com problema (veja a nota na célula)' : '') + '.', 'Desapegos'); } catch (e) {}
}

function ativarAutomatico() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'atualizarFotos')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('atualizarFotos').timeBased().everyMinutes(15).create();
  atualizarFotos();
  SpreadsheetApp.getActive().toast('Pronto! As fotos serão atualizadas sozinhas a cada 15 minutos.', 'Desapegos');
}

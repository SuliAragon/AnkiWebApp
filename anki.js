const anki = (() => {
  const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function normalizeTags(value) {
    return [...new Set(value.split(/[\s,]+/u).filter(Boolean))];
  }

  function textToHtml(value) {
    return value
      .replace(/[&<>"']/g, (character) => htmlEntities[character])
      .replace(/\t/g, '    ')
      .replace(/^ +| {2,}/gm, (spaces) => '&nbsp;'.repeat(spaces.length))
      .replace(/\r\n?|\n/g, '<br>');
  }

  function quoteField(value) {
    return `"${value.replaceAll('"', '""')}"`;
  }

  function deckFilename(name, extension) {
    const title = name.trim() || 'Mi mazo';
    const filename = Array.from(title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-'))
      .slice(0, 60).join('')
      .replace(/^[. ]+|[. ]+$/g, '') || 'mazo';
    return `${filename}.${extension}`;
  }

  function createAnkiExport(name, cards) {
    const deck = name.trim() || 'Mi mazo';
    const headers = [
      '#separator:Tab',
      '#html:true',
      '#tags column:3',
      '#deck column:4',
      '#columns:Pregunta\tRespuesta\tEtiquetas\tMazo',
    ];
    const rows = cards.map((card) => [
      textToHtml(card.front),
      textToHtml(card.back),
      normalizeTags(card.tags).join(' '),
      deck,
    ].map(quoteField).join('\t'));

    return { filename: deckFilename(deck, 'txt'), content: [...headers, ...rows, ''].join('\n') };
  }

  return { createAnkiExport, deckFilename, normalizeTags };
})();

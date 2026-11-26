const createDeckPdf = (() => {
  'use strict';

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 42;
  const pageBottom = 779;
  const cardWidth = pageWidth - 2 * margin;
  const cardPadding = 19;
  const cardHeader = 34;
  const cardBottom = 15;
  const sectionGap = 9;
  const labelHeight = 16;
  const center = pageWidth / 2;
  const colors = { paper: '#FAF9F5', ink: '#141413', clay: '#8E402A', muted: '#655E57', line: '#DED8CF' };
  const emojiFonts = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';
  const serif = `Georgia, "Times New Roman", ${emojiFonts}, serif`;
  const sans = `Arial, "Helvetica Neue", ${emojiFonts}, sans-serif`;
  const fonts = {
    title: `32px ${serif}`,
    question: `19px ${serif}`,
    answer: `15px ${sans}`,
    note: `11px ${sans}`,
    label: `bold 10px ${sans}`,
  };

  function wrapText(context, text, font, width) {
    context.font = font;
    const fits = (value) => context.measureText(value).width <= width;
    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;

    return text.replace(/\t/g, '    ').split(/\r\n?|\n/u).flatMap((paragraph) => {
      const lines = [];
      let line = '';
      for (const token of paragraph.match(/\s*\S+|\s+$/gu) ?? []) {
        if (fits(line + token)) {
          line += token;
          continue;
        }
        if (line) lines.push(line.trimEnd());
        line = line ? token.trimStart() : token;
        if (fits(line)) continue;

        const symbols = segmenter ? Array.from(segmenter.segment(line), (part) => part.segment) : [...line];
        line = '';
        for (const symbol of symbols) {
          if (line && !fits(line + symbol)) {
            lines.push(line.trimEnd());
            line = '';
          }
          line += symbol;
        }
      }
      lines.push(line.trimEnd());
      return lines;
    });
  }

  function encodePage(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((image) => {
        if (image?.type === 'image/jpeg') resolve(image);
        else reject(new Error('No se ha podido preparar una página del PDF.'));
      }, 'image/jpeg', 0.91);
    });
  }

  function assemblePdf(pages, imageWidth, imageHeight) {
    const encoder = new TextEncoder();
    const parts = [];
    const offsets = [0];
    let length = 0;

    function write(value) {
      const chunk = typeof value === 'string' ? encoder.encode(value) : value;
      parts.push(chunk);
      length += chunk.size ?? chunk.byteLength;
    }

    function object(id, ...body) {
      offsets[id] = length;
      write(`${id} 0 obj\n`);
      for (const value of body) write(value);
      write('\nendobj\n');
    }

    write('%PDF-1.4\n%');
    write(new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    const pageIds = pages.map((_, index) => 3 + index * 3);
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`);

    for (const [index, image] of pages.entries()) {
      const id = pageIds[index];
      object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /CardPage ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
      object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.size} >>\nstream\n`, image, '\nendstream');
      const content = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/CardPage Do\nQ\n`;
      object(id + 2, `<< /Length ${encoder.encode(content).byteLength} >>\nstream\n${content}endstream`);
    }

    const xref = length;
    const entries = offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`);
    write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${entries.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  return async function createDeckPdf(name, cards) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(pageWidth * 2.5);
    canvas.height = Math.round(pageHeight * 2.5);
    const context = canvas.getContext('2d', { alpha: false });
    if (!context || !cards.length) throw new Error('El mazo no se puede exportar a PDF.');
    context.scale(canvas.width / pageWidth, canvas.height / pageHeight);
    context.textAlign = 'center';
    context.textBaseline = 'top';

    const pages = [];
    const title = name.trim() || 'Mi mazo';
    const titleLines = wrapText(context, title, fonts.title, cardWidth);
    if (titleLines.length > 2) {
      titleLines.length = 2;
      titleLines[1] = `${titleLines[1].trimEnd()}…`;
    }
    const cardCount = cards.length === 1 ? '1 tarjeta' : `${cards.length} tarjetas`;
    const pageTop = 86 + titleLines.length * 34;
    let y = pageTop;

    function text(value, top, font, color = colors.ink, maxWidth = cardWidth) {
      context.font = font;
      context.fillStyle = color;
      context.fillText(value, center, top, maxWidth);
    }

    function beginPage() {
      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, pageWidth, pageHeight);
      titleLines.forEach((line, index) => text(line, 42 + index * 34, fonts.title));
      text(cardCount, pageTop - 34, fonts.note, colors.muted);
      context.fillStyle = colors.line;
      context.fillRect(margin, 795, cardWidth, 0.75);
      text(`Página ${pages.length + 1}`, 806, fonts.note, colors.muted);
      y = pageTop;
    }

    async function nextPage() {
      pages.push(await encodePage(canvas));
      beginPage();
    }

    function section(label, value, font, lineHeight) {
      const lines = wrapText(context, value, font, cardWidth - 2 * cardPadding);
      return { label, font, lineHeight, lines, offset: 0 };
    }

    function cardChunk(sections, number, continued) {
      const blocks = [];
      let lineTop = y + cardHeader;
      while (sections.length) {
        const current = sections[0];
        const available = Math.floor((pageBottom - lineTop - labelHeight - cardBottom) / current.lineHeight);
        if (available < 1) break;
        const lines = current.lines.slice(current.offset, current.offset + available);
        const label = current.offset ? `${current.label} (continuación)` : current.label;
        blocks.push({ top: lineTop, font: current.font, lineHeight: current.lineHeight, label, lines });
        lineTop += labelHeight + lines.length * current.lineHeight + sectionGap;
        current.offset += lines.length;
        if (current.offset < current.lines.length) break;
        sections.shift();
      }

      const bottom = lineTop - sectionGap + cardBottom;
      context.fillStyle = colors.paper;
      context.fillRect(margin, y, cardWidth, bottom - y);
      context.strokeStyle = colors.line;
      context.lineWidth = 0.75;
      context.strokeRect(margin, y, cardWidth, bottom - y);
      text(`Tarjeta ${number}${continued ? ' · continuación' : ''}`, y + 12, fonts.note, colors.muted);
      for (const block of blocks) {
        text(block.label, block.top, fonts.label, colors.clay);
        block.lines.forEach((line, index) => {
          text(line, block.top + labelHeight + index * block.lineHeight, block.font, colors.ink, cardWidth - 2 * cardPadding);
        });
      }
      y = bottom + 12;
    }

    beginPage();
    for (const [index, card] of cards.entries()) {
      const sections = [section('Pregunta', card.front, fonts.question, 24), section('Respuesta', card.back, fonts.answer, 21)];
      const tags = anki.normalizeTags(card.tags);
      if (tags.length) sections.push(section('Etiquetas', tags.join(' · '), fonts.note, 15));
      const height = cardHeader + cardBottom - sectionGap + sections.reduce((sum, block) => {
        return sum + labelHeight + sectionGap + block.lineHeight * block.lines.length;
      }, 0);

      if (y > pageTop && y + height > pageBottom) await nextPage();
      cardChunk(sections, index + 1, false);
      while (sections.length) {
        await nextPage();
        cardChunk(sections, index + 1, true);
      }
    }
    pages.push(await encodePage(canvas));
    return assemblePdf(pages, canvas.width, canvas.height);
  };
})();

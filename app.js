(() => {
  'use strict';

  const { createAnkiExport, deckFilename, normalizeTags } = anki;

  const storageKey = 'proyecto-anki.mazo.v1';
  const emptyDraft = () => ({ front: '', back: '', tags: '' });
  const element = (id) => document.getElementById(id);

  const form = element('card-form');
  const fields = { front: element('front'), back: element('back'), tags: element('tags') };
  const deckName = element('deck-name');
  const download = element('download-deck');
  const downloadPdf = element('download-pdf');
  const pdfLabel = element('pdf-label');
  const pdfError = element('pdf-error');
  const cardList = element('card-list');
  const loadExample = element('load-example');
  const cancelEdit = element('cancel-edit');
  const showFront = element('show-front');
  const showBack = element('show-back');
  const preview = element('preview-card');
  const previewText = element('preview-text');
  const previewTags = element('preview-tags');
  const storageNote = element('storage-note');
  const deleteDialog = element('delete-dialog');
  const guide = element('guide');

  const examples = [
    { front: '¿Cuántos bits se necesitan para representar un dígito octal?', back: '3 bits. Un dígito octal puede tomar 8 valores (del 0 al 7), y 2³ = 8.', tags: 'tai bases-numéricas' },
    { front: '¿Qué selector CSS identifica un elemento con id="inner"?', back: '#inner. En CSS, # precede a un identificador y . precede a una clase.', tags: 'tai css' },
    { front: '¿Qué filas conserva un LEFT JOIN?', back: 'Todas las filas de la tabla izquierda. Si no hay coincidencia, las columnas de la derecha toman el valor NULL.', tags: 'tai sql' },
  ];

  let storageFailure = false;
  const state = readState();
  let side = 'front';
  let pendingDeletion = null;
  let preparingPdf = false;

  function readState() {
    const initial = { name: 'Mi mazo', cards: [], draft: emptyDraft(), edit: null };
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? { ...initial, ...JSON.parse(saved) } : initial;
    } catch {
      storageFailure = true;
      return initial;
    }
  }

  function renderStorageStatus() {
    storageNote.classList.toggle('is-error', storageFailure);
    storageNote.lastChild.textContent = storageFailure
      ? ' No se ha podido guardar en este navegador'
      : ' Guardado en este navegador';
  }

  function saveState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      storageFailure = false;
    } catch {
      storageFailure = true;
    }
    renderStorageStatus();
  }

  function currentDraft() {
    return state.edit?.draft ?? state.draft;
  }

  function announce(message) {
    element('announcement').textContent = message;
  }

  function createId() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  function renderPreview() {
    const isBack = side === 'back';
    const draft = currentDraft();
    const content = draft[side].trim();
    showFront.setAttribute('aria-pressed', String(!isBack));
    showBack.setAttribute('aria-pressed', String(isBack));
    preview.classList.toggle('is-back', isBack);
    element('preview-label').textContent = isBack ? 'Respuesta' : 'Pregunta';
    previewText.textContent = content || (isBack ? 'Tu respuesta aparecerá aquí.' : 'Tu pregunta aparecerá aquí.');
    previewText.classList.toggle('is-placeholder', !content);
    previewText.classList.toggle('is-long', content.length > 145 || content.split('\n').length > 3);
    previewText.scrollTop = 0;
    previewTags.replaceChildren(...normalizeTags(draft.tags).map((tag) => {
      const item = document.createElement('li');
      item.textContent = tag;
      return item;
    }));
    for (const region of [previewText, previewTags]) {
      region.tabIndex = region.scrollHeight > region.clientHeight ? 0 : -1;
    }
  }

  function showSide(value) {
    side = value;
    renderPreview();
  }

  function renderEditor() {
    for (const [key, input] of Object.entries(fields)) {
      input.value = currentDraft()[key];
      input.setCustomValidity('');
    }
    element('editor-title').textContent = state.edit ? 'Editar tarjeta' : 'Nueva tarjeta';
    element('save-label').textContent = state.edit ? 'Guardar cambios' : 'Añadir tarjeta';
    element('save-icon').hidden = Boolean(state.edit);
    cancelEdit.hidden = !state.edit;
    showSide('front');
  }

  function actionButton(text, action, title) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `button button-small button-quiet ${action}-button`;
    button.textContent = text;
    button.dataset.action = action;
    button.setAttribute('aria-label', `${text}: ${title}`);
    return button;
  }

  function createRow(card) {
    const row = document.createElement('li');
    row.className = 'card-row';
    row.classList.toggle('is-editing', state.edit?.id === card.id);
    row.dataset.id = card.id;

    const text = document.createElement('div');
    text.className = 'card-copy';
    const title = document.createElement('h3');
    title.textContent = card.front;
    const answer = document.createElement('p');
    answer.textContent = card.back;
    text.append(title, answer);
    if (card.tags) {
      const tags = document.createElement('p');
      tags.className = 'row-tags';
      tags.textContent = normalizeTags(card.tags).join(' · ');
      text.append(tags);
    }

    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const editButton = actionButton('Editar', 'edit', card.front);
    editButton.hidden = Boolean(state.edit && state.edit.id !== card.id);
    actions.append(editButton, actionButton('Eliminar', 'delete', card.front));
    row.append(text, actions);
    return row;
  }

  function renderDeck() {
    const count = state.cards.length;
    element('card-count').textContent = count === 1 ? '1 tarjeta' : `${count} tarjetas`;
    download.disabled = count === 0;
    downloadPdf.disabled = count === 0 || preparingPdf;
    element('empty-state').hidden = count > 0;
    cardList.hidden = count === 0;
    cardList.replaceChildren(...state.cards.map(createRow));
  }

  for (const [key, input] of Object.entries(fields)) {
    input.addEventListener('input', () => {
      currentDraft()[key] = input.value;
      input.setCustomValidity('');
      saveState();
      showSide(key === 'tags' ? side : key);
    });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const draft = currentDraft();
    const front = draft.front.trim();
    const back = draft.back.trim();

    if (!front || !back) {
      const emptyField = front ? 'back' : 'front';
      const label = front ? 'una respuesta' : 'una pregunta';
      fields[emptyField].setCustomValidity(`Escribe ${label}.`);
      fields[emptyField].reportValidity();
      return;
    }

    const tags = normalizeTags(draft.tags).join(' ');
    const editId = state.edit?.id;
    if (editId) {
      state.cards = state.cards.map((card) => card.id === editId ? { id: editId, front, back, tags } : card);
      state.edit = null;
    } else {
      state.cards.push({ id: createId(), front, back, tags });
      state.draft = emptyDraft();
    }
    saveState();
    renderEditor();
    renderDeck();
    fields.front.focus();
    announce(editId ? 'Cambios guardados.' : 'Tarjeta añadida al mazo.');
  });

  form.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.isComposing && !event.repeat) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  cancelEdit.addEventListener('click', () => {
    state.edit = null;
    saveState();
    renderEditor();
    renderDeck();
    fields.front.focus();
    announce('Edición cancelada.');
  });

  deckName.addEventListener('input', () => {
    state.name = deckName.value;
    saveState();
  });

  cardList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const { id } = button.closest('.card-row').dataset;
    const card = state.cards.find((item) => item.id === id);
    if (!card) return;

    if (button.dataset.action === 'edit') {
      if (!state.edit) {
        state.edit = { id, draft: { front: card.front, back: card.back, tags: card.tags } };
        saveState();
        renderEditor();
        renderDeck();
      }
      fields.front.focus();
    } else {
      pendingDeletion = id;
      element('delete-description').textContent = card.front;
      deleteDialog.returnValue = '';
      deleteDialog.showModal();
    }
  });

  deleteDialog.addEventListener('close', () => {
    const id = pendingDeletion;
    pendingDeletion = null;
    if (deleteDialog.returnValue !== 'delete' || !id) return;
    const index = state.cards.findIndex((card) => card.id === id);
    state.cards = state.cards.filter((card) => card.id !== id);
    if (state.edit?.id === id) {
      state.edit = null;
      renderEditor();
    }
    saveState();
    renderDeck();
    if (state.cards.length) {
      const row = cardList.children[Math.min(index, state.cards.length - 1)];
      row.querySelector('.delete-button').focus();
    } else {
      loadExample.focus();
    }
    announce('Tarjeta eliminada.');
  });

  loadExample.addEventListener('click', () => {
    if (state.cards.length) return;
    state.cards = examples.map((card) => ({ ...card, id: createId() }));
    if (!state.name.trim() || state.name === 'Mi mazo') {
      state.name = 'TAI · Ejemplo';
      deckName.value = state.name;
    }
    saveState();
    renderDeck();
    download.focus();
    announce('Se han añadido tres tarjetas de ejemplo.');
  });

  function downloadFile(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    announce(`Descarga iniciada: ${filename}.`);
  }

  download.addEventListener('click', () => {
    if (!state.cards.length) return;
    const { filename, content } = createAnkiExport(state.name, state.cards);
    downloadFile(filename, new Blob([content], { type: 'text/plain;charset=utf-8' }));
  });

  downloadPdf.addEventListener('click', async () => {
    if (!state.cards.length || preparingPdf) return;
    const name = state.name;
    const cards = state.cards.slice();
    preparingPdf = true;
    downloadPdf.disabled = true;
    pdfLabel.textContent = 'Preparando PDF…';
    pdfError.hidden = true;
    announce('Preparando PDF.');

    try {
      downloadFile(deckFilename(name, 'pdf'), await createDeckPdf(name, cards));
    } catch (error) {
      console.error('Error al generar el PDF del mazo.', error);
      pdfError.hidden = false;
    } finally {
      preparingPdf = false;
      downloadPdf.disabled = state.cards.length === 0;
      pdfLabel.textContent = 'Descargar PDF';
    }
  });

  showFront.addEventListener('click', () => showSide('front'));
  showBack.addEventListener('click', () => showSide('back'));
  element('flip-card').addEventListener('click', () => showSide(side === 'front' ? 'back' : 'front'));
  element('open-guide').addEventListener('click', () => guide.showModal());

  deckName.value = state.name;
  renderStorageStatus();
  renderEditor();
  renderDeck();
})();

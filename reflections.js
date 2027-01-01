// reflections.js - the weekly, monthly and yearly reflections on the Homework For Life page.
//
// WHAT: when a week (Sunday to Saturday), a month or a year ends, a card asks you a few questions about the
//       moments you wrote in it: what are you grateful for, what pattern did you notice, does your life feel
//       more meaningful. Finished reflections are listed on the page. You can edit the questions.
// WHY:  a single day's moment is small. Looking back over many of them is where you notice patterns and
//       understand yourself, which is what this app is for.
// HOW:  answers live in their own IndexedDB store ("reflections"), kept apart from scripts and moments, and
//       travel with the backup. Each answer keeps the question text as it was when you answered it, so editing the
//       questions later never changes an old reflection. Only the LATEST finished week, month and year is
//       offered; older ones you never answered are left alone.
// WHEN: homework.js builds this once at startup and calls refresh() whenever the page opens.

import { el, dayKeyOf, dateOfKey, shortDate, longDate, plural } from './hw-util.js';
import { listReflections, saveReflection } from './storage.js';

const KINDS = ['week', 'month', 'year'];
const NAMES = { week: 'Weekly', month: 'Monthly', year: 'Yearly' };
const SAVE_DELAY_MS = 600;
const MAX_QUESTIONS = 10;
const MAX_QUESTION_LENGTH = 200;
const MAX_ANSWER_LENGTH = 10000;

// The first three are the core questions; the rest are extras for each kind of period.
const CORE = [
  'What are you grateful for?',
  "What pattern did you notice that you didn't before?",
  'Does your life feel more meaningful? What makes it so, or not?'
];
export const DEFAULT_QUESTIONS = {
  week: CORE.concat(['Which moment from this week would you turn into a story?']),
  month: CORE.concat(['What did you learn about yourself this month?', 'What do you want to do differently next month?']),
  year: CORE.concat(['What has this year changed in you?', 'What are you leaving behind?', 'Who or what shaped you most this year?'])
};

export function createReflections(api) {
  // api.getMoments(): every moment.  api.baseline(): the first day the feature was used ('2027-01-01').  api.onChange(): called after a reflection is finished or skipped.
  let records = [];                      // reflection records and question sets, straight from the database
  let openDueId = '';                    // the due card that is open for answering
  let openDoneId = '';                   // the finished reflection that is open in the list
  let editorKind = '';                   // which kind's questions are being edited ('' = editor closed)
  let editorDraft = [];
  const work = {};                       // reflections being answered right now, by id
  const timers = {};

  const dueBox = el('div', 'hw-due');
  const listCard = el('section', 'placeholder-card hw-reflections');
  listCard.hidden = true;

  // ---- Reading data ----
  function questionsFor(kind) {
    const stored = records.find(function (r) { return r.id === 'q:' + kind; });
    return stored && Array.isArray(stored.list) && stored.list.length ? stored.list.slice() : DEFAULT_QUESTIONS[kind].slice();
  }

  function reflectionById(id) {
    return records.find(function (r) { return r.id === id && r.type === 'reflection'; }) || null;
  }

  // The most recent period of this kind that has finished.
  function latestPeriod(kind) {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth();
    const d = today.getDate();
    let start;
    let end;
    let key;
    let label;
    if (kind === 'week') {
      start = new Date(y, m, d - today.getDay() - 7);                // last Sunday before this week's Sunday
      end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      key = dayKeyOf(start);
      label = shortDate(key) + ' \u2013 ' + shortDate(dayKeyOf(end));
    } else if (kind === 'month') {
      start = new Date(y, m - 1, 1);
      end = new Date(y, m, 0);
      key = start.getFullYear() + '-' + String(start.getMonth() + 1).padStart(2, '0');
      label = start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    } else {
      start = new Date(y - 1, 0, 1);
      end = new Date(y - 1, 11, 31);
      key = String(y - 1);
      label = key;
    }
    return { kind: kind, key: key, id: 'r:' + kind + ':' + key, start: dayKeyOf(start), end: dayKeyOf(end), label: label };
  }

  function duePeriods() {
    const since = api.baseline();
    return KINDS.map(latestPeriod).filter(function (period) {
      const existing = reflectionById(period.id);
      return period.end >= since && !(existing && (existing.status === 'done' || existing.status === 'skipped'));
    });
  }

  function momentsIn(start, end) {
    return api.getMoments().filter(function (m) { return m.day >= start && m.day <= end; })
      .sort(function (a, b) { return a.day < b.day ? -1 : 1; });
  }

  function periodOf(record) {
    const period = { kind: record.kind, key: record.key, id: record.id, start: record.start, end: record.end };
    period.label = record.kind === 'week' ? shortDate(record.start) + ' \u2013 ' + shortDate(record.end)
      : record.kind === 'month' ? dateOfKey(record.start).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : record.key;
    return period;
  }

  // ---- Saving ----
  function workingCopy(period) {
    if (work[period.id]) { return work[period.id]; }
    const saved = reflectionById(period.id);
    const copy = saved ? JSON.parse(JSON.stringify(saved)) : {
      id: period.id, type: 'reflection', kind: period.kind, key: period.key, start: period.start, end: period.end,
      status: 'draft', answers: questionsFor(period.kind).map(function (q) { return { q: q, a: '' }; }),
      createdAt: Date.now(), updatedAt: Date.now()
    };
    work[period.id] = copy;
    return copy;
  }

  async function persist(copy) {
    copy.updatedAt = Date.now();
    const snapshot = JSON.parse(JSON.stringify(copy));
    const at = records.findIndex(function (r) { return r.id === snapshot.id; });
    if (at >= 0) { records[at] = snapshot; } else { records.push(snapshot); }
    await saveReflection(snapshot);
  }

  function anyText(copy) {
    return copy.answers.some(function (entry) { return entry.a.trim() !== ''; });
  }

  function autosave(copy, statusNode) {
    clearTimeout(timers[copy.id]);
    statusNode.textContent = 'Saving...';
    timers[copy.id] = setTimeout(async function () {
      delete timers[copy.id];
      try {
        if (anyText(copy) || reflectionById(copy.id)) {
          await persist(copy);
          statusNode.textContent = 'Saved';
        } else {
          statusNode.textContent = '';
        }
      } catch (error) {
        console.error('Reflection could not save:', error);
        statusNode.textContent = 'Could not save. Your device storage may be full.';
      }
    }, SAVE_DELAY_MS);
  }

  function flushAll() {
    Object.keys(timers).forEach(function (id) {
      clearTimeout(timers[id]);
      delete timers[id];
      const copy = work[id];
      if (copy && (anyText(copy) || reflectionById(id))) { persist(copy).catch(function (error) { console.error(error); }); }
    });
  }

  // ---- The answer form (used for a due reflection and for editing a finished one) ----
  function buildForm(copy, period) {
    const form = el('div', 'hw-form');
    const moments = momentsIn(period.start, period.end);
    const details = document.createElement('details');
    details.className = 'hw-moments';
    details.append(el('summary', null, 'See the ' + plural(moments.length, 'moment', 'moments') + ' from this period'));
    if (moments.length === 0) {
      details.append(el('p', 'placeholder-note', 'You did not write a moment in this period. You can still reflect.'));
    } else {
      const ul = el('ul', 'hw-moment-list');
      moments.forEach(function (m) {
        const li = el('li');
        li.append(el('strong', null, shortDate(m.day) + ': '), document.createTextNode(m.text.replace(/\s+/g, ' ').slice(0, 220) + (m.text.length > 220 ? '\u2026' : '')));
        ul.appendChild(li);
      });
      details.append(ul);
    }
    form.appendChild(details);
    const status = el('p', 'hw-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    copy.answers.forEach(function (entry, index) {
      const label = el('label', 'hw-question', entry.q);
      const box = document.createElement('textarea');
      box.className = 'hw-box hw-answer';
      box.rows = 3;
      box.maxLength = MAX_ANSWER_LENGTH;
      box.value = entry.a;
      box.dataset.index = String(index);
      box.addEventListener('input', function () { entry.a = box.value; autosave(copy, status); });
      label.appendChild(box);
      form.appendChild(label);
    });
    form.appendChild(status);
    return form;
  }

  // ---- Due cards ----
  function paintDue() {
    dueBox.textContent = '';
    duePeriods().forEach(function (period) {
      const card = el('section', 'placeholder-card hw-due-card');
      card.dataset.kind = period.kind;
      card.append(el('h3', 'placeholder-subtitle', NAMES[period.kind] + ' reflection'));
      const count = momentsIn(period.start, period.end).length;
      card.append(el('p', 'hw-date', period.label), el('p', 'hw-time', period.kind === 'week' ? 'Your week is complete. ' + plural(count, 'moment', 'moments') + '.' : 'This ' + period.kind + ' is complete. ' + plural(count, 'moment', 'moments') + '.'));
      const isOpen = openDueId === period.id;
      const actions = el('div', 'hw-item-actions');
      if (isOpen) {
        const copy = workingCopy(period);
        card.appendChild(buildForm(copy, period));
        const finish = el('button', 'hw-primary', 'Finish reflection');
        finish.type = 'button';
        finish.addEventListener('click', async function () {
          if (!anyText(copy)) { return; }
          clearTimeout(timers[copy.id]);
          delete timers[copy.id];
          copy.status = 'done';
          await persist(copy);
          delete work[copy.id];
          openDueId = '';
          refresh();
          api.onChange();
        });
        const later = el('button', 'hw-secondary', 'Later');
        later.type = 'button';
        later.addEventListener('click', function () { flushAll(); openDueId = ''; paintDue(); });
        actions.append(later, finish);
      } else {
        const started = reflectionById(period.id);
        const open = el('button', 'hw-primary', started ? 'Continue' : 'Reflect');
        open.type = 'button';
        open.addEventListener('click', function () { openDueId = period.id; paintDue(); const first = dueBox.querySelector('.hw-answer'); if (first && !window.matchMedia('(pointer: coarse)').matches) { first.focus(); } });
        const skip = el('button', 'hw-secondary', 'Skip');
        skip.type = 'button';
        skip.addEventListener('click', async function () {
          const copy = workingCopy(period);
          copy.status = 'skipped';
          await persist(copy);
          delete work[copy.id];
          refresh();
          api.onChange();
        });
        actions.append(skip, open);
      }
      card.appendChild(actions);
      dueBox.appendChild(card);
    });
  }

  // ---- The list of finished reflections, and the question editor ----
  function paintList() {
    listCard.textContent = '';
    const head = el('div', 'hw-reflect-head');
    head.append(el('h3', 'placeholder-subtitle', 'Reflections'));
    const edit = el('button', 'hw-secondary', editorKind ? 'Close' : 'Edit questions');
    edit.type = 'button';
    edit.addEventListener('click', function () {
      editorKind = editorKind ? '' : 'week';
      editorDraft = editorKind ? questionsFor('week') : [];
      paintList();
    });
    head.append(edit);
    listCard.appendChild(head);

    if (editorKind) { listCard.appendChild(buildEditor()); }

    const done = records.filter(function (r) { return r.type === 'reflection' && r.status === 'done'; })
      .sort(function (a, b) { return a.end < b.end ? 1 : a.end > b.end ? -1 : 0; });
    if (done.length === 0) {
      listCard.append(el('p', 'placeholder-note', 'Finished reflections will appear here.'));
    }
    const ul = el('ul', 'hw-list');
    done.forEach(function (record) {
      const period = periodOf(record);
      const item = el('li', 'hw-item');
      const isOpen = openDoneId === record.id;
      const headBtn = el('button', 'hw-item-head');
      headBtn.type = 'button';
      headBtn.setAttribute('aria-expanded', String(isOpen));
      headBtn.append(el('span', 'hw-item-date', NAMES[record.kind] + ' \u00b7 ' + period.label), el('span', 'hw-item-time', shortDate(dayKeyOf(new Date(record.updatedAt)))));
      headBtn.addEventListener('click', function () { flushAll(); openDoneId = isOpen ? '' : record.id; paintList(); });
      item.appendChild(headBtn);
      if (isOpen) {
        item.appendChild(buildForm(workingCopy(period), period));
      } else {
        const first = record.answers.find(function (e) { return e.a.trim() !== ''; });
        if (first) { item.appendChild(el('p', 'hw-snippet', first.a.replace(/\s+/g, ' ').slice(0, 140))); }
      }
      ul.appendChild(item);
    });
    listCard.appendChild(ul);
  }

  function buildEditor() {
    const box = el('div', 'hw-editor');
    const tabs = el('div', 'hw-editor-tabs');
    KINDS.forEach(function (kind) {
      const tab = el('button', 'hw-secondary' + (kind === editorKind ? ' is-on' : ''), NAMES[kind]);
      tab.type = 'button';
      tab.setAttribute('aria-pressed', String(kind === editorKind));
      tab.addEventListener('click', function () { editorKind = kind; editorDraft = questionsFor(kind); paintList(); });
      tabs.appendChild(tab);
    });
    box.append(tabs, el('p', 'placeholder-note', 'These are the questions you are asked at the end of each ' + editorKind + '. Changing them never changes reflections you already wrote.'));
    const rows = el('div', 'hw-editor-rows');
    editorDraft.forEach(function (text, index) {
      const row = el('div', 'hw-editor-row');
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'hw-search';
      input.maxLength = MAX_QUESTION_LENGTH;
      input.value = text;
      input.setAttribute('aria-label', 'Question ' + (index + 1));
      input.addEventListener('input', function () { editorDraft[index] = input.value; });
      const remove = el('button', 'hw-secondary', 'Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Remove question ' + (index + 1));
      remove.addEventListener('click', function () { editorDraft.splice(index, 1); paintList(); });
      row.append(input, remove);
      rows.appendChild(row);
    });
    const message = el('p', 'hw-status');
    message.setAttribute('role', 'status');
    const add = el('button', 'hw-secondary', 'Add a question');
    add.type = 'button';
    add.addEventListener('click', function () {
      if (editorDraft.length >= MAX_QUESTIONS) { message.textContent = 'You can have up to ' + MAX_QUESTIONS + ' questions.'; return; }
      editorDraft.push('');
      paintList();
      const inputs = listCard.querySelectorAll('.hw-editor-row input');
      if (inputs.length) { inputs[inputs.length - 1].focus(); }
    });
    const reset = el('button', 'hw-secondary', 'Reset to the originals');
    reset.type = 'button';
    reset.addEventListener('click', function () { editorDraft = DEFAULT_QUESTIONS[editorKind].slice(); paintList(); });
    const save = el('button', 'hw-primary', 'Save questions');
    save.type = 'button';
    save.addEventListener('click', async function () {
      const cleaned = editorDraft.map(function (q) { return q.trim(); }).filter(function (q) { return q !== ''; }).slice(0, MAX_QUESTIONS);
      if (cleaned.length === 0) { message.textContent = 'Keep at least one question.'; return; }
      const record = { id: 'q:' + editorKind, type: 'questions', kind: editorKind, list: cleaned, updatedAt: Date.now() };
      try {
        await saveReflection(record);
        const at = records.findIndex(function (r) { return r.id === record.id; });
        if (at >= 0) { records[at] = record; } else { records.push(record); }
        editorDraft = cleaned.slice();
        message.textContent = 'Saved. The new questions start with your next reflection.';
      } catch (error) {
        console.error('Questions could not save:', error);
        message.textContent = 'Could not save.';
      }
    });
    const actions = el('div', 'hw-item-actions');
    actions.append(add, reset, save);
    box.append(rows, actions, message);
    return box;
  }

  // ---- Public ----
  async function refresh() {
    try {
      records = await listReflections();
    } catch (error) {
      console.error('Reflections could not be read:', error);
      records = [];
    }
    listCard.hidden = false;
    paintDue();
    paintList();
  }

  return {
    dueBox: dueBox,
    listCard: listCard,
    refresh: refresh,
    flush: flushAll,
    dueCount: function () { return duePeriods().length; }
  };
}
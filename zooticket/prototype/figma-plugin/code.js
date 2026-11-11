// ZooTicket — каркасный (wireframe) кликабельный прототип покупки билета.
// 6 экранов: 01, 02, 03, 04, 05 и модалка M. Связи прописаны жёстко, с await и try/catch.
// ВАЖНО: ручной режим оверлея (overlayPosition) НЕ выставляется — это вызывает "object is not extensible".

const PAGE_NAME = 'ZooTicket Prototype';

const C = {
  ink:     { r: 0.12, g: 0.12, b: 0.12 },
  muted:   { r: 0.42, g: 0.42, b: 0.42 },
  line:    { r: 0.74, g: 0.74, b: 0.74 },
  surface: { r: 0.96, g: 0.96, b: 0.96 },
  white:   { r: 1,   g: 1,   b: 1   },
  ok:      { r: 0.06, g: 0.60, b: 0.30 },
  okSoft:  { r: 0.91, g: 0.97, b: 0.93 },
  error:   { r: 0.82, g: 0.14, b: 0.14 }
};

const solid = (c, opacity) =>
  opacity === undefined ? [{ type: 'SOLID', color: c }] : [{ type: 'SOLID', color: c, opacity }];

const SCREEN_W = 1440;
const SCREEN_H = 900;
const GAP_X = 1600;

const SLOTS = [
  { time: '10:00', left: 'осталось 24 билета' },
  { time: '11:30', left: 'осталось 12 билетов' },
  { time: '13:00', left: 'осталось 8 билетов' },
  { time: '15:00', left: 'осталось 3 билета' },
  { time: '16:30', left: 'мест нет', soldOut: true },
  { time: '18:00', left: 'осталось 16 билетов' }
];

let FONT = { regular: 'Regular', semibold: 'Semi Bold', bold: 'Bold' };

async function loadFonts() {
  const all = await figma.listAvailableFontsAsync();
  const styles = all.filter(f => f.fontName.family === 'Inter').map(f => f.fontName.style);
  const pick = (candidates, fallback) => candidates.filter(s => styles.indexOf(s) !== -1)[0] || fallback;
  FONT.regular = pick(['Regular'], 'Regular');
  FONT.semibold = pick(['Semi Bold', 'Semibold', 'Bold', 'Medium'], FONT.regular);
  FONT.bold = pick(['Bold', 'Semi Bold', 'Medium'], FONT.semibold);
  await figma.loadFontAsync({ family: 'Inter', style: FONT.regular });
  await figma.loadFontAsync({ family: 'Inter', style: FONT.semibold });
  await figma.loadFontAsync({ family: 'Inter', style: FONT.bold });
}

// ---------------------------------------------------------------- примитивы

function rect(parent, name, x, y, w, h, opts) {
  opts = opts || {};
  const n = figma.createRectangle();
  n.name = name;
  n.resize(w, h);
  n.x = x;
  n.y = y;
  n.fills = opts.fill ? solid(opts.fill, opts.fillOpacity) : [];
  if (opts.stroke) {
    n.strokes = solid(opts.stroke);
    n.strokeWeight = opts.weight || 1;
    if (opts.dash) n.dashPattern = opts.dash;
  }
  if (opts.radius) n.cornerRadius = opts.radius;
  parent.appendChild(n);
  return n;
}

function panel(parent, name, x, y, w, h, opts) {
  opts = opts || {};
  const n = figma.createFrame();
  n.name = name;
  n.resize(w, h);
  n.x = x;
  n.y = y;
  n.fills = opts.fill ? solid(opts.fill, opts.fillOpacity) : [];
  if (opts.stroke) {
    n.strokes = solid(opts.stroke);
    n.strokeWeight = opts.weight || 1;
    if (opts.dash) n.dashPattern = opts.dash;
  }
  if (opts.radius) n.cornerRadius = opts.radius;
  parent.appendChild(n);
  return n;
}

function txt(parent, chars, x, y, opts) {
  opts = opts || {};
  const weight = opts.weight === 'bold' ? FONT.bold
    : opts.weight === 'semibold' ? FONT.semibold
    : FONT.regular;
  const n = figma.createText();
  n.fontName = { family: 'Inter', style: weight };
  n.fontSize = opts.size || 16;
  n.characters = chars;
  n.fills = solid(opts.color || C.ink);
  parent.appendChild(n);
  n.x = x;
  n.y = y;
  if (opts.w) {
    n.textAutoResize = 'HEIGHT';
    n.resize(opts.w, n.height);
  }
  return n;
}

// Карточка: белая, серая обводка 1px, скругление 4.
function addCard(parent, x, y, w, h, name) {
  const c = figma.createFrame();
  if (name) c.name = name;
  c.x = x;
  c.y = y;
  c.resize(w, h);
  c.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  c.strokes = [{ type: 'SOLID', color: { r: 0.74, g: 0.74, b: 0.74 } }]; // #BDBDBD
  c.strokeWeight = 1;
  c.cornerRadius = 4;
  parent.appendChild(c);
  return c;
}

// Основная кнопка: тёмный фон #1F1F1F, белый текст. Возвращает САМУ кнопку.
function addPrimaryButton(parent, text, x, y, w = 240) {
  const btn = figma.createFrame();
  btn.name = `button/${text}`;
  btn.x = x;
  btn.y = y;
  btn.resize(w, 48);
  btn.fills = [{ type: 'SOLID', color: { r: 0.12, g: 0.12, b: 0.12 } }]; // тёмный #1F1F1F
  btn.cornerRadius = 4;
  parent.appendChild(btn);

  const label = figma.createText();
  label.fontName = { family: 'Inter', style: FONT.semibold };
  label.characters = text;
  label.fontSize = 16;
  label.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]; // белый текст
  label.x = Math.round((w - label.width) / 2);
  label.y = Math.round((48 - label.height) / 2);
  btn.appendChild(label);
  return btn;
}

// Второстепенная кнопка: белая, обводка 1px, тёмный текст.
function addSecondaryButton(parent, text, x, y, w = 240) {
  const btn = figma.createFrame();
  btn.name = `button/${text}`;
  btn.x = x;
  btn.y = y;
  btn.resize(w, 48);
  btn.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  btn.strokes = [{ type: 'SOLID', color: { r: 0.74, g: 0.74, b: 0.74 } }];
  btn.strokeWeight = 1;
  btn.cornerRadius = 4;
  parent.appendChild(btn);

  const label = figma.createText();
  label.fontName = { family: 'Inter', style: FONT.semibold };
  label.characters = text;
  label.fontSize = 16;
  label.fills = [{ type: 'SOLID', color: { r: 0.12, g: 0.12, b: 0.12 } }];
  label.x = Math.round((w - label.width) / 2);
  label.y = Math.round((48 - label.height) / 2);
  btn.appendChild(label);
  return btn;
}

// Совместимость со старыми вызовами: card(parent, name, x, y, w, h).
function card(parent, name, x, y, w, h) {
  return addCard(parent, x, y, w, h, name);
}

// Совместимость со старыми вызовами: button(parent, label, x, y, w, primary).
function button(parent, label, x, y, w, primary) {
  return primary
    ? addPrimaryButton(parent, label, x, y, w)
    : addSecondaryButton(parent, label, x, y, w);
}

// Квадратик счётчика 40×40 (не кликается — каркас), символ по центру.
function counterButton(parent, name, glyph, x, y) {
  const f = figma.createFrame();
  f.name = name;
  f.x = x;
  f.y = y;
  f.resize(40, 40);
  f.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  f.strokes = [{ type: 'SOLID', color: { r: 0.74, g: 0.74, b: 0.74 } }];
  f.strokeWeight = 1;
  f.cornerRadius = 4;
  parent.appendChild(f);
  const t = figma.createText();
  t.fontName = { family: 'Inter', style: FONT.regular };
  t.characters = glyph;
  t.fontSize = 18;
  t.fills = [{ type: 'SOLID', color: { r: 0.42, g: 0.42, b: 0.42 } }];
  f.appendChild(t);
  t.x = Math.round((40 - t.width) / 2);
  t.y = Math.round((40 - t.height) / 2);
  return f;
}

// Возвращает слой 'link/...' (кликабельная текстовая ссылка).
function textLink(parent, label, x, y, opts) {
  opts = opts || {};
  const h = opts.h || 32;
  const f = figma.createFrame();
  f.name = 'link/' + label;
  f.resize(opts.w || 360, h);
  f.x = x;
  f.y = y;
  f.fills = [];
  f.clipsContent = false;
  parent.appendChild(f);
  const t = txt(f, label, 0, 0, {
    size: opts.size || 14,
    color: opts.color || C.muted
  });
  try { t.textDecoration = 'UNDERLINE'; } catch (e) {} // ссылки подчёркнуты
  t.y = Math.round((h - t.height) / 2);
  return f;
}

function input(parent, label, placeholder, x, y, w) {
  txt(parent, label, x, y, { size: 12, color: C.muted });
  const f = figma.createFrame();
  f.name = 'input/' + label;
  f.resize(w, 44);
  f.x = x;
  f.y = y + 20;
  f.fills = solid(C.white);
  f.strokes = solid(C.line);
  f.strokeWeight = 1;
  f.cornerRadius = 4;
  parent.appendChild(f);
  const t = txt(f, placeholder, 12, 0, { size: 14, color: C.muted });
  t.y = Math.round((44 - t.height) / 2);
  return f;
}

function checkbox(parent, label, x, y, w, checked) {
  const f = panel(parent, 'checkbox/' + label, x, y, w || 360, 24, {});
  rect(f, 'box', 0, 3, 18, 18, {
    fill: checked ? C.ink : C.white,
    stroke: checked ? C.ink : C.line,
    weight: 1,
    radius: 2
  });
  if (checked) {
    const mark = txt(f, '✓', 3, 1, { size: 12, weight: 'bold', color: C.white });
    mark.x = Math.round((18 - mark.width) / 2);
  }
  txt(f, label, 28, 0, { size: 14, w: (w || 360) - 28 });
  return f;
}

function radio(parent, label, x, y, on) {
  const c = figma.createEllipse();
  c.name = 'radio/' + label;
  c.resize(18, 18);
  c.x = x;
  c.y = y;
  c.fills = solid(on ? C.ink : C.white);
  c.strokes = solid(on ? C.ink : C.line);
  c.strokeWeight = 1;
  parent.appendChild(c);
  txt(parent, label, x + 28, y + 1, { size: 14 });
}

// ------------------------------------------------------------------- экраны

function screen(index, title, pos) {
  const name = (index < 10 ? '0' + index : String(index)) + ' — ' + title;
  const f = figma.createFrame();
  f.name = name;
  f.resize(SCREEN_W, SCREEN_H);
  f.x = pos.x;
  f.y = pos.y;
  f.fills = solid(C.white);
  f.clipsContent = true;
  figma.currentPage.appendChild(f);

  txt(f, 'ZooTicket', 120, 36, { size: 20, weight: 'semibold' });
  txt(f, 'онлайн-покупка билета', 232, 42, { size: 12, color: C.muted });
  rect(f, 'divider/header', 120, 88, 1200, 1, { fill: C.line });
  txt(f, title, 120, 110, { size: 32, weight: 'bold' });
  return f;
}

function slotRow(parent, slot, selected, y) {
  const f = panel(parent, 'slot/' + slot.time, 644, y, 652, 60, {
    fill: selected ? C.surface : C.white,
    stroke: selected ? C.ink : C.line,
    weight: selected ? 2 : 1,
    radius: 4
  });
  txt(f, slot.time, 20, 9, {
    size: 16,
    weight: 'semibold',
    color: slot.soldOut ? C.muted : C.ink
  });
  txt(f, slot.left, 20, 32, { size: 12, color: C.muted });
  if (!slot.soldOut) {
    txt(f, selected ? 'Выбрано' : 'Выбрать', 560, 20, {
      size: 14,
      color: selected ? C.ink : C.muted
    });
  }
  return f;
}

// ---------------------------------------------------------------- экран 01

function screen1(pos) {
  const f = screen(1, 'Выбор даты и времени', pos);
  txt(f, 'Шаг 1 из 3 · дата и время', 120, 160, { size: 14, color: C.muted });

  card(f, 'card/Календарь', 120, 220, 460, 560);
  txt(f, 'Ноябрь 2026', 144, 240, { size: 20, weight: 'semibold' });
  txt(f, '‹     ›', 500, 244, { size: 18, color: C.line });
  ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].forEach((d, i) =>
    txt(f, d, 144 + i * 60, 292, { size: 12, color: C.muted })
  );
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 7; i++) {
      const day = 1 + j * 7 + i;
      if (day > 30) continue;
      const x = 144 + i * 60;
      const y = 316 + j * 48;
      const selectedDay = day === 12;
      rect(f, 'day/' + day, x, y, 48, 40, {
        fill: selectedDay ? C.ink : C.white,
        stroke: C.line,
        weight: 1,
        radius: 2
      });
      const t = txt(f, String(day), 0, 0, {
        size: 14,
        color: selectedDay ? C.white : C.muted
      });
      t.x = x + Math.round((48 - t.width) / 2);
      t.y = y + Math.round((40 - t.height) / 2);
    }
  }
  txt(f, 'Демо: доступна одна дата — 12 ноября 2026', 144, 700, { size: 12, color: C.muted, w: 412 });

  card(f, 'card/Слоты', 620, 220, 700, 560);
  txt(f, 'Доступное время', 644, 240, { size: 20, weight: 'semibold' });
  txt(f, '12 ноября, четверг', 644, 270, { size: 12, color: C.muted });
  SLOTS.forEach((slot, k) => slotRow(f, slot, slot.time === '13:00', 304 + k * 76));

  txt(f, 'Выбрано: 12 ноября, 13:00 · билеты ещё не выбраны', 120, 812, { size: 14, color: C.muted });
  button(f, 'Продолжить', 1080, 800, 240, true);
  return f;
}

// ---------------------------------------------------------------- экран 02

function screen2(pos) {
  const f = screen(2, 'Тип и количество билетов', pos);
  txt(f, 'Шаг 2 из 3 · выбор билетов', 120, 160, { size: 14, color: C.muted });

  card(f, 'card/Билеты', 120, 220, 800, 500);
  const rows = [
    ['Взрослый билет', '800 ₽ / шт.', 1],
    ['Детский билет (5–17 лет)', '400 ₽ / шт.', 1],
    ['Семейный билет (2 взрослых + 2 детей)', '2 200 ₽ / шт.', 0]
  ];
  rows.forEach((r, k) => {
    const y = 252 + k * 130;
    if (k > 0) rect(f, 'divider/' + k, 144, y - 26, 752, 1, { fill: C.line });
    const ticketTitle = txt(f, r[0], 144, y, { size: 18, weight: 'semibold' });
    try { ticketTitle.textDecoration = 'NONE'; } catch (e) {} // обычный заголовок, без подчёркивания
    txt(f, r[1], 144, y + 28, { size: 14, color: C.muted });
    counterButton(f, 'counter/minus/' + k, '−', 690, y);
    txt(f, String(r[2]), 758, y + 9, { size: 16, weight: 'semibold' });
    counterButton(f, 'counter/plus/' + k, '+', 790, y);
  });
  txt(f, 'Максимум 10 билетов на заказ. Дети до 5 лет проходят бесплатно.', 144, 640, { size: 12, color: C.muted, w: 752 });
  txt(f, 'Демо: состав заказа фиксирован — 1 взрослый + 1 детский.', 144, 664, { size: 12, color: C.muted, w: 752 });

  card(f, 'card/Итого', 960, 220, 360, 260);
  txt(f, 'Итого', 984, 240, { size: 20, weight: 'semibold' });
  txt(f, 'Взрослый × 1', 984, 284, { size: 14, color: C.muted });
  txt(f, '800 ₽', 1240, 284, { size: 14 });
  txt(f, 'Детский × 1', 984, 308, { size: 14, color: C.muted });
  txt(f, '400 ₽', 1240, 308, { size: 14 });
  txt(f, 'Семейный × 0', 984, 332, { size: 14, color: C.muted });
  txt(f, '0 ₽', 1240, 332, { size: 14 });
  // Разделитель — строго под строкой «Семейный × 0» (332 + высота текста) и над «К оплате»
  rect(f, 'divider/итого', 984, 356, 312, 1, { fill: C.line });
  txt(f, 'К оплате', 984, 360, { size: 14, color: C.muted });
  txt(f, '1 200 ₽', 984, 382, { size: 28, weight: 'bold' });

  checkbox(f, 'Согласен с правилами посещения зоопарка', 120, 752, 700, false);

  // Кликабельная зона ссылки: отдельный фрейм (прозрачный), текст — внутри него,
  // чтобы в Present срабатывал клик не только по буквам, но и по всей области.
  const btnRules = figma.createFrame();
  btnRules.name = 'link/посмотреть правила';
  btnRules.x = 840;
  btnRules.y = 752;
  btnRules.resize(150, 24);
  btnRules.fills = [];          // прозрачный фон
  btnRules.clipsContent = false;
  f.appendChild(btnRules);
  // Поднимаем зону на самый верхний слой страницы, чтобы она перекрывала текст и ловила клики
  btnRules.parent.appendChild(btnRules);

  const rulesText = txt(btnRules, '(посмотреть правила)', 0, 0, { size: 14, color: C.muted });
  try { rulesText.textDecoration = 'UNDERLINE'; } catch (e) {} // ссылки подчёркнуты
  rulesText.y = Math.round((24 - rulesText.height) / 2);
  // Если текст шире 150 — расширяем зону, чтобы буквы не выходили за кликабельную область
  btnRules.resize(Math.max(150, Math.ceil(rulesText.width)), 24);

  button(f, 'Назад', 120, 800, 160, false);
  // Чекбокс не отмечен → главная кнопка визуально неактивна
  const toPay = button(f, 'К оплате', 1080, 800, 240, true);
  toPay.opacity = 0.5;
  // Финальный подъём зоны: после кнопок она становится самым верхним слоем экрана 02
  f.appendChild(btnRules);
  return f;
}

// ---------------------------------------------------------------- экран 03

function screen3(pos) {
  const f = screen(3, 'Оплата', pos);
  txt(f, 'Шаг 3 из 3 · оплата', 120, 160, { size: 14, color: C.muted });
  panel(f, 'badge/резерв', 1180, 166, 140, 32, { fill: C.surface, stroke: C.line, weight: 1, radius: 4 });
  txt(f, 'Резерв 14:59', 1196, 174, { size: 12, weight: 'semibold' });

  card(f, 'card/Данные', 120, 220, 800, 620);
  txt(f, 'Сводка заказа', 144, 240, { size: 18, weight: 'semibold' });
  txt(f, 'Дата и время визита: 12 ноября 2026, 13:00–14:00', 144, 276, { size: 14 });
  txt(f, 'Билеты: взрослый × 1, детский × 1', 144, 300, { size: 14 });
  rect(f, 'divider/1', 144, 336, 752, 1, { fill: C.line });

  input(f, 'E-mail для получения билета', 'visitor@example.com', 144, 350, 752);
  txt(f, 'Покупка без регистрации. Билет придёт на e-mail.', 144, 420, { size: 12, color: C.muted, w: 752 });

  txt(f, 'Способ оплаты', 144, 452, { size: 18, weight: 'semibold' });
  radio(f, 'Банковская карта', 144, 484, true);
  radio(f, 'СБП', 144, 512, false);
  radio(f, 'Apple Pay', 144, 540, false);
  radio(f, 'Google Pay', 144, 568, false);

  input(f, 'Номер карты', '0000 0000 0000 0000', 144, 600, 752);
  input(f, 'Срок действия', 'ММ / ГГ', 144, 678, 360);
  input(f, 'CVC', '•••', 536, 678, 360);
  checkbox(f, 'Согласен с условиями оферты', 144, 756, 700, true);

  // Правая карточка: сумма, основная кнопка и мелкая серая ссылка под ней
  const payCard = card(f, 'card/Оплатить', 960, 220, 360, 240);
  txt(payCard, 'К оплате', 24, 24, { size: 14, color: C.muted });
  txt(payCard, '1 200 ₽', 24, 48, { size: 32, weight: 'bold' });
  txt(payCard, 'взрослый + детский билет', 24, 96, { size: 12, color: C.muted });
  addPrimaryButton(payCard, 'Оплатить 1 200 ₽', 24, 124, 312);
  textLink(payCard, 'Проверить сценарий ошибки оплаты →', 24, 176, { w: 312, h: 24, size: 14 });
  txt(payCard, '(демо-режим)', 24, 202, { size: 12, color: C.muted });

  // «Отмена» — второстепенная кнопка в левом нижнем углу
  addSecondaryButton(f, 'Отмена', 120, 800, 160);
  return f;
}

// ---------------------------------------------------------------- экран 04

function screen4(pos) {
  const f = screen(4, 'Билет оплачен', pos);
  const box = panel(f, 'card/Успех', 440, 180, 560, 560, {
    fill: C.white, stroke: C.line, weight: 1, radius: 4
  });

  const circle = figma.createEllipse();
  circle.name = 'icon/success';
  circle.resize(72, 72);
  circle.x = 244;
  circle.y = 40;
  circle.fills = solid(C.okSoft);
  circle.strokes = solid(C.ok);
  circle.strokeWeight = 2;
  box.appendChild(circle);

  const check = figma.createNodeFromSvg(
    '<svg width="72" height="72" viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M22 37l9 9 19-21" stroke="#0F9D58" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
  check.name = 'icon/check';
  check.x = 244;
  check.y = 40;
  box.appendChild(check);

  const h = txt(box, 'Билеты оплачены', 0, 0, { size: 24, weight: 'bold' });
  h.x = Math.round((560 - h.width) / 2);
  h.y = 132;
  const sub = txt(box, 'Заказ № ZT-004512 от 12.11.2026', 0, 0, { size: 14, color: C.muted });
  sub.x = Math.round((560 - sub.width) / 2);
  sub.y = 168;
  const visit = txt(box, 'Дата и время визита: 12 ноября 2026, 13:00–14:00', 0, 0, { size: 12, color: C.muted });
  visit.x = Math.round((560 - visit.width) / 2);
  visit.y = 192; // под номером заказа, выше QR-кода

  // QR-код ниже текста визита, чтобы не пересекаться с ним
  rect(box, 'qr/заглушка', 180, 214, 200, 200, {
    fill: C.white, stroke: C.line, weight: 1, dash: [6, 4], radius: 2
  });
  const qr = txt(box, '[QR-код]', 0, 0, { size: 12, color: C.muted });
  qr.x = 180 + Math.round((200 - qr.width) / 2);
  qr.y = 214 + Math.round((200 - qr.height) / 2);

  // Подпись — под рядом кнопок, чтобы не налезать на рамку QR
  const note = txt(box, 'Электронный билет отправлен на visitor@example.com', 0, 0, { size: 12, color: C.muted });
  note.x = Math.round((560 - note.width) / 2);
  note.y = 540;

  // Кнопки по центру карточки (центр X = 720): primary 240px, ряд secondary 160px
  addPrimaryButton(box, 'Скачать билет PDF', 160, 420, 240);
  addSecondaryButton(box, 'На главную', 80, 480, 160);
  addSecondaryButton(box, 'К заказу', 320, 480, 160);
  return f;
}

// ---------------------------------------------------------------- экран 05

function screen5(pos) {
  const f = screen(5, 'Ошибка оплаты', pos);
  txt(f, 'Альтернативный поток 9а · отказ платёжного шлюза', 120, 160, { size: 14, color: C.muted });

  card(f, 'card/Ошибка', 120, 220, 800, 140);
  txt(f, 'Платёж не прошёл. Проверьте данные карты или выберите другой способ оплаты.', 144, 250, { size: 16, weight: 'semibold', color: C.error, w: 752 });
  txt(f, 'Заказ ожидает оплаты. Резерв билетов действует: 14:12.', 144, 286, { size: 14, color: C.error, w: 752 });
  txt(f, 'Заказ не создан, резервирование снято.', 144, 316, { size: 12, color: C.muted, w: 752 });

  card(f, 'card/Сводка', 120, 388, 800, 200);
  txt(f, 'Сводка заказа', 144, 408, { size: 18, weight: 'semibold' });
  txt(f, 'Дата: 12 ноября 2026 · Время: 13:00', 144, 444, { size: 14 });
  txt(f, 'Билеты: взрослый × 1, детский × 1', 144, 468, { size: 14 });
  txt(f, 'К оплате: 1 200 ₽', 144, 492, { size: 14, weight: 'semibold' });

  txt(f, 'Можно повторить оплату или выбрать другой способ оплаты.', 120, 700, { size: 14, color: C.muted, w: 800 });

  // Нижний ряд: второстепенная кнопка слева, основная справа
  button(f, 'Выбрать другой способ', 120, 800, 260, false);
  button(f, 'Повторить оплату', 1080, 800, 240, true);
  return f;
}

// ------------------------------------------------- экран 03-W (способы оплаты)

function screen3W(pos) {
  const f = screen(3, 'Способы оплаты', pos);
  f.name = '03-W — Способы оплаты';
  txt(f, 'Шаг 3 из 3 · выбор способа оплаты', 120, 160, { size: 14, color: C.muted });
  panel(f, 'badge/резерв', 1180, 166, 140, 32, { fill: C.surface, stroke: C.line, weight: 1, radius: 4 });
  txt(f, 'Резерв 14:59', 1196, 174, { size: 12, weight: 'semibold' });

  const c = card(f, 'card/Способы оплаты', 120, 220, 1200, 200);
  txt(c, 'Способ оплаты', 24, 24, { size: 18, weight: 'semibold' });
  txt(c, 'Оплата без ввода данных карты. Выберите сервис.', 24, 56, { size: 12, color: C.muted });
  addSecondaryButton(c, 'Apple Pay', 24, 104, 360);
  addSecondaryButton(c, 'Google Pay', 408, 104, 360);
  addSecondaryButton(c, 'СБП', 792, 104, 360);

  txt(f, 'Демо-экран 03-W: любой способ ведёт на экран 04 «Билет оплачен».', 120, 700, { size: 12, color: C.muted, w: 800 });
  addSecondaryButton(f, 'Назад', 120, 800, 160);
  return f;
}

// ---------------------------------------------------------------- модалка M

function screenM(pos) {
  const f = figma.createFrame();
  f.name = 'M — Правила посещения зоопарка';
  f.resize(720, 560);
  f.x = pos.x;
  f.y = pos.y;
  f.fills = solid(C.white);
  f.cornerRadius = 8;
  f.clipsContent = true;
  figma.currentPage.appendChild(f);

  txt(f, 'Правила посещения зоопарка', 40, 40, { size: 24, weight: 'bold' });
  rect(f, 'divider/M', 40, 84, 640, 1, { fill: C.line });

  const rules = [
    'Не кормить животных.',
    'Не курить на территории зоопарка.',
    'Дети до 18 лет должны быть в сопровождении взрослых.',
    'Не заходить за ограждения вольеров.',
    'Фотографировать можно без вспышки.',
    'Некоторые животные могут быть недоступны по ветеринарным причинам.',
    'Не шуметь и не пугать животных.',
    'Следить за состоянием своих вещей.'
  ];
  rules.forEach((rule, i) => {
    txt(f, rule, 40, 108 + i * 36, { size: 14, color: C.ink, w: 640 });
  });

  button(f, 'Понятно', 280, 470, 160, true);
  textLink(f, 'Закрыть (X)', 460, 470, { w: 200, h: 28 });
  return f;
}

// ------------------------------------------------------------------ связи

async function wirePrototype() {
  const nav = (id) => [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: id, navigation: 'NAVIGATE', transition: null }] }];

  // Для модалки координаты передаём прямо в reaction, НЕ трогая overlayPosition!
  const overlay = (id) => [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: id, navigation: 'OVERLAY', transition: null, overlayRelativePosition: { x: 360, y: 170 } }] }];

  const close = () => [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'CLOSE' }] }];

  const findF = (prefix) => figma.currentPage.children.find(n => n.type === 'FRAME' && n.name.startsWith(prefix));
  const f1 = findF('01 —'), f2 = findF('02 —'), f3 = findF('03 —'), f4 = findF('04 —'), f5 = findF('05 —'), fm = findF('M —'), f3w = findF('03-W —');

  // target — необязательный слой, найденный заранее по точному имени
  const link = async (parent, keyword, reaction, name, target) => {
    if (!parent && !target) {
      console.log(`[SKIP] Фрейм не найден: ${name}`);
      return;
    }
    const kw = keyword.toLowerCase();
    const named = (n) => n.name && n.name.toLowerCase().includes(kw);
    // Приоритет: сам слой 'button/...' или 'link/...', а не вложенный текст (T ...).
    const btn = target || parent.findOne(n => {
      const nm = (n.name || '').toLowerCase();
      return (nm.startsWith('button/') || nm.startsWith('link/')) && nm.includes(kw);
    }) || parent.findOne(n => n.type !== 'TEXT' && named(n)) || parent.findOne(named);
    if (!btn) {
      const found = parent ? parent.children.map(c => c.name).filter(Boolean).join(' | ') : '—';
      console.log(`[SKIP] ${name}: не найден слой по «${keyword}». Слои во фрейме: ${found}`);
      return;
    }
    try {
      await btn.setReactionsAsync(reaction);
      console.log(`[OK] ${name}`);
    } catch (e) {
      console.log(`[ERROR] ${name}: ${e.message || String(e)}`);
    }
  };

  await link(f1, 'Продолжить', nav(f2.id), '01->02');

  await link(f2, 'Назад', nav(f1.id), '02->01');
  await link(f2, 'К оплате', nav(f3.id), '02->03');
  // Ссылка правил: цель — заранее созданный фрейм-зона link/посмотреть правила
  // Модалка правил открывается именно Overlay (поверх экрана 02), а не как страница
  await link(f2, 'посмотреть правила', overlay(fm.id), '02->M (Overlay)');
  console.log('[INFO] Ссылка правила: тип реакции Overlay, слой поднят наверх');

  await link(fm, 'Понятно', close(), 'M->Close');
  await link(fm, 'Закрыть', close(), 'M->Close');

  await link(f3, 'Оплатить', nav(f4.id), '03->04');
  await link(f3, 'Отмена', nav(f2.id), '03->02');
  await link(f3, 'сценарий ошибки', nav(f5.id), '03->05');

  await link(f4, 'На главную', nav(f1.id), '04->01');
  await link(f4, 'К заказу', nav(f3.id), '04->03');

  await link(f5, 'Повторить', nav(f3.id), '05->03');
  await link(f5, 'Выбрать другой способ', nav(f3w.id), '05->03W');

  await link(f3w, 'Apple Pay', nav(f4.id), '03W->04 (Apple Pay)');
  await link(f3w, 'Google Pay', nav(f4.id), '03W->04 (Google Pay)');
  await link(f3w, 'СБП', nav(f4.id), '03W->04 (СБП)');
  await link(f3w, 'Назад', nav(f3.id), '03W->03');
}

// ------------------------------------------------------------------ заметки

function note(text, x, y) {
  const n = figma.createText();
  n.name = 'note/' + text.slice(0, 24);
  n.fontName = { family: 'Inter', style: FONT.regular };
  n.fontSize = 12;
  n.fills = solid(C.muted);
  n.characters = text;
  n.x = x;
  n.y = y;
  figma.currentPage.appendChild(n);
  return n;
}

// --------------------------------------------- спецификация UI (таблица)

const SPEC_X = 11200; // правее всех экранов (03-W заканчивается на 9600 + 1440)

const SPEC_COLS = [
  { title: 'Элемент', w: 120 },
  { title: 'Название элемента', w: 200 },
  { title: 'Тип элемента', w: 150 },
  { title: 'Параметры элемента', w: 200 },
  { title: 'Логика работы', w: 380 }
]; // итого 1050

const SPEC_ROWS = [
  ['01', 'Продолжить', 'Кнопка', 'Primary', 'Переход на экран 02. Неактивна (opacity 50%), пока не выбран временной слот.'],
  ['01', 'Выбрать (слот)', 'Кнопка', 'Secondary', 'Выбор временного слота. Состояние "Выбрано" меняет стиль на темный.'],
  ['02', 'Назад', 'Кнопка', 'Secondary', 'Возврат на экран 01.'],
  ['02', 'К оплате', 'Кнопка', 'Primary', 'Переход на экран 03. Неактивна, если не выбрано > 0 билетов или не отмечен чекбокс правил.'],
  ['02', '(посмотреть правила)', 'Ссылка', 'Text link', 'Открывает модальное окно M (Overlay) поверх экрана 02.'],
  ['02', 'Чекбокс правил', 'Чекбокс', 'Checkbox', 'Согласие с правилами зоопарка. Влияет на активность кнопки "К оплате".'],
  ['M', 'Понятно / X', 'Кнопка', 'Secondary', 'Закрывает модальное окно (Close overlay).'],
  ['03', 'E-mail', 'Поле ввода', 'Input', 'Обязательное поле для получения билета. Валидация формата email.'],
  ['03', 'Оплатить 1 200 ₽', 'Кнопка', 'Primary', 'Запуск процесса оплаты. Переход на экран 04 (успех) или 05 (ошибка). Неактивна без оферты.'],
  ['03', 'Отмена', 'Кнопка', 'Secondary', 'Возврат на экран 02 — изменение состава билетов. Резерв сохраняется.'],
  ['03', 'Проверить сценарий ошибки', 'Ссылка', 'Text link', 'Переход на экран 05 (демонстрация альтернативного потока, демо-режим).'],
  ['04', 'Скачать билет PDF', 'Кнопка', 'Primary', 'Генерация и скачивание PDF-файла с QR-кодом.'],
  ['04', 'На главную', 'Кнопка', 'Secondary', 'Возврат на экран 01 (новый заказ).'],
  ['05', 'Повторить оплату', 'Кнопка', 'Primary', 'Возврат на экран 03 для повторного ввода данных карты.'],
  ['05', 'Выбрать другой способ', 'Кнопка', 'Secondary', 'Переход на экран 03-W (Apple Pay / Google Pay / СБП).'],
  ['03-W', 'Apple Pay / Google Pay / СБП', 'Кнопка', 'Secondary', 'Оплата через выбранный сервис. Переход на экран 04 (успех), демо.'],
  ['03-W', 'Назад', 'Кнопка', 'Secondary', 'Возврат на экран 03 (оплата картой).']
];

// Свойства Auto Layout ставим защищённо: если версия Figma чего-то не знает,
// таблица всё равно соберётся (просто без авто-высоты).
function safeSet(fn) {
  try {
    return fn();
  } catch (e) {
    console.log('[SPEC] пропущено: ' + (e && e.message ? e.message : String(e)));
  }
}

// Ячейка: рамка с серой обводкой 1px + текст внутри.
// Ширина фиксирована, высота тянется по тексту и выравнивается по строке.
const SPEC_PAD_X = 16;
const SPEC_PAD_Y = 12;

function addSpecCell(row, value, w, isHeader) {
  const cell = figma.createFrame();
  cell.name = 'spec/cell/' + (isHeader ? 'header/' : '') + String(value).slice(0, 24);
  cell.fills = solid(isHeader ? C.surface : C.white); // шапка — светло-серая #F5F5F5
  cell.strokes = solid(C.line);                        // #BDBDBD, 1px
  cell.strokeWeight = 1;
  cell.clipsContent = true;
  safeSet(() => {
    cell.layoutMode = 'VERTICAL';
    cell.primaryAxisSizingMode = 'AUTO';  // высота по тексту
    cell.counterAxisSizingMode = 'AUTO';  // ширина по содержимому (textW + padding)
  });
  safeSet(() => {
    cell.paddingTop = SPEC_PAD_Y;
    cell.paddingBottom = SPEC_PAD_Y;
    cell.paddingLeft = SPEC_PAD_X;
    cell.paddingRight = SPEC_PAD_X;
  });
  row.appendChild(cell);

  const t = figma.createText();
  t.name = 'spec/text';
  t.fontName = { family: 'Inter', style: isHeader ? FONT.bold : FONT.regular };
  t.characters = value;
  t.fontSize = isHeader ? 14 : 13;
  t.fills = solid(C.ink); // #1F1F1F
  t.textAutoResize = 'HEIGHT'; // перенос строк внутри ячейки, высота по тексту
  cell.appendChild(t);

  // Текст занимает всю доступную ширину ячейки (минус padding)
  const textW = w - SPEC_PAD_X * 2;
  safeSet(() => { t.layoutSizingHorizontal = 'FILL'; });
  safeSet(() => t.resize(textW, t.height));
  safeSet(() => { cell.layoutSizingHorizontal = 'FIXED'; });
  safeSet(() => { cell.layoutSizingVertical = 'STRETCH'; }); // высота = высоте строки
  return cell;
}

// Строка таблицы: горизонтальный Auto Layout из пяти ячеек.
function addSpecRow(table, values, isHeader) {
  const row = figma.createFrame();
  row.name = isHeader
    ? 'spec/row/header'
    : 'spec/row/' + values[0] + '-' + String(values[1]).slice(0, 18);
  row.fills = solid(isHeader ? C.surface : C.white);
  row.strokes = [];
  safeSet(() => {
    row.layoutMode = 'HORIZONTAL';
    row.primaryAxisSizingMode = 'FIXED';
    row.counterAxisSizingMode = 'AUTO';
    row.itemSpacing = 0;
    row.paddingTop = 0;
    row.paddingBottom = 0;
    row.paddingLeft = 0;
    row.paddingRight = 0;
    row.counterAxisAlignItems = 'MIN';
  });
  table.appendChild(row);
  safeSet(() => { row.layoutSizingHorizontal = 'FILL'; });

  values.forEach((v, i) => addSpecCell(row, v, SPEC_COLS[i].w, isHeader));
  return row;
}

// Фрейм с документацией: заголовок + таблица (шапка + строки по спецификации).
function createSpecTable() {
  const tableW = SPEC_COLS.reduce((sum, c) => sum + c.w, 0); // 1050
  const pad = 40;

  const f = figma.createFrame();
  f.name = 'Спецификация UI (Описание элементов)';
  f.x = SPEC_X;
  f.y = 0;
  f.resize(tableW + pad * 2, 400);
  f.fills = solid(C.white);
  f.strokes = solid(C.line);
  f.strokeWeight = 1;
  f.cornerRadius = 4;
  f.clipsContent = false;
  figma.currentPage.appendChild(f);

  txt(f, 'Спецификация UI', pad, 40, { size: 32, weight: 'bold' });
  txt(f, 'Описание элементов интерфейса и логики их работы', pad, 86, { size: 14, color: C.muted });
  rect(f, 'divider/spec', pad, 118, tableW, 1, { fill: C.line });

  const table = figma.createFrame();
  table.name = 'spec/table';
  table.fills = solid(C.white);
  table.strokes = [];
  table.cornerRadius = 4;
  safeSet(() => {
    table.layoutMode = 'VERTICAL';
    table.primaryAxisSizingMode = 'AUTO';
    table.counterAxisSizingMode = 'FIXED';
    table.itemSpacing = 0;
    table.paddingTop = 0;
    table.paddingBottom = 0;
    table.paddingLeft = 0;
    table.paddingRight = 0;
  });
  f.appendChild(table);
  table.x = pad;
  table.y = 150;
  safeSet(() => table.resize(tableW, table.height));

  addSpecRow(table, SPEC_COLS.map(c => c.title), true);
  SPEC_ROWS.forEach(r => addSpecRow(table, r, false));
  // После фиксации ширины возвращаем авто-высоту: строки не растягиваются лишнего
  safeSet(() => { table.primaryAxisSizingMode = 'AUTO'; });

  // Высота документа = заголовок + таблица + нижний отступ
  let tableH = table.height;
  if (!(tableH > 200)) tableH = 56 * (SPEC_ROWS.length + 1); // страховка без Auto Layout
  f.resize(tableW + pad * 2, Math.round(150 + tableH + pad));

  console.log('[OK] Спецификация UI: ' + (SPEC_ROWS.length + 1) + ' строк, ' + SPEC_COLS.length + ' колонок');
  return f;
}

// ------------------------------------------------------------------- main

async function main() {
  await loadFonts();

  // 1. Очистка и подготовка страницы
  figma.currentPage.children.forEach(n => n.remove());
  const page = figma.currentPage;
  page.name = PAGE_NAME;
  try { page.backgrounds = solid(C.white); } catch (e) {}

  // 2. Шесть экранов (1440×900)
  screen1({ x: 0, y: 0 });
  screen2({ x: GAP_X, y: 0 });
  screen3({ x: 2 * GAP_X, y: 0 });
  screen4({ x: 3 * GAP_X, y: 0 });
  screen5({ x: 4 * GAP_X, y: 0 });
  screenM({ x: 5 * GAP_X, y: 0 });
  screen3W({ x: 6 * GAP_X, y: 0 });

  // 3. Четыре аналитические заметки рядом с экранами
  note('Пользователь не может продолжить без выбора даты/времени.', 120, 940);
  note('Максимум 10 билетов. Дети до 5 лет бесплатно.', 120 + GAP_X, 940);
  note('Резерв билетов 15 минут. После истечения — заказ отменяется.', 120 + 2 * GAP_X, 940);
  note('При ошибке оплаты статус заказа — Pending Payment.', 120 + 4 * GAP_X, 940);

  // 3.5. Таблица «Спецификация UI» — отдельный фрейм справа от всех экранов
  createSpecTable();

  // 4. Связи (жёстко, с await и try/catch)
  await wirePrototype();

  // 5. Стартовая точка флоу
  try {
    await page.setFlowStartingPointsAsync([{ nodeId: page.children[0].id, name: '01' }]);
  } catch (e) {
    console.log('[ERROR] Flow starting point: ' + (e.message || String(e)));
  }

  const first = page.children[0];
  try { page.selection = [first]; } catch (e) {}
  try { figma.viewport.scrollAndZoomIntoView([first]); } catch (e) {}

  figma.notify('Готово! Дизайн собран, связи расставлены.');
  console.log('--- СКРИПТ ЗАВЕРШЕН ---');
}

main().catch(e => {
  const message = e && e.message ? e.message : String(e);
  console.error('[ZooTicket] Ошибка: ' + message);
  figma.notify('Ошибка: ' + message, { error: true });
});

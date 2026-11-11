# Рецепты `use_figma` для wireframe-прототипа

Все сниппеты — тело скрипта для инструмента `use_figma` (Figma MCP, remote).
Правила: код исполняется как async-функция с top-level `await`, результат
возвращается только через `return`, `console.log` не виден.

## 0. Палитра и шкала (держать в каждом скрипте)

```js
const INK = { type: 'SOLID', color: { r: 0.121, g: 0.121, b: 0.121 } };      // #1F1F1F
const MUTED = { type: 'SOLID', color: { r: 0.42, g: 0.42, b: 0.42 } };        // #6B6B6B
const LINE = { type: 'SOLID', color: { r: 0.741, g: 0.741, b: 0.741 } };      // #BDBDBD
const SURFACE = { type: 'SOLID', color: { r: 0.961, g: 0.961, b: 0.961 } };   // #F5F5F5
const WHITE = { type: 'SOLID', color: { r: 1, g: 1, b: 1 } };
```

## 1. Осмотр файла (read-only, первый вызов)

```js
return figma.root.children.map(p => ({
  id: p.id, name: p.name, children: p.children.length
}));
```

## 2. Создать страницу и каркас экранов

```js
const page = figma.createPage();
page.name = 'Wireframe — Покупка билета';
await figma.setCurrentPageAsync(page);

const titles = [
  '01 — Выбор даты и времени',
  '02 — Тип и количество билетов',
  '03 — Оплата',
  '04 — Успех',
  '05 — Ошибка оплаты',
];

const frames = titles.map((title, i) => {
  const f = figma.createFrame();
  f.name = title;
  f.resize(1440, 900);
  f.x = i * 1600;
  f.y = 0;
  f.fills = [WHITE];
  f.placeholder = true;             // снять, когда экран наполнен
  return { id: f.id, name: f.name };
});

return { pageId: page.id, frames };
```

## 3. Текст

```js
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });

function text(chars, size, style, color) {
  const t = figma.createText();
  t.fontName = { family: 'Inter', style };   // 'Regular' | 'Semi Bold'
  t.fontSize = size;
  t.characters = chars;
  t.fills = [color];
  return t;
}
```

Точное имя стиля не угадывать: `await figma.listAvailableFontsAsync()` покажет
доступные (`'Semi Bold'`, не `'SemiBold'`).

## 4. Блок с auto-layout (обёртка формы)

```js
const card = figma.createAutoLayout('VERTICAL', {
  name: 'card/Форма',
  itemSpacing: 16,
  paddingTop: 32, paddingBottom: 32, paddingLeft: 32, paddingRight: 32,
});
card.fills = [WHITE];
card.strokes = [LINE];
card.strokeWeight = 1;
card.cornerRadius = 4;
card.resize(800, 100);          // ширина — ДО настройки sizing
card.appendChild(frame);
card.layoutSizingHorizontal = 'FIXED';

const title = text('Покупка билета', 32, 'Semi Bold', INK);
card.appendChild(title);
title.layoutSizingHorizontal = 'FILL';   // только после appendChild
```

## 5. Кнопка (отдельная нода — на неё ставится реакция)

```js
const button = figma.createAutoLayout('HORIZONTAL', {
  name: 'button/Продолжить',
  itemSpacing: 8,
  paddingTop: 16, paddingBottom: 16, paddingLeft: 32, paddingRight: 32,
});
button.fills = [INK];
button.cornerRadius = 4;
button.counterAxisAlignItems = 'CENTER';
button.primaryAxisAlignItems = 'CENTER';

const label = text('Продолжить', 16, 'Semi Bold', WHITE);
button.appendChild(label);
button.resize(320, 56);
```

## 6. Связь экранов (реакции)

Ставится на любую scene-ноду; для кнопки — на её фрейм.

```js
const [next, back] = await Promise.all([
  figma.getNodeByIdAsync('ID_ЭКРАНА_03'),
  figma.getNodeByIdAsync('ID_ЭКРАНА_01'),
]);

await figma.getNodeByIdAsync('ID_КНОПКИ_ОПЛАТЫ').then(btn =>
  btn.setReactionsAsync([{
    trigger: { type: 'ON_CLICK' },
    actions: [{
      type: 'NODE',
      destinationId: next.id,
      navigation: 'NAVIGATE',
      transition: { type: 'DISSOLVE', easing: { type: 'EASE_OUT' }, duration: 0.2 }
    }]
  }])
);
```

Прочие триггеры: `ON_HOVER`, `ON_PRESS`, `ON_DRAG`, `AFTER_TIMEOUT` (`timeout` в мс).
Прочие действия: `{ type: 'BACK' }`, `{ type: 'CLOSE' }`, `{ type: 'URL', url }`,
`navigation: 'OVERLAY' | 'SWAP' | 'CHANGE_TO' | 'SCROLL_TO'`.

## 7. Аудит переходов

```js
const page = figma.currentPage;
const rows = [];
for (const node of page.findAll(n => n.reactions && n.reactions.length > 0)) {
  rows.push({
    name: node.name,
    type: node.type,
    links: node.reactions.map(r => ({
      trigger: r.trigger?.type ?? null,
      to: r.actions?.map(a => a.destinationId ?? a.type) ?? []
    }))
  });
}
return { total: rows.length, rows };
```

Ожидание: ≥ 8 нод с реакциями, все `destinationId` указывают на существующие
фреймы экранов.

## 8. Скриншот и снятие placeholder

```js
const frame = await figma.getNodeByIdAsync('ID_ЭКРАНА_01');
frame.placeholder = false;
await frame.screenshot({ scale: 0.5 });
return { id: frame.id, w: frame.width, h: frame.height };
```

## 9. Типовые ошибки

| Симптом | Причина | Лечение |
|---|---|---|
| `Cannot write to node with unloaded font` | не вызван `loadFontAsync` | загрузить точное семейство/стиль |
| `Setting figma.currentPage is not supported` | синхронный сеттер | `await figma.setCurrentPageAsync(page)` |
| `FILL can only be set on children of auto-layout frames` | sizing до `appendChild` | сначала добавить в родителя |
| Текст «схлопнулся» в нитку | `WIDTH_AND_HEIGHT` + `FILL` | `resize(width, h)` + `textAutoResize = 'HEIGHT'` |
| Реакция не срабатывает | стоит на TEXT, а не на кнопке-фрейме | перенести на фрейм кнопки |
| Пустой результат скрипта | данные ушли в `console.log` | вернуть через `return` |

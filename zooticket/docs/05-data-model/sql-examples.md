# SQL-скрипт ZooTicket: таблицы и примеры запросов

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-11-23 |
| СУБД | PostgreSQL 13+ |

Учебный пример: создание трёх таблиц и четыре запроса — покупка билета,
поиск недавно зарегистрированных пользователей, подсчёт купленных билетов
и обновление цены. Исполняемый файл — [zooticket-demo.sql](zooticket-demo.sql).

Схема — упрощение [логической ERD-модели](erd.md) до трёх таблиц. В полной модели билет
ссылается на заказ (`tickets.order_id`) и слот (`tickets.slot_id`), а покупатель
определяется через заказ (`orders.visitor_id`). Здесь билет напрямую ссылается
на покупателя (`tickets.user_id`), чтобы уложить пример в три таблицы и показать
`JOIN` и `COUNT` без таблицы заказов. Ключи, связи и перечисления статусов
совпадают с ERD; типы данных ниже — физические (PostgreSQL), соответствуют
логическим типам ERD.

## 1. Таблицы

Три таблицы: `users` (пользователи), `ticket_types` (типы билетов и цены),
`tickets` (выпущенные билеты). Связи — 1:M: пользователь → билеты, тип билета → билеты.

### 1.1. `users`

```sql
CREATE TABLE users (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email            VARCHAR(255) NOT NULL UNIQUE,
    password_hash    VARCHAR(255) NOT NULL,
    role             VARCHAR(20)  NOT NULL DEFAULT 'visitor'
                     CHECK (role IN ('visitor', 'admin', 'support')),
    status           VARCHAR(20)  NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'blocked', 'deleted')),
    marketing_opt_in BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
```

`created_at` — дата регистрации, по ней фильтруем новые аккаунты. `email` уникален:
один аккаунт на адрес. Роль и статус ограничены `CHECK`-списком.

### 1.2. `ticket_types`

```sql
CREATE TABLE ticket_types (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code      VARCHAR(32)   NOT NULL UNIQUE,
    name      VARCHAR(100)  NOT NULL,
    price     NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    category  VARCHAR(32)   NOT NULL,
    active    BOOLEAN       NOT NULL DEFAULT TRUE
);
```

Цена каталога — `price NUMERIC(12,2)`: точная десятичная арифметика без ошибок
округления `float`. `code` — машинный код (`adult`, `child`, `family`).

### 1.3. `tickets`

```sql
CREATE TABLE tickets (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT      NOT NULL REFERENCES users (id)        ON DELETE RESTRICT,
    ticket_type_id BIGINT      NOT NULL REFERENCES ticket_types (id) ON DELETE RESTRICT,
    qr_code        TEXT        NOT NULL UNIQUE,
    status         VARCHAR(20) NOT NULL DEFAULT 'issued'
                   CHECK (status IN ('issued', 'used', 'refunded', 'canceled')),
    issued_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    used_at        TIMESTAMPTZ
);

CREATE INDEX idx_tickets_user_id ON tickets (user_id);
```

Внешние ключи `ON DELETE RESTRICT`: билет нельзя удалить вместе с пользователем
или типом — отмена выражается статусом. `qr_code` уникален (нельзя выпустить дубль).
Индекс по `user_id` ускоряет подсчёт билетов пользователя.

## 2. Демонстрационные данные

Скрипт наполняет таблицы: три типа билетов, четыре пользователя и четыре билета.
`created_at` задан относительно `now()`, чтобы показать фильтр «7 дней»:

| Пользователь | Регистрация | Попадает в «7 дней» | Билетов (демо) |
|--------------|-------------|---------------------|----------------|
| alice@example.com | 2 дня назад | да | 3 |
| boris@example.com | 6 дней назад | да | 1 |
| carol@example.com | 10 дней назад | нет | 0 |
| admin@example.com | 40 дней назад | нет | 0 |

`password_hash` в демо — заведомо учебный placeholder, не настоящий хеш.

## 3. Примеры запросов

Результаты ниже приведены для последовательного запуска всего скрипта: запрос 1
добавляет alice ещё один билет, поэтому к моменту подсчёта у неё 3 + 1 = 4 билета.

### 3.1. Покупка — добавление нового билета

```sql
INSERT INTO tickets (user_id, ticket_type_id, qr_code, status)
VALUES (
    (SELECT id FROM users        WHERE email = 'alice@example.com'),
    (SELECT id FROM ticket_types WHERE code  = 'adult'),
    'ZT-' || gen_random_uuid()::text,
    'issued'
)
RETURNING id, qr_code, issued_at;
```

Тип билета и покупатель выбираются подзапросами по бизнес-ключам (`code`, `email`),
а не по «магическим» id. `gen_random_uuid()` даёт уникальный QR; `issued_at`
проставляется значением `DEFAULT now()`. `RETURNING` возвращает данные созданной
строки — удобно сразу отдать билет клиенту.

### 3.2. Пользователи, зарегистрировавшиеся за последние 7 дней

```sql
SELECT id, email, role, created_at
FROM users
WHERE created_at >= now() - INTERVAL '7 days'
ORDER BY created_at DESC;
```

`now() - INTERVAL '7 days'` — скользящее окно ровно в 7 суток от текущего момента.
Ожидаемый результат на демо-данных: alice и boris (2 строки). Если нужны календарные
дни, а не скользящие сутки, условие заменяется на `created_at >= current_date - 7`.

### 3.3. Сколько всего билетов купил пользователь

По конкретному пользователю:

```sql
SELECT count(*) AS tickets_bought
FROM tickets
WHERE user_id = 1;
```

По всем пользователям сразу:

```sql
SELECT u.id, u.email, count(t.id) AS tickets_bought
FROM users u
LEFT JOIN tickets t ON t.user_id = u.id
GROUP BY u.id, u.email
ORDER BY tickets_bought DESC, u.id;
```

`LEFT JOIN` сохраняет пользователей без билетов. `count(t.id)` считает только
существующие билеты: для пользователя без билетов будет 0, тогда как `count(*)`
дал бы 1. Ожидаемый результат:

| email | tickets_bought |
|-------|----------------|
| alice@example.com | 4 |
| boris@example.com | 1 |
| carol@example.com | 0 |
| admin@example.com | 0 |

Считаются все купленные билеты. Если нужны только действующие, добавляется фильтр
`WHERE t.status IN ('issued', 'used')` — возвращённые и аннулированные исключаются.

### 3.4. Обновить цену билета

```sql
UPDATE ticket_types
SET price = 1500.00
WHERE code = 'adult'
RETURNING id, code, name, price;
```

Меняется цена каталога `ticket_types.price` (функция администратора). `WHERE code =
'adult'` ограничивает обновление одним типом — без него обновилась бы вся таблица.
В полной модели цена уже купленных билетов зафиксирована в `order_items.unit_price`
и не переписывается изменением прайса: история покупок остаётся неизменной.

## 4. Замечания

- Скрипт создаёт объекты в отдельной схеме `zooticket_demo` и удаляет таблицы при
  повторном запуске — реальные данные не затрагиваются.
- Первичные ключи — `BIGINT GENERATED ALWAYS AS IDENTITY`: автоинкремент без `serial`.
  Явная вставка `id` потребовала бы `OVERRIDING SYSTEM VALUE`.
- Денежные поля — `NUMERIC(12,2)`, время — `TIMESTAMPTZ`, статусы — `VARCHAR` + `CHECK`.
- Скрипт рассчитан на PostgreSQL 13+ (`gen_random_uuid()` входит в ядро с версии 13).

## Связанные документы

- [Логическая ERD-модель](erd.md)
- [Логическая модель данных](logical-data-model.md)
- [Каталог сущностей](entities/README.md)
- [Глоссарий](../00-context/glossary.md)
- [Исполняемый скрипт](zooticket-demo.sql)

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-11-23 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |

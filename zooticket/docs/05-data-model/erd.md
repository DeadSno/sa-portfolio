# Физическая ERD-модель данных ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-11-23 |
| Нотация | ER, Crow's Foot |
| СУБД | PostgreSQL |
| Связанные требования | FR-01…FR-08, NFR-03, NFR-05 |

Документ фиксирует физический уровень модели данных: сущности становятся таблицами,
атрибуты — столбцами с типами PostgreSQL, связи — внешними ключами и ограничениями.
Основан на [логической модели](logical-data-model.md), [глоссарии](../00-context/glossary.md)
и [спецификации API платежей](../06-api/payments-api.md).

ERD в нотации Crow's Foot (PlantUML + Mermaid) — в файле
[diagrams/erd-zooticket.md](../../../diagrams/erd-zooticket.md).

## 1. Основные сущности

| Сущность | Модуль (схема) | Назначение |
|----------|----------------|------------|
| `users` | Identity & Access (`identity`) | Пользователи: посетители, администраторы, поддержка |
| `ticket_types` | Catalog & Schedule (`catalog`) | Типы билетов и цены |
| `time_slots` | Catalog & Schedule (`catalog`) | Слоты посещения и вместимость |
| `orders` | Sales & Reservations (`sales`) | Заказы |
| `order_items` | Sales & Reservations (`sales`) | Позиции заказа: тип билета × количество × цена |
| `reservations` | Sales & Reservations (`sales`) | Временные резервы ёмкости (15 минут) |
| `tickets` | Ticketing & QR (`ticketing`) | Выпущенные билеты с QR-кодом |
| `payments` | Payments (`payments`) | Платёжные операции и попытки оплаты |
| `refunds` | Payments (`payments`) | Возвраты средств |
| `notifications` | Notifications (`notify`) | Отправленные и запланированные уведомления |
| `ticket_validations` | Access Control (`access`) | Решения по QR на турникете |
| `turnstile_events` | Access Control (`access`) | Фактические события прохода |
| `audit_log` | Admin & Support | Журнал действий администраторов и поддержки |
| `export_jobs` | Analytics & Reporting (`analytics`) | Задачи выгрузки отчётов |

Первые десять — сущности предметной области (покупка, оплата, проход, возврат).
Последние четыре — вспомогательные: три append-only журнала и очередь выгрузок.

## 2. Соответствие логических и физических типов

| Логический тип | Физический тип | Правило |
|----------------|----------------|---------|
| `bigint` (PK) | `BIGINT GENERATED ALWAYS AS IDENTITY` | Суррогатный ключ, автоинкремент |
| `text` с закрытым перечнем | `VARCHAR(n)` + `CHECK` | Статусы, роли, коды, причины |
| `text` без ограничения длины | `TEXT` | `qr_code` — подписанное значение |
| `numeric` | `NUMERIC(12,2)` | Деньги: точная десятичная арифметика |
| `char(3)` | `CHAR(3)` | Код валюты (`RUB`) |
| `timestamptz` | `TIMESTAMPTZ` | Момент времени с часовым поясом |
| `date` / `time` | `DATE` / `TIME` | Дата посещения, границы слота |
| `int` | `INT` | Счётчики: вместимость, количество, попытки |
| `boolean` | `BOOLEAN` | Флаги |

Именование — по [каталогу сущностей](entities/README.md): `snake_case`,
первичный ключ `id`, внешний ключ `<сущность>_id`, время — суффикс `_at`.

## 3. Атрибуты и типы данных

«Обязателен» = `NOT NULL`. Ключи: PK — первичный, FK — внешний, UK — уникальный.

### 3.1. `users`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор пользователя |
| `email` | VARCHAR(255) | да | UK | Вход и отправка билетов; один аккаунт на e-mail |
| `password_hash` | VARCHAR(255) | да | | Хеш Argon2id; сам пароль не хранится |
| `role` | VARCHAR(20) | да | | `visitor`, `admin`, `support` |
| `status` | VARCHAR(20) | да | | `active`, `blocked`, `deleted` |
| `marketing_opt_in` | BOOLEAN | да | | Согласие на маркетинговые сообщения |
| `created_at` | TIMESTAMPTZ | да | | Дата регистрации |

Гостевая покупка допускается: у заказа `visitor_id = null`, связь с покупателем —
через e-mail заказа.

### 3.2. `ticket_types`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор типа |
| `code` | VARCHAR(32) | да | UK | Машинный код: `adult`, `child`, `family` |
| `name` | VARCHAR(100) | да | | Отображаемое название |
| `price` | NUMERIC(12,2) | да | | Цена, `CHECK (price >= 0)` |
| `category` | VARCHAR(32) | да | | Категория для аналитики |
| `active` | BOOLEAN | да | | Признак доступности для продажи |

### 3.3. `time_slots`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор слота |
| `visit_date` | DATE | да | | Дата посещения |
| `start_time` | TIME | да | | Начало слота |
| `end_time` | TIME | да | | Конец слота, `CHECK (end_time > start_time)` |
| `capacity` | INT | да | | Максимум билетов, `CHECK (capacity > 0)` |
| `booked` | INT | да | | Продано + зарезервировано, по умолчанию 0 |
| `status` | VARCHAR(20) | да | | `open`, `closed`, `sold_out` |

Инвариант `booked <= capacity` обеспечивается атомарным
`UPDATE ... WHERE booked + :n <= capacity` (FR-01, NFR-02).

### 3.4. `orders`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор заказа |
| `public_id` | VARCHAR(16) | да | UK | Отображаемый номер `ZT-004512` |
| `visitor_id` | BIGINT | нет | FK → `users` | Покупатель; null для гостевой покупки |
| `email` | VARCHAR(255) | да | | Куда отправить билет |
| `status` | VARCHAR(20) | да | | `pending`, `paid`, `partially_refunded`, `canceled`, `refunded`, `expired` |
| `total_amount` | NUMERIC(12,2) | да | | Сумма заказа, `CHECK (total_amount >= 0)` |
| `currency` | CHAR(3) | да | | По умолчанию `RUB` |
| `reservation_expires_at` | TIMESTAMPTZ | нет | | Конец временного резерва (15 минут) |
| `created_at` | TIMESTAMPTZ | да | | Дата создания |

Статус `partially_refunded` — из статусной модели логической модели и webhook
«возврат выполнен» в API платежей.

### 3.5. `order_items`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор позиции |
| `order_id` | BIGINT | да | FK → `orders` | Заказ |
| `ticket_type_id` | BIGINT | да | FK → `ticket_types` | Тип билета |
| `quantity` | INT | да | | Количество, `CHECK (quantity > 0)` |
| `unit_price` | NUMERIC(12,2) | да | | Цена на момент покупки |

Ассоциативная сущность для связи M:M `orders` ↔ `ticket_types` (раздел 4.3).
`UNIQUE (order_id, ticket_type_id)` — одна позиция на тип билета в заказе.
Цена фиксируется в позиции: изменение прайса не переписывает историю.

### 3.6. `reservations`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор резерва |
| `slot_id` | BIGINT | да | FK → `time_slots` | Слот |
| `order_id` | BIGINT | да | FK → `orders` | Заказ |
| `quantity` | INT | да | | Зарезервировано билетов, `CHECK (quantity > 0)` |
| `expires_at` | TIMESTAMPTZ | да | | Истечение резерва (15 минут) |
| `state` | VARCHAR(20) | да | | `active`, `confirmed`, `expired` |

### 3.7. `tickets`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор билета |
| `order_id` | BIGINT | да | FK → `orders` | Заказ |
| `slot_id` | BIGINT | да | FK → `time_slots` | Слот посещения |
| `ticket_type_id` | BIGINT | да | FK → `ticket_types` | Тип билета |
| `qr_code` | TEXT | да | UK | Подписанное значение QR; уникальный индекс |
| `status` | VARCHAR(20) | да | | `issued`, `used`, `refunded`, `canceled` |
| `issued_at` | TIMESTAMPTZ | да | | Момент выпуска |
| `used_at` | TIMESTAMPTZ | нет | | Момент прохода |

Билет даёт право на однократный проход (FR-04, FR-06). Переход `used → issued`
запрещён.

### 3.8. `payments`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор платежа |
| `order_id` | BIGINT | да | FK → `orders` | Заказ |
| `provider` | VARCHAR(32) | да | | Идентификатор шлюза |
| `provider_payment_id` | VARCHAR(64) | да | UK | Идентификатор в шлюзе |
| `amount` | NUMERIC(12,2) | да | | Сумма, `CHECK (amount > 0)` |
| `currency` | CHAR(3) | да | | По умолчанию `RUB` |
| `method` | VARCHAR(20) | да | | `card`, `apple_pay`; `sbp` зарезервирован |
| `status` | VARCHAR(20) | да | | `created`, `succeeded`, `failed`, `refunded`, `expired` |
| `idempotency_key` | VARCHAR(64) | да | UK | Ключ повторяемости (UUID v4) |
| `failure_code` | VARCHAR(64) | нет | | Код отказа шлюза при `failed` |
| `receipt_fiscal_id` | VARCHAR(64) | нет | | Фискальный признак чека |
| `receipt_url` | VARCHAR(512) | нет | | Ссылка на чек |
| `created_at` | TIMESTAMPTZ | да | | Создание попытки |
| `paid_at` | TIMESTAMPTZ | нет | | Подтверждение оплаты |

Поля `failure_code`, `receipt_*`, `paid_at` — из
[спецификации API платежей](../06-api/payments-api.md); чек формирует шлюз
(глоссарий, «Фискальный чек»). По одному заказу возможны несколько попыток
оплаты, но не более одной активной (раздел 4.4).

### 3.9. `refunds`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор заявки |
| `payment_id` | BIGINT | да | FK → `payments` | Исходный платёж |
| `ticket_id` | BIGINT | да | FK → `tickets` | Возвращаемый билет |
| `amount` | NUMERIC(12,2) | да | | Сумма возврата, `CHECK (amount > 0)` |
| `reason` | VARCHAR(32) | да | | `visitor_request`, `slot_canceled`, `duplicate_payment`, `payment_after_expiry` |
| `status` | VARCHAR(20) | да | | `requested`, `approved`, `rejected`, `processing`, `succeeded`, `failed` |
| `requested_by` | BIGINT | нет | FK → `users` | Инициатор; null для гостя |
| `requested_at` | TIMESTAMPTZ | да | | Время заявки |
| `decided_at` | TIMESTAMPTZ | нет | | Время решения поддержки |
| `provider_refund_id` | VARCHAR(64) | нет | UK | Идентификатор возврата в шлюзе |
| `comment` | VARCHAR(512) | нет | | Комментарий поддержки |

Перечни `reason` и `status` зафиксированы в API платежей; логическая модель
требует синхронизации (см. [payments-api.md](../06-api/payments-api.md), раздел 12).
Один открытый возврат на билет (FR-08). Связь заявки с несколькими билетами —
открытый вопрос (раздел 7).

### 3.10. `notifications`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор уведомления |
| `order_id` | BIGINT | да | FK → `orders` | Заказ |
| `channel` | VARCHAR(10) | да | | `email`, `sms` |
| `template` | VARCHAR(64) | да | | Шаблон сообщения |
| `recipient` | VARCHAR(255) | да | | E-mail или телефон |
| `status` | VARCHAR(20) | да | | `queued`, `sent`, `delivered`, `bounced`, `failed` |
| `attempts` | INT | да | | Число попыток отправки, по умолчанию 0 |
| `idempotency_key` | VARCHAR(64) | да | UK | Одно событие — одно письмо |

### 3.11. `ticket_validations`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор проверки |
| `ticket_id` | BIGINT | да | FK → `tickets` | Проверяемый билет |
| `turnstile_id` | VARCHAR(32) | да | | Идентификатор турникета |
| `scanned_at` | TIMESTAMPTZ | да | | Момент сканирования |
| `decision` | VARCHAR(10) | да | | `OPEN`, `DENY` |
| `reason` | VARCHAR(64) | нет | | Причина отказа, например `ALREADY_USED` |

Append-only: исправление — новой записью (FR-06).

### 3.12. `turnstile_events`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор события |
| `turnstile_id` | VARCHAR(32) | да | | Идентификатор турникета |
| `ticket_id` | BIGINT | да | FK → `tickets` | Билет прохода |
| `occurred_at` | TIMESTAMPTZ | да | | Момент прохода |
| `offline` | BOOLEAN | да | | Пришло из офлайн-очереди |

Append-only. Фактический проход, в том числе из офлайн-очереди турникета.

### 3.13. `audit_log`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор записи |
| `actor_id` | BIGINT | да | FK → `users` | Кто выполнил действие |
| `action` | VARCHAR(64) | да | | Действие |
| `entity` | VARCHAR(64) | да | | Тип объекта |
| `entity_id` | BIGINT | да | | Идентификатор объекта |
| `at` | TIMESTAMPTZ | да | | Момент действия |

Append-only, хранение 3 года (NFR-05).

### 3.14. `export_jobs`

| Атрибут | Тип | Обязателен | Ключ | Описание |
|---------|-----|------------|------|----------|
| `id` | BIGINT | да | PK | Идентификатор задачи |
| `admin_id` | BIGINT | да | FK → `users` | Заказчик выгрузки |
| `period_from` | DATE | да | | Начало периода |
| `period_to` | DATE | да | | Конец периода |
| `format` | VARCHAR(10) | да | | Формат выгрузки |
| `status` | VARCHAR(20) | да | | `queued`, `running`, `done`, `failed` |
| `file_url` | VARCHAR(512) | нет | | Ссылка на готовый файл |

## 4. Связи: типы и реализация

### 4.1. Сводная таблица

| № | Связь | Тип | Реализация |
|---|-------|-----|------------|
| 1 | `users` — `orders` | 1:M | FK `orders.visitor_id`; null для гостя |
| 2 | `orders` — `order_items` | 1:M (1..*) | FK `order_items.order_id` |
| 3 | `ticket_types` — `order_items` | 1:M | FK `order_items.ticket_type_id` |
| 4 | `orders` — `ticket_types` | M:M | Ассоциативная таблица `order_items` |
| 5 | `orders` — `payments` | 1:M | FK `payments.order_id` + частичный уникальный индекс |
| 6 | `orders` — `reservations` | 1:M | FK `reservations.order_id` |
| 7 | `time_slots` — `reservations` | 1:M | FK `reservations.slot_id` |
| 8 | `orders` — `tickets` | 1:M | FK `tickets.order_id` |
| 9 | `time_slots` — `tickets` | 1:M | FK `tickets.slot_id` |
| 10 | `ticket_types` — `tickets` | 1:M | FK `tickets.ticket_type_id` |
| 11 | `payments` — `refunds` | 1:M | FK `refunds.payment_id` |
| 12 | `tickets` — `refunds` | 1:M | FK `refunds.ticket_id` |
| 13 | `users` — `refunds` | 1:M | FK `refunds.requested_by`; null для гостя |
| 14 | `orders` — `notifications` | 1:M | FK `notifications.order_id` |
| 15 | `tickets` — `ticket_validations` | 1:M | FK `ticket_validations.ticket_id` |
| 16 | `tickets` — `turnstile_events` | 1:M | FK `turnstile_events.ticket_id` |
| 17 | `users` — `audit_log` | 1:M | FK `audit_log.actor_id` |
| 18 | `users` — `export_jobs` | 1:M | FK `export_jobs.admin_id` |

### 4.2. Один-ко-многим (1:M)

Основной тип связи в модели. Реализация — внешний ключ на стороне «многие»:
например, `tickets.order_id → orders.id`. Один заказ порождает много билетов,
каждый билет относится ровно к одному заказу.

Правила:

- Финансовые записи не удаляются: FK на `orders`, `payments` — `ON DELETE RESTRICT`,
  отмена выражается статусом.
- Обязательность участия различается: у заказа минимум одна позиция
  (`orders ||--|{ order_items`), но билетов может не быть до оплаты
  (`orders ||--o{ tickets`).
- Гостевая покупка — необязательная связь: `orders.visitor_id` допускает null.

### 4.3. Многие-ко-многим (M:M)

`orders` ↔ `ticket_types`: один заказ содержит несколько типов билетов,
один тип билета встречается в множестве заказов. Прямая связь M:M в реляционной
БД не реализуется — нужна промежуточная таблица.

Реализация — `order_items` с двумя внешними ключами:

| Поле | Роль |
|------|------|
| `order_id` | FK → `orders`, часть составного уникального ключа |
| `ticket_type_id` | FK → `ticket_types`, часть составного уникального ключа |
| `quantity`, `unit_price` | Собственные атрибуты связи |

Это ассоциативная сущность, а не чистая связка: у неё есть собственный PK
и атрибуты (количество, цена на момент покупки). `UNIQUE (order_id, ticket_type_id)`
запрещает две позиции одного типа в заказе.

Потенциальный второй M:M — `refunds` ↔ `tickets`: API принимает список
`ticketIds` в одной заявке. В текущей модели заявка ссылается на один билет
(`refunds.ticket_id`); необходимость ассоциативной таблицы `refund_items` —
открытый вопрос (раздел 7).

### 4.4. Один-к-одному (1:1)

Строгих связей 1:1 в модели нет. Если такая связь появится, она реализуется
внешним ключом с ограничением `UNIQUE` либо общим первичным ключом у обеих таблиц.

Ближайший случай — `orders` — `payments`. В логической модели связь была показана
как 1:0..1, но по глоссарию и API платежей заказ имеет несколько попыток оплаты
(неуспешные попытки не удаляются), то есть 1:M. Диаграмма логической модели
исправлена на `1:M`. Бизнес-правило «не более одного активного платежа» —
не 1:1, а частичный уникальный индекс (раздел 5).

## 5. Ограничения целостности

| Ограничение | Тип | Назначение |
|-------------|-----|------------|
| `users.email` | UNIQUE | Один аккаунт на e-mail |
| `tickets.qr_code` | UNIQUE | Нельзя выпустить дубль билета |
| `payments.idempotency_key` | UNIQUE | Защита от двойного списания |
| `payments.provider_payment_id` | UNIQUE | Один платёж шлюза — одна запись |
| `notifications.idempotency_key` | UNIQUE | Одно событие — одно письмо |
| `order_items (order_id, ticket_type_id)` | UNIQUE | Одна позиция на тип билета в заказе |
| `payments (order_id) WHERE status IN ('created', 'succeeded')` | Частичный UNIQUE | Не более одной активной и одной успешной попытки на заказ |
| `refunds (ticket_id) WHERE status IN ('requested', 'approved', 'processing')` | Частичный UNIQUE | Один открытый возврат на билет |
| `booked <= capacity` | CHECK + атомарный UPDATE | Нет перепродажи ёмкости |
| `total_amount >= 0`, `quantity > 0`, `amount > 0` | CHECK | Нет отрицательных сумм и количеств |
| `refunds.amount <= payments.amount` | Триггер / логика приложения | Нельзя вернуть больше, чем заплатили (межтабличное правило) |
| FK на `orders`, `payments` | ON DELETE RESTRICT | Финансовые записи не удаляются |

Перечисленные значения статусов и ролей ограничиваются `CHECK`-выражениями
со списком допустимых значений.

## 6. Индексы

Индексы для типовых запросов (история покупок, поиск истёкших резервов,
расписание, сверка со шлюзом) зафиксированы в
[логической модели, раздел 6](logical-data-model.md#6-индексы) и не дублируются.
Частичные уникальные индексы из раздела 5 одновременно обслуживают проверки
«активный платёж по заказу» и «открытый возврат по билету».

## 7. Открытые вопросы

| Вопрос | Кому | Статус |
|--------|------|--------|
| Заявка на возврат по нескольким билетам (`ticketIds` в API): нужна ли ассоциативная таблица `refund_items` (M:M `refunds` ↔ `tickets`)? | Product Owner | Открыт |
| Метод `sbp` зарезервирован в модели, но не включён в API — оставлять ли в перечне `payments.method`? | Администрация | Открыт |
| Нужна ли отдельная сущность «семейный билет» с составом участников? | Product Owner | Открыт (из логической модели) |

## Связанные документы

- [Логическая модель данных](logical-data-model.md)
- [Каталог сущностей](entities/README.md)
- [SQL-скрипт и примеры запросов](sql-examples.md)
- [ERD-диаграмма Crow's Foot](../../../diagrams/erd-zooticket.md)
- [Спецификация API платежей](../06-api/payments-api.md)
- [Глоссарий](../00-context/glossary.md)
- [Индекс диаграмм](../../diagrams/README.md)

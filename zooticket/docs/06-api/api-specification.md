# Спецификация API ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.2 |
| Дата | 2026-12-17 |
| Стиль | REST/JSON, версионирование в пути |
| Базовый URL | `https://api.zooticket.example/api/v1` |
| Машинночитаемый контракт | [openapi.yaml](openapi.yaml) — полный контракт системы (OpenAPI 3.0.3): каталог, заказы, платежи, возвраты, билеты, контроль доступа, аналитика, служебные операции |

Документ описывает публичный и внутренний HTTP API. Машинночитаемый
контракт ведётся в OpenAPI 3.0.3; этот файл объясняет соглашения и ключевые
сценарии, но при расхождении приоритет у OpenAPI.

## 1. Общие соглашения

| Соглашение | Правило |
|------------|---------|
| Формат | JSON, `Content-Type: application/json; charset=utf-8` |
| Аутентификация | `Authorization: Bearer <JWT>` для всех закрытых методов |
| Версионирование | `/api/v1`; ломающие изменения — только в `/api/v2` |
| Идентификаторы | Внутренние — числа, публичные номера — `ZT-004512` |
| Время | ISO-8601 с часовым поясом, `2026-11-15T12:00:00+03:00` |
| Деньги | Число с двумя знаками + код валюты отдельным полем |
| Пагинация | `?limit=` (по умолчанию 20, максимум 100) и `?cursor=` |
| Сортировка | `?sort=created_at:desc` |
| Идемпотентность | `Idempotency-Key` в заголовке для `POST`, создающих сущности |
| Ограничение частоты | 429 при превышении; заголовки `X-RateLimit-*` |
| Формат ошибок | Problem Details (RFC 9457): `type`, `title`, `status`, `detail`, `instance`, `code` |

### 1.1. Аутентификация и роли

| Метод | Доступ | Описание |
|-------|--------|----------|
| `POST /auth/register` | публичный | Регистрация посетителя |
| `POST /auth/login` | публичный | Вход по e-mail и паролю, возвращает JWT + refresh |
| `POST /auth/refresh` | по refresh-токену | Обновление access-токена |
| `POST /auth/logout` | любой авторизованный | Отзыв refresh-токена |

Роли: `visitor` — свои заказы и билеты; `support` — заказы и возвраты всех
посетителей; `admin` — каталог, аналитика, выгрузки, настройки.

### 1.2. Коды ошибок

| HTTP | `code` | Когда |
|------|--------|-------|
| 400 | `VALIDATION_ERROR` | Неверный формат или обязательное поле отсутствует |
| 401 | `UNAUTHORIZED` | Нет токена или он истёк |
| 403 | `FORBIDDEN` | Роль не даёт прав на операцию |
| 404 | `NOT_FOUND` | Сущность не найдена |
| 409 | `SLOT_CAPACITY_EXCEEDED` | Запрошено больше билетов, чем осталось |
| 409 | `ORDER_NOT_PAYABLE` | Заказ уже оплачен, отменён или истёк |
| 409 | `REFUND_NOT_ALLOWED` | Нарушено правило возврата |
| 409 | `PAYMENT_IN_PROGRESS` | Платёж по заказу уже идёт (повтор с другим методом/ключом) |
| 409 | `IDEMPOTENCY_KEY_REUSED` | Тот же `Idempotency-Key` с другим телом запроса |
| 422 | `PAYMENT_INSUFFICIENT_FUNDS` | Недостаточно средств на карте |
| 422 | `PAYMENT_3DS_FAILED` | Подтверждение 3-D Secure не пройдено |
| 422 | `UNSUPPORTED_PAYMENT_METHOD` | Способ оплаты не поддерживает данный шлюз |
| 422 | `UNSUPPORTED_CURRENCY` | Валюта платежа не поддерживается (поддерживается только RUB) |
| 422 | `PAYMENT_DECLINED` | Шлюз отклонил платёж |
| 429 | `RATE_LIMITED` | Превышено ограничение частоты |
| 500 | `INTERNAL_ERROR` | Непредвиденная ошибка; `traceId` в теле |
| 502 | `PROVIDER_UNAVAILABLE` | Платёжный шлюз недоступен |
| 504 | `PAYMENT_TIMEOUT` | Истёк таймаут ожидания ответа шлюза; результат восстанавливает воркер сверки |

## 2. Каталог и расписание (Catalog & Schedule)

| Метод | Путь | Назначение | Роли |
|-------|------|------------|------|
| GET | `/ticket-types` | Список активных типов билетов с ценами | все |
| GET | `/slots?date=2026-11-15` | Слоты на дату с остатком мест | все |
| GET | `/slots/{slotId}` | Детали слота | все |
| POST | `/admin/slots` | Создать слот | admin |
| PATCH | `/admin/slots/{slotId}` | Изменить вместимость или закрыть слот | admin |
| POST | `/admin/ticket-types` | Создать тип билета | admin |
| PATCH | `/admin/ticket-types/{id}` | Изменить цену или категорию | admin |

Пример ответа `GET /slots?date=2026-11-15`:

```json
{
  "items": [
    { "id": 1187, "startAt": "2026-11-15T12:00:00+03:00", "endAt": "2026-11-15T14:00:00+03:00",
      "capacity": 300, "remaining": 47, "status": "open" }
  ],
  "nextCursor": null
}
```

## 3. Заказы (Sales & Reservations)

| Метод | Путь | Назначение | Роли |
|-------|------|------------|------|
| POST | `/orders` | Создать заказ и зарезервировать ёмкость | visitor, гость |
| GET | `/orders` | История заказов текущего пользователя | visitor |
| GET | `/orders/{orderId}` | Детали заказа | владелец, support, admin |
| POST | `/orders/{orderId}/cancel` | Отменить неоплаченный заказ | владелец, support |
| GET | `/admin/orders` | Поиск заказов по фильтрам | support, admin |

Создание заказа:

```json
{
  "slotId": 1187,
  "email": "visitor@example.com",
  "items": [
    { "ticketTypeId": 1, "quantity": 2 },
    { "ticketTypeId": 2, "quantity": 1 }
  ]
}
```

Ответ `201 Created`:

```json
{
  "id": 88301,
  "publicId": "ZT-004512",
  "status": "pending",
  "totalAmount": { "value": 1500.00, "currency": "RUB" },
  "reservationExpiresAt": "2026-11-15T10:05:00+03:00",
  "paymentUrl": "https://pay.provider.example/checkout/9f21c"
}
```

Правило: каждый `POST /orders` атомарно проверяет и увеличивает `booked`
у слота. При нехватке мест — `409 SLOT_CAPACITY_EXCEEDED` с полем
`details.remaining`, чтобы клиент мог предложить меньшее количество.

Для гостевой покупки ответ дополнительно содержит `orderToken` — токен доступа
только к этому заказу; он передаётся в заголовке `X-Order-Token` при оплате
и возврате. Для авторизованного посетителя поле равно `null`.

## 4. Платежи (Payments)

| Метод | Путь | Назначение | Роли |
|-------|------|------------|------|
| POST | `/payments` | Инициировать платёж по заказу | владелец заказа, гость |
| GET | `/payments/{paymentId}` | Статус платежа | владелец, support, admin |
| GET | `/payments?orderId=` | Все попытки оплаты по заказу | владелец, support, admin |
| POST | `/webhooks/payments` | Приём событий шлюза (подпись) | шлюз |
| POST | `/refunds` | Запросить возврат | visitor |
| GET | `/refunds/{refundId}` | Статус заявки на возврат | владелец, support, admin |
| POST | `/admin/refunds/{refundId}/approve` | Одобрить возврат | support, admin |
| POST | `/admin/refunds/{refundId}/reject` | Отклонить возврат с причиной | support, admin |

Webhook — единственный источник истины о статусе платежа. Обработчик проверяет
подпись, сверяет сумму с заказом и идемпотентен по `providerPaymentId`.

Детали контракта — запросы, ответы, статусы, коды ошибок, правила
идемпотентности и сценарии — в [спецификации API платежей](payments-api.md)
и машинночитаемом контракте [openapi.yaml](openapi.yaml)
(теги `Auth`, `Catalog`, `Orders`, `Payments`, `Refunds`, `Tickets`, `Access`, `Analytics`, `Webhooks`, `System`).

## 5. Билеты (Ticketing & QR)

| Метод | Путь | Назначение | Роли |
|-------|------|------------|------|
| GET | `/tickets?orderId=88301` | Билеты заказа | владелец, support |
| GET | `/tickets/{ticketId}` | Данные билета и QR | владелец, support |
| GET | `/tickets/{ticketId}/pdf` | PDF-билет со ссылкой ограниченного срока | владелец |
| POST | `/admin/tickets/{ticketId}/reissue` | Перевыпуск билета (утеря, смена e-mail) | support, admin |

## 6. Контроль доступа (Access Control)

| Метод | Путь | Назначение | Роли |
|-------|------|------------|------|
| POST | `/turnstile/validate` | Валидация QR на турникете | турникет (mTLS + ключ) |
| GET | `/admin/turnstile/events?from=&to=` | Журнал проходов | support, admin |
| GET | `/admin/turnstile/health` | Состояние турникетов, офлайн-очереди | admin |

Детали контракта, коды отказа и офлайн-режим — в
[интеграции с турникетами](../04-integrations/turnstiles.md).

## 7. Аналитика и выгрузки (Analytics & Reporting)

| Метод | Путь | Назначение | Роли |
|-------|------|------------|------|
| GET | `/admin/analytics/summary?from=&to=&groupBy=` | Сводка: выручка, билеты, разбивка, заполняемость | admin |
| POST | `/admin/analytics/export` | Запустить выгрузку (XLSX/CSV) | admin |
| GET | `/admin/analytics/export/{jobId}` | Статус и ссылка на файл | admin |

`GET /admin/analytics/summary` — пример ответа:

```json
{
  "period": { "from": "2026-11-01", "to": "2026-11-30" },
  "revenue": { "value": 1284000.00, "currency": "RUB" },
  "ticketsSold": 5841,
  "refunds": { "count": 37, "amount": { "value": 41200.00, "currency": "RUB" } },
  "byTicketType": [
    { "ticketTypeId": 1, "name": "Взрослый", "count": 3204, "revenue": 962000.00 },
    { "ticketTypeId": 2, "name": "Детский", "count": 1837, "revenue": 275500.00 },
    { "ticketTypeId": 3, "name": "Семейный", "count": 800, "revenue": 96500.00 }
  ],
  "slotUtilization": { "average": 0.72, "topSlotId": 1187, "worstSlotId": 1190 },
  "dataUpdatedAt": "2026-11-30T21:15:00+03:00"
}
```

Выгрузка асинхронна: `POST /admin/analytics/export` возвращает `202` с `jobId`,
готовый файл доступен по `GET .../export/{jobId}` и дублируется письмом.

## 8. Служебные методы

| Метод | Путь | Назначение |
|-------|------|------------|
| GET | `/health/live` | Проверка живости процесса |
| GET | `/health/ready` | Готовность: БД, Redis, брокер |
| GET | `/metrics` | Метрики Prometheus (внутренняя сеть) |

## 9. Требования к API

| Требование | Значение | Источник |
|------------|----------|----------|
| Время отклика чтения слотов (p95) | ≤ 200 мс | NFR-03 |
| Время отклика создания заказа (p95) | ≤ 500 мс | NFR-03 |
| Время ответа валидации QR (p95) | ≤ 100 мс | NFR-02 |
| Доступность | 99,9% | NFR-01 |
| Защита канала | TLS 1.2+ | NFR-05 |

## 10. Открытые вопросы

| Вопрос | Кому | Статус |
|--------|------|--------|
| Нужны ли публичные вебхуки для партнёров (агентств)? | Product Owner | Открыт |
| Курсоры или offset-пагинация для админских списков? | Команда разработки | Предложение: курсоры |
| Нужен ли GraphQL для админки? | Команда разработки | Решено: нет, REST достаточно |

## Связанные документы

- [Модель данных](../05-data-model/logical-data-model.md)
- [Интеграция: платёжный шлюз](../04-integrations/payment-gateway.md)
- [Интеграция: турникеты](../04-integrations/turnstiles.md)
- [UC-OP-01 — Покупка билета](../02-use-cases/UC-OP-01-purchase-ticket.md)
- [UC-ADM-01 — Аналитика продаж](../02-use-cases/UC-ADM-01-view-sales-analytics.md)
- [Нефункциональные требования](../01-requirements/non-functional-requirements.md)

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-11-01 | Перешивалов Владислав | Первоначальная версия документа |
| 0.2 | 2026-12-17 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |

-- =====================================================================
-- ZooTicket — учебный SQL-скрипт (PostgreSQL 13+)
-- =====================================================================
-- Назначение: создание трёх таблиц и четыре примера запросов:
--   1) покупка нового билета (INSERT);
--   2) пользователи, зарегистрировавшиеся за последние 7 дней;
--   3) сколько всего билетов купил пользователь;
--   4) обновление цены билета (UPDATE).
--
-- Schema: учебное упрощение модели данных ZooTicket (PostgreSQL).
--   В полной модели (zooticket/docs/05-data-model/erd.md) билет ссылается
--   на заказ (tickets.order_id) и слот (tickets.slot_id), а покупатель
--   определяется через заказ (orders.visitor_id). Здесь, чтобы уложить
--   пример в три таблицы, билет напрямую ссылается на покупателя
--   (tickets.user_id). Ключи, связи и статусы совпадают с ERD; типы ниже —
--   физические (PostgreSQL), соответствуют логическим типам модели.
--
-- Безопасность: объекты создаются в отдельной схеме zooticket_demo,
--   реальные данные не затрагиваются. Скрипт можно запускать повторно.
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS zooticket_demo;
SET search_path TO zooticket_demo;

-- Повторный запуск: удаляем таблицы в порядке, обратном зависимостям.
DROP TABLE IF EXISTS tickets;
DROP TABLE IF EXISTS ticket_types;
DROP TABLE IF EXISTS users;

-- ---------------------------------------------------------------------
-- Таблица 1. users — пользователи (посетители, администраторы, поддержка)
-- ---------------------------------------------------------------------
CREATE TABLE users (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email            VARCHAR(255) NOT NULL UNIQUE,          -- один аккаунт на e-mail
    password_hash    VARCHAR(255) NOT NULL,                 -- хеш Argon2id, не пароль
    role             VARCHAR(20)  NOT NULL DEFAULT 'visitor'
                     CHECK (role IN ('visitor', 'admin', 'support')),
    status           VARCHAR(20)  NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'blocked', 'deleted')),
    marketing_opt_in BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()    -- дата регистрации
);

-- ---------------------------------------------------------------------
-- Таблица 2. ticket_types — типы билетов и цены каталога
-- ---------------------------------------------------------------------
CREATE TABLE ticket_types (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code      VARCHAR(32)   NOT NULL UNIQUE,                -- adult / child / family
    name      VARCHAR(100)  NOT NULL,
    price     NUMERIC(12,2) NOT NULL CHECK (price >= 0),    -- точная денежная арифметика
    category  VARCHAR(32)   NOT NULL,                       -- категория для аналитики
    active    BOOLEAN       NOT NULL DEFAULT TRUE           -- доступность для продажи
);

-- ---------------------------------------------------------------------
-- Таблица 3. tickets — выпущенные билеты с QR-кодом
-- ---------------------------------------------------------------------
CREATE TABLE tickets (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT      NOT NULL REFERENCES users (id)        ON DELETE RESTRICT,
    ticket_type_id BIGINT      NOT NULL REFERENCES ticket_types (id) ON DELETE RESTRICT,
    qr_code        TEXT        NOT NULL UNIQUE,             -- подписанное значение QR
    status         VARCHAR(20) NOT NULL DEFAULT 'issued'
                   CHECK (status IN ('issued', 'used', 'refunded', 'canceled')),
    issued_at      TIMESTAMPTZ NOT NULL DEFAULT now(),      -- момент выпуска
    used_at        TIMESTAMPTZ                              -- момент прохода (null до прохода)
);

CREATE INDEX idx_tickets_user_id ON tickets (user_id);      -- ускоряет подсчёт билетов пользователя

-- ---------------------------------------------------------------------
-- Демонстрационные данные
-- ---------------------------------------------------------------------
INSERT INTO ticket_types (code, name, price, category) VALUES
    ('adult',  'Взрослый', 1200.00, 'adult'),
    ('child',  'Детский',   600.00, 'child'),
    ('family', 'Семейный', 2800.00, 'family');

-- password_hash — заведомо учебный placeholder, не настоящий хеш.
-- created_at задан относительно now(), чтобы показать фильтр «7 дней».
INSERT INTO users (email, password_hash, role, created_at) VALUES
    ('alice@example.com', '$argon2id$demo$alice', 'visitor', now() - INTERVAL '2 days'),
    ('boris@example.com', '$argon2id$demo$boris', 'visitor', now() - INTERVAL '6 days'),
    ('carol@example.com', '$argon2id$demo$carol', 'visitor', now() - INTERVAL '10 days'),
    ('admin@example.com', '$argon2id$demo$admin', 'admin',   now() - INTERVAL '40 days');

-- Билеты: у alice 3, у boris 1, у carol и admin — ни одного.
INSERT INTO tickets (user_id, ticket_type_id, qr_code, status) VALUES
    ((SELECT id FROM users WHERE email = 'alice@example.com'),
     (SELECT id FROM ticket_types WHERE code = 'adult'),  'ZT-QR-DEMO-0001', 'issued'),
    ((SELECT id FROM users WHERE email = 'alice@example.com'),
     (SELECT id FROM ticket_types WHERE code = 'adult'),  'ZT-QR-DEMO-0002', 'used'),
    ((SELECT id FROM users WHERE email = 'alice@example.com'),
     (SELECT id FROM ticket_types WHERE code = 'child'),  'ZT-QR-DEMO-0003', 'issued'),
    ((SELECT id FROM users WHERE email = 'boris@example.com'),
     (SELECT id FROM ticket_types WHERE code = 'family'), 'ZT-QR-DEMO-0004', 'issued');

-- =====================================================================
-- Запрос 1. Покупка — добавление нового билета
-- =====================================================================
-- Тип билета выбирается по коду, покупатель — по e-mail (подзапросы).
-- QR генерируется уникальным значением; issued_at проставляется DEFAULT now().
-- RETURNING возвращает id и QR созданного билета.
INSERT INTO tickets (user_id, ticket_type_id, qr_code, status)
VALUES (
    (SELECT id FROM users        WHERE email = 'alice@example.com'),
    (SELECT id FROM ticket_types WHERE code  = 'adult'),
    'ZT-' || gen_random_uuid()::text,
    'issued'
)
RETURNING id, qr_code, issued_at;

-- =====================================================================
-- Запрос 2. Пользователи, зарегистрировавшиеся за последние 7 дней
-- =====================================================================
-- now() - INTERVAL '7 days' — скользящее окно ровно в 7 суток.
SELECT id, email, role, created_at
FROM users
WHERE created_at >= now() - INTERVAL '7 days'
ORDER BY created_at DESC;

-- =====================================================================
-- Запрос 3. Сколько всего билетов купил пользователь
-- =====================================================================
-- Вариант А. По конкретному пользователю (здесь id = 1, alice).
SELECT count(*) AS tickets_bought
FROM tickets
WHERE user_id = 1;

-- Вариант Б. По всем пользователям сразу.
-- LEFT JOIN сохраняет пользователей без билетов; count(t.id) считает только
-- существующие билеты (count(*) дал бы 1 для пользователя без билетов).
SELECT u.id, u.email, count(t.id) AS tickets_bought
FROM users u
LEFT JOIN tickets t ON t.user_id = u.id
GROUP BY u.id, u.email
ORDER BY tickets_bought DESC, u.id;

-- =====================================================================
-- Запрос 4. Обновить цену билета
-- =====================================================================
-- Меняется цена каталога ticket_types.price (функция администратора).
-- В полной модели цена уже купленных билетов зафиксирована в
-- order_items.unit_price и не переписывается изменением прайса.
UPDATE ticket_types
SET price = 1500.00
WHERE code = 'adult'
RETURNING id, code, name, price;

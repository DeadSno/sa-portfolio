# UML Sequence Diagram — UC-ADM-01 Просмотр аналитики продаж

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-12-17 |
| Нотация | UML 2.5 Sequence Diagram |

Сценарий — [UC-ADM-01](../zooticket/docs/02-use-cases/UC-ADM-01-view-sales-analytics.md): администратор с ролью admin открывает аналитику, по умолчанию за текущий месяц; период валидируется (начало раньше конца, не длиннее 12 месяцев), агрегаты читаются из аналитических read-моделей, выгрузка — XLSX/CSV с записью в аудит. Альтернативы: 3а — невалидный период, 5а — нет данных, 4б — витрина устарела больше чем на 15 минут, исключение 7б — большая выгрузка уходит асинхронно на e-mail.

## 1. PlantUML — основной артефакт

```plantuml
@startuml sequence-analytics

skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam ParticipantBorderColor #37474F
skinparam ActorBorderColor #37474F

actor "Администратор" as Admin
participant "SPA (браузер)" as SPA
participant "API ZooTicket\n(модуль Analytics)" as API
database "Аналитические\nread-модели (витрина)" as DWH
participant "Сервис экспорта" as Export

Admin -> SPA : открыть раздел «Аналитика»
SPA -> API : GET /analytics/sales (период по умолчанию — текущий месяц)
API -> DWH : запрос агрегатов за период
DWH --> API : выручка, число билетов, по типам,\nзаполняемость слотов, возвраты
API --> SPA : агрегаты

alt 3а. Период невалиден (конец раньше начала или длиннее 12 месяцев)
  API --> SPA : ошибка валидации периода
  SPA --> Admin : показать ошибку, период не изменён
else 5а. Данных за период нет
  API --> SPA : нули по всем показателям
  SPA --> Admin : сообщение «нет данных», выгрузка отключена
end

opt 4б. Витрина устарела больше чем на 15 минут
  DWH --> API : метка времени последнего обновления
  API --> SPA : баннер «данные могут быть устаревшими»
end

Admin -> SPA : изменить период / разрез показателей
SPA -> API : GET /analytics/sales?from=…&to=…&slice=…
API -> DWH : запрос агрегатов за новый период
DWH --> API : агрегаты
API --> SPA : обновлённые показатели

Admin -> SPA : выгрузить отчёт (XLSX/CSV)
SPA -> API : POST /analytics/export
API -> Export : сформировать файл отчёта
alt не более 100 000 строк
  Export --> SPA : файл отчёта
else 7б. Больше 100 000 строк
  Export --> Admin : ссылка на файл отправлена по e-mail (асинхронно)
end
API -> API : запись операции в аудит-лог

@enduml
```

## 2. Mermaid — предпросмотр

```mermaid
sequenceDiagram
    actor Admin as Администратор
    participant SPA as SPA (браузер)
    participant API as API ZooTicket (Analytics)
    participant DWH as Аналитические read-модели
    participant Export as Сервис экспорта

    Admin->>SPA: открыть раздел «Аналитика»
    SPA->>API: GET /analytics/sales (текущий месяц)
    API->>DWH: запрос агрегатов за период
    DWH-->>API: выручка, билеты, заполняемость, возвраты
    API-->>SPA: агрегаты

    alt 3а. Период невалиден (>12 мес или конец раньше начала)
        API-->>SPA: ошибка валидации периода
        SPA-->>Admin: показать ошибку
    else 5а. Данных за период нет
        API-->>SPA: нули по показателям
        SPA-->>Admin: «нет данных», выгрузка отключена
    end

    opt 4б. Витрина устарела > 15 минут
        API-->>SPA: баннер «данные могут быть устаревшими»
    end

    Admin->>SPA: изменить период / разрез
    SPA->>API: GET /analytics/sales?from=…&to=…
    API->>DWH: запрос агрегатов
    DWH-->>API: агрегаты
    API-->>SPA: обновлённые показатели

    Admin->>SPA: выгрузить отчёт (XLSX/CSV)
    SPA->>API: POST /analytics/export
    API->>Export: сформировать файл
    alt до 100 000 строк
        Export-->>SPA: файл отчёта
    else 7б. Больше 100 000 строк
        Export-->>Admin: ссылка отправлена по e-mail
    end
    API->>API: запись в аудит-лог
```

## Связанные документы

- [UC-ADM-01 — Просмотр аналитики продаж](../zooticket/docs/02-use-cases/UC-ADM-01-view-sales-analytics.md)
- [Архитектурный стиль](../zooticket/docs/09-architecture/architecture-style.md)
- [Индекс диаграмм](../zooticket/diagrams/README.md)

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-12-17 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |

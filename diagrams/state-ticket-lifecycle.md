# UML State Machine Diagram — Жизненный цикл билета

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-11-01 |
| Нотация | UML 2.5 State Machine Diagram |

## 1. PlantUML — основной артефакт

Переходы подписаны по формату `Событие [Условие] / Действие`, действие входа в состояние `Paid` — `entry / generateQR()`.

```plantuml
@startuml state-ticket-lifecycle
skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam ArrowColor #37474F
skinparam StateBackgroundColor #FAFAFA
skinparam StateBorderColor #37474F
skinparam noteBackgroundColor #FFF8E1
skinparam noteBorderColor #F9A825

[*] --> Reserved : Посетитель нажал «Оплатить»

Reserved --> Cancelled : Истекло время на оплату [15 минут]
Reserved --> Cancelled : Отказ платёжного шлюза
Reserved --> Paid : Оплата [успешна] / Сгенерировать QR

Paid : entry / generateQR()

Paid --> Refunded : Оформление возврата [> 2 часов до визита] / refund()
Paid --> Used : Сканирование QR на турникете [время слота совпадает] / markAsUsed()
Paid --> Expired : Время слота прошло [билет не использован]

Cancelled --> [*]
Refunded --> [*]
Used --> [*]
Expired --> [*]

note right of Reserved
  Время на оплату — 15 минут.
  Если не оплачено, статус меняется на Отменен.
end note
@enduml
```

## 2. Mermaid — предпросмотр

```mermaid
stateDiagram-v2
    [*] --> Reserved : Посетитель нажал «Оплатить»
    Reserved --> Cancelled : Истекло время на оплату [15 минут]
    Reserved --> Cancelled : Отказ платёжного шлюза
    Reserved --> Paid : Оплата [успешна]
    Paid : entry / generateQR()
    Paid --> Refunded : Оформление возврата [> 2 часов до визита]
    Paid --> Used : Сканирование QR на турникете [время слота совпадает]
    Paid --> Expired : Время слота прошло [билет не использован]
    Cancelled --> [*]
    Refunded --> [*]
    Used --> [*]
    Expired --> [*]
    note right of Reserved : Время на оплату — 15 минут. Если не оплачено, статус меняется на Отменен
```

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-11-01 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |

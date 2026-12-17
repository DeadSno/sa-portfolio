# UML Use Case Diagram — ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-12-17 |
| Нотация | UML 2.5 Use Case Diagram |

Пузыри — только существующие документы use case. UC возврата билета ещё не написан (задача T-14 в бэклоге), поэтому пузырём не показан: актор «Служба поддержки» появится после написания UC.

## 1. PlantUML — основной артефакт

```plantuml
@startuml use-case-zooticket

skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam usecaseBackgroundColor #E3F2FD
skinparam usecaseBorderColor #37474F
skinparam actorBorderColor #37474F
skinparam rectangleBorderColor #37474F

left to right direction

actor "Посетитель" as Visitor
actor "Администратор" as Admin

rectangle "ZooTicket" {
  usecase "UC-OP-01\nПокупка билета онлайн" as UC1
  usecase "UC-ADM-01\nПросмотр аналитики продаж" as UC2
}

Visitor --> UC1
Admin --> UC2

@enduml
```

## 2. Mermaid — предпросмотр

Mermaid не имеет нативного `useCaseDiagram`, поэтому предпросмотр — упрощённый `flowchart`: овал = use case, прямоугольник = актор, рамка = граница системы.

```mermaid
flowchart LR
    V["Посетитель"] --> UC1(["UC-OP-01\nПокупка билета онлайн"])
    A["Администратор"] --> UC2(["UC-ADM-01\nПросмотр аналитики продаж"])
    subgraph SYS["Система ZooTicket"]
        UC1
        UC2
    end
    classDef actor fill:#ffffff,color:#000000,stroke:#37474F,stroke-width:1px
    classDef usecase fill:#E3F2FD,color:#000000,stroke:#37474F,stroke-width:1px
    class V,A actor
    class UC1,UC2 usecase
```

## Связанные документы

- [UC-OP-01 — Покупка билета онлайн](../zooticket/docs/02-use-cases/UC-OP-01-purchase-ticket.md)
- [UC-ADM-01 — Просмотр аналитики продаж](../zooticket/docs/02-use-cases/UC-ADM-01-view-sales-analytics.md)
- [Индекс диаграмм](../zooticket/diagrams/README.md)

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-12-17 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |

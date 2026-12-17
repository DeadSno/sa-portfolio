# UML Activity Diagram — Онлайн-возврат билета

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.6 |
| Дата | 2026-11-01 |
| Нотация | UML 2.5 Activity Diagram |

## 1. PlantUML — основной артефакт

Дорожки — `partition`. Каждая проверка оформлена отдельным последовательным блоком `if … then (Да|Нет) … stop … else (Нет|Да) … endif`: ошибочная ветка изолируется и завершается `stop`, поэтому центральная линия остаётся строго вертикальной (`useVerticalIf`). Цикл повторного ввода кода — `repeat … repeat while`, без `goto`/`label`. На всех выходах ромбов подписаны «Да»/«Нет».

```plantuml
@startuml activity-online-ticket-return
!pragma useVerticalIf on

skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam ArrowColor #000000
skinparam ActivityBackgroundColor #E3F2FD
skinparam ActivityBorderColor #0288D1
skinparam ActivityDiamondBackgroundColor #FFE0B2
skinparam ActivityDiamondBorderColor #EF6C00

start

partition "Посетитель" {
  :Зайти на сайт ZooTickets;
  :Перейти в ЛК и авторизоваться;
  :Открыть историю билетов и выбрать билет;
  :Нажать «Оформить возврат»;
}

partition "Система ZooTicket" {
  if (Билет использован?) then (Да)
    :Показать ошибку «Билет использован, обратитесь по номеру 88005553555»; <<#FFCDD2>>
    stop
  else (Нет)
  endif

  if (До визита > 24 часов?) then (Нет)
    :Показать ошибку «Возврат недоступен»; <<#FFCDD2>>
    stop
  else (Да)
  endif

  :Отправить СМС с кодом;

  repeat
    partition "Посетитель" {
      :Ввести код из СМС;
    }
    partition "Система ZooTicket" {
      :Проверить код;
      if (Код верный?) then (Нет)
        :Показать ошибку ввода; <<#FFCDD2>>
      else (Да)
      endif
    }
  repeat while (Повторить ввод кода?) is (Да) not (Нет)

  :Запрос в платёжный шлюз;
  :Статус «Возвращен»; <<#C8E6C9>>
  :Отправить e-mail;
  :Уведомление об успехе; <<#C8E6C9>>
  stop
}
@enduml
```

## 2. Mermaid — предпросмотр

Без подграфов-дорожек: актор указан в тексте узла. Все ветки сходятся в пустом ромбе `Merge{ }`, из него — единственный переход в `End`. Стиль строго чёрно-белый.

```mermaid
flowchart TD
    Start([Начало]) --> A1["Посетитель: Зайти на сайт ZooTickets"]
    A1 --> A2["Посетитель: Перейти в ЛК и авторизоваться"]
    A2 --> A3["Посетитель: Открыть историю билетов и выбрать билет"]
    A3 --> A4["Посетитель: Нажать «Оформить возврат»"]
    A4 --> C1{Билет использован?}
    C1 -- Да --> E1["Система: Показать ошибку «Билет использован, обратитесь по номеру 88005553555»"]
    C1 -- Нет --> C2{До визита > 24 ч?}
    C2 -- Нет --> E2["Система: Показать ошибку «Возврат недоступен»"]
    C2 -- Да --> S1["Система: Отправить СМС с кодом"]
    S1 --> I1["Посетитель: Ввести код из СМС"]
    I1 --> C3{Код верный?}
    C3 -- Нет --> E3["Система: Ошибка ввода"]
    E3 -- Повторить ввод --> I1
    C3 -- Да --> P1["Система: Запрос в платёжный шлюз"]
    P1 --> P2["Система: Статус «Возвращен»"]
    P2 --> P3["Система: Отправить e-mail"]
    P3 --> P4["Система: Уведомление об успехе"]
    E1 --> Merge{ }
    E2 --> Merge
    P4 --> Merge
    Merge --> End(((Конец)))

    classDef terminal fill:#000,color:#fff,stroke:#000,stroke-width:2px
    classDef action fill:#fff,color:#000,stroke:#000,stroke-width:1px
    classDef decision fill:#fff,color:#000,stroke:#000,stroke-width:2px
    class Start,End terminal
    class A1,A2,A3,A4,S1,I1,P1,P2,P3,P4,E1,E2,E3 action
    class C1,C2,C3,Merge decision
```

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.6 | 2026-11-01 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |

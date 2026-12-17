# UML Class Diagram — Ядро ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-11-01 |
| Нотация | UML 2.5 Class Diagram |

## 1. PlantUML — основной артефакт

Видимость: `-` private, `+` public, `#` protected. Композиция — `*--` (ромб у целого), наследование — `<|--`, зависимости — `..>`.

```plantuml
@startuml class-zooticket-core
skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam ArrowColor #37474F
skinparam ClassBackgroundColor #FAFAFA
skinparam ClassBorderColor #37474F
skinparam classAttributeIconSize 0
hide empty members

abstract class User {
  - id: int
  - email: String
  - passwordHash: String
  - role: String
  + login(): boolean
  + logout(): void
}

class Visitor extends User {
  + buyTicket(): Order
  + viewHistory(): List<Order>
  + requestRefund(ticketId: int): boolean
}

class Administrator extends User {
  + manageTicketTypes(): void
  + viewAnalytics(): AnalyticsReport
  + exportData(): File
}

class SupportStaff extends User {
  + processRefund(orderId: int): void
  + handleComplaint(id: int): void
}

class Order {
  - id: int
  - totalAmount: Decimal
  - status: String
  - createdAt: Date
  + calculateTotal(): Decimal
  + applyDiscount(): void
}

class Ticket {
  - id: int
  - qrCode: String
  - status: String
  + generateQR(): String
  + validate(): boolean
  + markAsUsed(): void
}

class TicketType {
  - name: String
  - price: Decimal
  - category: String
}

class TimeSlot {
  - date: Date
  - startTime: Time
  - capacity: int
  - bookedCount: int
  + checkAvailability(): boolean
}

class Payment {
  - id: int
  - amount: Decimal
  - method: String
  - status: String
  + process(): boolean
  + refund(): boolean
}

class Turnstile {
  - id: int
  - location: String
  + scanQR(qrCode: String): boolean
  + openGate(): void
}

class NotificationService {
  + sendEmail(email: String, message: String): void
  + sendSms(phone: String, message: String): void
}

User <|-- Visitor
User <|-- Administrator
User <|-- SupportStaff

Visitor "1" -- "*" Order : создает
Order "1" *-- "1..*" Ticket : содержит
Ticket "*" -- "1" TimeSlot : привязан к
Ticket "*" -- "1" TicketType : имеет тип
Order "1" -- "0..1" Payment : оплачивается через
Turnstile ..> Ticket : валидирует
Order ..> NotificationService : использует
@enduml
```

## 2. Mermaid — предпросмотр

Генерики записаны через `~` (`List~Order~`) — это синтаксис Mermaid для параметризованных типов.

```mermaid
classDiagram
    class User {
        <<abstract>>
        -int id
        -String email
        -String passwordHash
        -String role
        +login() boolean
        +logout() void
    }

    class Visitor {
        +buyTicket() Order
        +viewHistory() List~Order~
        +requestRefund(int ticketId) boolean
    }

    class Administrator {
        +manageTicketTypes() void
        +viewAnalytics() AnalyticsReport
        +exportData() File
    }

    class SupportStaff {
        +processRefund(int orderId) void
        +handleComplaint(int id) void
    }

    class Order {
        -int id
        -Decimal totalAmount
        -String status
        -Date createdAt
        +calculateTotal() Decimal
        +applyDiscount() void
    }

    class Ticket {
        -int id
        -String qrCode
        -String status
        +generateQR() String
        +validate() boolean
        +markAsUsed() void
    }

    class TicketType {
        -String name
        -Decimal price
        -String category
    }

    class TimeSlot {
        -Date date
        -Time startTime
        -int capacity
        -int bookedCount
        +checkAvailability() boolean
    }

    class Payment {
        -int id
        -Decimal amount
        -String method
        -String status
        +process() boolean
        +refund() boolean
    }

    class Turnstile {
        -int id
        -String location
        +scanQR(String qrCode) boolean
        +openGate() void
    }

    class NotificationService {
        +sendEmail(String email, String message) void
        +sendSms(String phone, String message) void
    }

    User <|-- Visitor
    User <|-- Administrator
    User <|-- SupportStaff

    Visitor "1" -- "*" Order : создает
    Order "1" *-- "1..*" Ticket : содержит
    Ticket "*" -- "1" TimeSlot : привязан к
    Ticket "*" -- "1" TicketType : имеет тип
    Order "1" -- "0..1" Payment : оплачивается через
    Turnstile ..> Ticket : валидирует
    Order ..> NotificationService : использует
```

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-11-01 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |

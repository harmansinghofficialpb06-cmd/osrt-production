# OSRT Project Architecture Diagram

This file contains the Mermaid diagrams representing the architecture and database schema of the project. You can copy the code block below and import it into StarUML using its Mermaid import feature (or use it in any other Mermaid-compatible markdown viewer).

## Class Diagram

```mermaid
classDiagram
    class Frontend {
        <<Client-Side>>
        +index.html
        +about.html
        +services.html
        +contact.html
        +dashboard.html
        +script.js
        +style.css
    }

    class ExpressApp {
        <<Server-Side>>
        +PORT: 3000
        +db: SQLite3
        +app: Express
        +upload: Multer
        +start()
    }

    class API_Routes {
        <<REST Endpoints>>
        +POST /api/leads
        +GET /api/gallery
        +GET /api/awards
        +GET /api/clients
        +POST /api/auth/login
        +POST /api/auth/logout
    }

    class Admin_API_Routes {
        <<Protected Endpoints>>
        +GET /api/leads
        +DELETE /api/leads
        +POST /api/gallery
        +DELETE /api/gallery/:id
        +POST /api/awards
        +DELETE /api/awards/:id
        +POST /api/clients
        +DELETE /api/clients/:id
    }

    class SQLite_Database {
        <<Database>>
        +site.db
        +openSiteDb()
        +removeSqliteSidecars()
    }

    class leads {
        <<Table>>
        +id: INTEGER [PK]
        +created_at: TEXT
        +name: TEXT
        +company: TEXT
        +email: TEXT
        +phone: TEXT
        +message: TEXT
    }

    class gallery_items {
        <<Table>>
        +id: INTEGER [PK]
        +sort_order: REAL
        +src: TEXT
        +alt: TEXT
        +created_at: TEXT
    }

    class award_items {
        <<Table>>
        +id: INTEGER [PK]
        +sort_order: REAL
        +title: TEXT
        +year: TEXT
        +description: TEXT
        +image_src: TEXT
        +created_at: TEXT
    }

    class client_items {
        <<Table>>
        +id: INTEGER [PK]
        +sort_order: REAL
        +name: TEXT
        +website: TEXT
        +logo_path: TEXT
        +created_at: TEXT
    }

    Frontend --> API_Routes : Calls public API
    Frontend --> Admin_API_Routes : Calls admin API (requires auth)
    API_Routes --> ExpressApp : Handled by
    Admin_API_Routes --> ExpressApp : Handled by
    ExpressApp --> SQLite_Database : better-sqlite3
    SQLite_Database *-- leads
    SQLite_Database *-- gallery_items
    SQLite_Database *-- award_items
    SQLite_Database *-- client_items
```

## Entity-Relationship Diagram (Database structure)

```mermaid
erDiagram
    leads {
        INTEGER id PK
        TEXT created_at
        TEXT name
        TEXT company
        TEXT email
        TEXT phone
        TEXT message
    }
    
    gallery_items {
        INTEGER id PK
        REAL sort_order
        TEXT src
        TEXT alt
        TEXT created_at
    }
    
    award_items {
        INTEGER id PK
        REAL sort_order
        TEXT title
        TEXT year
        TEXT description
        TEXT image_src
        TEXT created_at
    }
    
    client_items {
        INTEGER id PK
        REAL sort_order
        TEXT name
        TEXT website
        TEXT logo_path
        TEXT created_at
    }
```

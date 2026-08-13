# ✈️ Airline Flight & Seat Booking Engine

[![CI/CD Deployment](https://github.com/darshana-wishwajith/airline-reservation-system/actions/workflows/deploy.yml/badge.svg)](https://github.com/darshana-wishwajith/airline-reservation-system/actions)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat&logo=python&logoColor=white)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Flask-3.0-000000?style=flat&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0%20InnoDB-4479A1?style=flat&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![Azure](https://img.shields.io/badge/Azure-App%20Service%20%26%20MySQL-0089D6?style=flat&logo=microsoftazure&logoColor=white)](https://azure.microsoft.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

An enterprise-grade, database-centric 3-Tier Web Application built to demonstrate advanced relational database modeling, explicit ACID transaction management, stored procedures, triggers, and automated containerized CI/CD deployments.

---

## 📌 Executive Summary

Unlike conventional CRUD applications that enforce validation rules solely in application code, this project adopts a **Database-First Engineering Strategy**. Core business rules—including double-booking race condition defenses, seat count updates, audit trail logging, and constraint validations—are pushed directly into the **MySQL 8.0 InnoDB engine**.

### Key System Capabilities
* **Full CRUD Functionality:** Web interface allowing users to **C**reate bookings, **R**ead flight availability, **U**pdate passenger profiles, and **D**elete/cancel reservations.
* **Race Condition Prevention:** Multi-step transactions utilizing explicit row-level locking (`SELECT ... FOR UPDATE`) and ACID blocks (`START TRANSACTION`, `COMMIT`, `ROLLBACK`).
* **Automated Logic:** In-database `AFTER INSERT` triggers for live inventory management and `AFTER UPDATE` triggers for audit logging.
* **3-Tier Containerized Architecture:** Local environment containerized with **Docker Compose** and automatically deployed to **Microsoft Azure** via **GitHub Actions**.

---

## 🏗️ System Architecture & Data Flow

```mermaid
graph TD
    subgraph Presentation_Layer [1. Presentation Layer]
        UI[HTML5 + Bootstrap 5 Web Interface]
        Jinja[Jinja2 Dynamic Templates]
    end

    subgraph Controller_Layer [2. Application Controller Layer]
        Flask[Python 3.12 Flask Web Server]
        Driver[mysql-connector-python]
    end

    subgraph Database_Layer [3. Database Engine Layer - MySQL 8.0 InnoDB]
        Views[SQL Views: vw_FlightAvailability]
        Triggers[Triggers: AFTER INSERT / UPDATE]
        Procedures[Stored Procedures: CancelBooking]
        Engine[ACID Engine & Row-Level Locking]
        Tables[(3NF Tables: Airports, Aircraft, Passengers, Flights, Bookings)]
    end

    UI <-->|HTTP GET / POST| Flask
    Flask <--> Jinja
    Flask --> Driver
    Driver <-->|Parameterized SQL %s| Engine
    Engine <--> Views
    Engine <--> Procedures
    Engine <--> Triggers
    Triggers <--> Tables
    Procedures <--> Tables

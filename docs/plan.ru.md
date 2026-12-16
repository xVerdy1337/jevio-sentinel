# **Jevio Sentinel**



# **JEVIO SENTINEL**

## Infrastructure Intelligence Platform

Open Source

Multi-Agent AI

Self-hosted

Go + Python

**Описание:** Open-source платформа интеллектуального мониторинга инфраструктуры, расследования инцидентов и автоматизации DevOps-операций с использованием специализированных AI-агентов.

GitHub repository: `jevio-sentinel`

Предлагаемый tagline:

> Your infrastructure. Understood.

# **1. PRD — Product Requirements Document**

## **1.1. Проблема**

Разработчики и небольшие DevOps-команды используют множество инструментов для эксплуатации приложений:

- Prometheus — метрики.
- Grafana — визуализация.
- Loki — логи.
- Docker — контейнеризация.
- Sentry — ошибки приложений.
- Telegram / Mattermost — уведомления.

Но обнаружение проблемы и её расследование зачастую остаются ручной работой.

Например, приложение начинает отвечать медленнее. Разработчику приходится самостоятельно:

1. Открыть мониторинг.
2. Найти проблемный сервер.
3. Посмотреть CPU и RAM.
4. Изучить логи контейнеров.
5. Проверить состояние базы данных.
6. Сопоставить время появления ошибки с последним деплоем.
7. Найти вероятную причину.
8. Решить, как исправлять проблему.

Sentinel должен автоматизировать значительную часть этого процесса.

## **1.2. Основная идея**

Sentinel постоянно собирает информацию об инфраструктуре, обнаруживает аномалии и запускает расследования с помощью нескольких специализированных AI-агентов.

Пример сценария:

## **Incident simulation**

**API Server**

Degraded

Docker container · api-service

1. **Observer Agent**

   Обнаруживает рост потребления RAM и увеличение количества рестартов контейнера.
2. **Triage Agent**

   Классифицирует проблему как потенциальный production incident.
3. **Metrics Agent**

   Находит корреляцию между ростом RAM и увеличением количества запросов.
4. **Logs Agent**

   Обнаруживает повторяющиеся ошибки обработки запросов.
5. **Investigator Agent**

   Сопоставляет результаты и формирует несколько гипотез.
6. **Remediation Agent**

   Предлагает план диагностики и исправления.

Human approval required

Система показывает заключение инженеру. Никаких изменений на сервере без разрешения.

## **1.3. Целевая аудитория**

| Пользователь           | Задача                                   |
| ---------------------- | ---------------------------------------- |
| Backend Developer      | Быстро диагностировать ошибки приложения |
| DevOps Engineer        | Контролировать несколько серверов        |
| SRE Engineer           | Сократить время расследования инцидентов |
| Indie Hacker           | Следить за собственными сервисами        |
| Small Engineering Team | Автоматизировать эксплуатацию            |

Первоначальный фокус — разработчики и небольшие команды, которые самостоятельно обслуживают свои серверы и Docker-инфраструктуру.

## **1.4. Основные пользовательские сценарии**

1. Пользователь разворачивает Sentinel через Docker Compose.
2. Создаёт enrollment token.
3. Устанавливает Sentinel Agent на Linux-сервер.
4. Сервер появляется в Dashboard.
5. Пользователь видит метрики, контейнеры и состояние сервисов.
6. Sentinel обнаруживает проблему.
7. Создаётся Incident.
8. AI-агенты проводят расследование.
9. Пользователь получает Root Cause Analysis и рекомендации.
10. Пользователь подтверждает дальнейшие действия.

# **2. Функциональные требования**

Я разделю функциональность на три уровня приоритетов.

## **P0 — обязательный MVP**

| Модуль              | Функциональность                           |
| ------------------- | ------------------------------------------ |
| Agent Management    | Регистрация и управление серверами         |
| Host Monitoring     | CPU, RAM, Disk, Network                    |
| Docker Monitoring   | Контейнеры, рестарты, состояние            |
| Telemetry           | Приём и обработка событий                  |
| Incident Management | Создание, обновление и закрытие инцидентов |
| Alert Engine        | Пороговые правила и обнаружение проблем    |
| AI Investigation    | Мультиагентное расследование               |
| Dashboard           | Основной интерфейс                         |
| Runbooks            | Рекомендации по устранению проблем         |
| Authentication      | Авторизация и безопасность                 |

## **P1 — после первого релиза**

- Telegram-уведомления.
- Mattermost-интеграция.
- История расследований.
- Пользовательские alert rules.
- Настраиваемые AI-модели.
- Сохранение и повторное использование runbooks.
- Сравнение нескольких AI-моделей.
- Анализ изменений после деплоя.
- Экспорт отчётов об инцидентах.

## **P2 — дальнейшее развитие**

- Kubernetes monitoring.
- Автоматическое выполнение разрешённых runbooks.
- Distributed tracing.
- SSO / OAuth.
- Расширенная RBAC.
- Plugin system.
- Несколько организаций и пользователей.
- Advanced anomaly detection.
- Интеграция с GitHub Actions и CI/CD.

Важный принцип: не включаем Kubernetes, автоматический SSH-доступ и автономное исправление серверов в первый релиз. Это существенно увеличит сложность и поверхность атаки.

# **3. Архитектура системы**

Предлагаю архитектуру из четырёх основных слоёв.

## **System Architecture**

**1. Infrastructure Layer**

**Linux Server**

Host metrics

**Docker**

Containers

**Jevio Sentinel Agent — Go**

Collection · Buffering · Transport

HTTPS · Authenticated batches

**2. Control Plane — Python**

**FastAPI**

API Gateway · Authentication · Validation

**Event Processing**

Redis Streams · Workers · Event Normalization

**PostgreSQL**

State and metadata

**Telemetry**

Prometheus · Loki

**3. AI Intelligence Layer**

**Investigation Orchestrator**

Workflow state · Scheduling · Context

Triage Agent

Metrics Agent

Logs Agent

Change Agent

RCA Agent

Remediation Agent

**4. User Interface**

**Jevio Sentinel Dashboard**

React · TypeScript

**Notifications**

Telegram · Mattermost

## **3.1. Sentinel Agent — Go**

Это отдельный исполняемый компонент, устанавливаемый на каждый контролируемый сервер.

Почему Go:

- Небольшое потребление ресурсов.
- Удобная конкурентная обработка.
- Простая кросс-компиляция.
- Возможность поставлять один бинарный файл.
- Хорошая интеграция с Linux и Docker API.

Модули:

| Модуль           | Ответственность                     |
| ---------------- | ----------------------------------- |
| Host Collector   | CPU, RAM, Disk, Network             |
| Docker Collector | Контейнеры и их состояние           |
| Log Collector    | Выбранные логи контейнеров          |
| Health Collector | Проверки доступности сервисов       |
| Event Collector  | События системы                     |
| Local Spool      | Локальное хранение при потере связи |
| Transport        | Передача данных в Control Plane     |
| Config Manager   | Конфигурация агента                 |

**Важное решение:** агент должен работать по модели outbound-only. Не нужно открывать входящие порты на контролируемых серверах.

Для Docker-интеграции нельзя бездумно монтировать `/var/run/docker.sock` в контейнер агента: это фактически даёт ему полномочия root. Для MVP используем ограниченный read-only Docker API proxy либо отдельно документируем привилегированный режим установки.

## **3.2. Control Plane — Python**

Это центральная часть приложения.

Отвечает за:

- регистрацию агентов;
- приём телеметрии;
- управление инфраструктурой;
- создание инцидентов;
- обработку событий;
- запуск AI-расследований;
- управление пользователями и настройками.

Стек:

- Python 3.12+.
- FastAPI.
- Pydantic.
- SQLAlchemy 2.
- Alembic.
- PostgreSQL.
- Redis Streams.
- pytest.

На первом этапе рекомендую модульный монолит, а не микросервисную архитектуру. Это упростит разработку и тестирование, сохранив чёткие границы модулей.

## **3.3. Telemetry Stack**

Здесь не нужно изобретать собственные системы хранения метрик и логов.

Используем существующие решения:

| Инструмент              | Назначение                           |
| ----------------------- | ------------------------------------ |
| OpenTelemetry Collector | Приём и маршрутизация телеметрии     |
| Prometheus              | Хранение метрик                      |
| Loki                    | Хранение логов                       |
| Grafana                 | Опциональная техническая диагностика |

В MVP пользователь будет работать преимущественно через собственный React Dashboard, а Prometheus и Loki останутся внутренними компонентами инфраструктуры.

# **4. Multi-Agent AI Architecture**

Это самая интересная часть проекта.

Я предлагаю не делать шесть независимых агентов, которые постоянно разговаривают друг с другом. Это приведёт к лишним затратам, нестабильности и плохо контролируемому поведению.

Вместо этого строим **управляемый multi-agent workflow**.

У каждого агента есть:

- конкретная роль;
- ограниченный набор инструментов;
- определённый входной контекст;
- структурированный выход;
- лимиты времени и количества вызовов;
- правила валидации результата.

## **4.1. Состав агентов**

**1. Triage Agent**

Получает информацию об инциденте и определяет:

- тип проблемы;
- severity;
- затронутые сервисы;
- необходимые направления расследования.

Результат: Investigation Plan.

**2. Metrics Agent**

Исследует временные ряды:

- CPU и RAM;
- Network I/O;
- Disk I/O;
- latency;
- error rate;
- изменения нагрузки.

Результат: Metric Findings.

**3. Logs Agent**

Анализирует логи:

- повторяющиеся ошибки;
- stack traces;
- временные последовательности;
- изменения частоты ошибок;
- связанные события.

Результат: Log Findings.

**4. Change Correlation Agent**

Ищет изменения, которые могли спровоцировать проблему:

- деплои;
- рестарты;
- изменения конфигурации;
- изменения инфраструктуры;
- события CI/CD.

Результат: Change Findings.

**5. RCA Agent**

Root Cause Analysis.

Объединяет результаты предыдущих агентов, сопоставляет доказательства и формирует:

- наиболее вероятную причину;
- альтернативные гипотезы;
- уровень уверенности;
- доказательства и временную шкалу.

Результат: Root Cause Report.

**6. Remediation Agent**

Готовит рекомендации:

- диагностические команды;
- возможные исправления;
- порядок действий;
- риски;
- способы отката.

Результат: Remediation Plan.

В MVP не исполняет команды.

## **4.2. Workflow расследования**


Metrics, Logs и Change Agents можно запускать параллельно.

RCA Agent запускается после получения их результатов.

### **Формат результата агента**

Все агенты должны возвращать структурированные данные, а не произвольный текст.

Например:

```
{
  "agent": "metrics_analyst",
  "status": "completed",
  "findings": [
    {
      "description": "Memory usage increased before container restarts",
      "severity": "high",
      "confidence": 0.91,
      "evidence_ids": ["ev_102", "ev_103"]
    }
  ],
  "limitations": [
    "No application-level memory profiling available"
  ]
}
```

Confidence здесь — оценка агента, а не статистически откалиброванная вероятность. Позже её нужно проверять на размеченных инцидентах.

## **4.3. Какой framework использовать**

Моя рекомендация:

- Собственный workflow orchestrator на Python.
- Pydantic для структурированных контрактов.
- LangGraph можно подключить позднее, если графы расследований станут сложнее.
- Redis Streams для фоновых задач.
- Отдельный provider adapter для разных LLM.

Не стоит делать архитектуру зависимой от конкретной модели или одного AI-провайдера.

# **5. Модель данных**

Основная база — PostgreSQL.

Метрики и логи не нужно целиком хранить в PostgreSQL: для них будут отдельные специализированные хранилища.

## **5.1. Основные сущности**

| Entity          | Назначение                       |
| --------------- | -------------------------------- |
| Workspace       | Рабочее пространство             |
| User            | Пользователь                     |
| Membership      | Роль пользователя                |
| Agent           | Подключённый сервер              |
| EnrollmentToken | Одноразовая регистрация          |
| Service         | Контролируемый сервис            |
| AlertRule       | Правила обнаружения              |
| Incident        | Инцидент                         |
| IncidentEvent   | История событий                  |
| Investigation   | Расследование                    |
| AgentExecution  | Выполнение AI-агента             |
| Evidence        | Доказательства                   |
| Recommendation  | Рекомендации                     |
| Runbook         | Инструкции по устранению проблем |
| AuditLog        | Журнал действий                  |

## **5.2. Основные связи**


## **5.3. Ключевые таблицы**

**agents**

| Поле              | Тип       |
| ----------------- | --------- |
| id                | UUID      |
| workspace_id      | UUID      |
| hostname          | VARCHAR   |
| platform          | VARCHAR   |
| agent_version     | VARCHAR   |
| status            | ENUM      |
| last_heartbeat_at | TIMESTAMP |
| created_at        | TIMESTAMP |

**incidents**

| Поле         | Тип       |
| ------------ | --------- |
| id           | UUID      |
| workspace_id | UUID      |
| service_id   | UUID      |
| title        | VARCHAR   |
| description  | TEXT      |
| severity     | ENUM      |
| status       | ENUM      |
| fingerprint  | VARCHAR   |
| started_at   | TIMESTAMP |
| resolved_at  | TIMESTAMP |

**investigations**

| Поле          | Тип       |
| ------------- | --------- |
| id            | UUID      |
| incident_id   | UUID      |
| status        | ENUM      |
| current_stage | VARCHAR   |
| summary       | TEXT      |
| confidence    | FLOAT     |
| started_at    | TIMESTAMP |
| completed_at  | TIMESTAMP |

**agent_executions**

| Поле             | Тип     |
| ---------------- | ------- |
| id               | UUID    |
| investigation_id | UUID    |
| agent_type       | VARCHAR |
| status           | ENUM    |
| input            | JSONB   |
| output           | JSONB   |
| model            | VARCHAR |
| token_usage      | JSONB   |
| duration_ms      | BIGINT  |

**evidence**

| Поле             | Тип       |
| ---------------- | --------- |
| id               | UUID      |
| investigation_id | UUID      |
| source_type      | VARCHAR   |
| source_reference | TEXT      |
| observed_at      | TIMESTAMP |
| payload          | JSONB     |
| confidence       | FLOAT     |

Отдельно важно хранить `workspace_id` в каждой таблице, относящейся к конкретному пространству. Это облегчит дальнейшее развитие multi-user и multi-tenant функциональности.

# **6. API Design**

Базовый префикс:

`/api/v1`

## **6.1. Authentication**

| Method | Endpoint        | Назначение           |
| ------ | --------------- | -------------------- |
| POST   | `/auth/login`   | Авторизация          |
| POST   | `/auth/logout`  | Выход                |
| GET    | `/auth/me`      | Текущий пользователь |
| POST   | `/auth/refresh` | Обновление сессии    |

## **6.2. Agents**

| Method | Endpoint                         | Назначение           |
| ------ | -------------------------------- | -------------------- |
| POST   | `/agents/enroll`                 | Регистрация агента   |
| GET    | `/agents`                        | Список серверов      |
| GET    | `/agents/{id}`                   | Информация о сервере |
| POST   | `/agents/{id}/heartbeat`         | Heartbeat            |
| POST   | `/agents/{id}/telemetry/batches` | Передача телеметрии  |
| POST   | `/agents/{id}/rotate-token`      | Ротация токена       |
| DELETE | `/agents/{id}`                   | Удаление агента      |

## **6.3. Incidents**

| Method | Endpoint                         | Назначение           |
| ------ | -------------------------------- | -------------------- |
| GET    | `/incidents`                     | Список инцидентов    |
| GET    | `/incidents/{id}`                | Детали               |
| POST   | `/incidents/{id}/acknowledge`    | Подтверждение        |
| POST   | `/incidents/{id}/resolve`        | Закрытие             |
| GET    | `/incidents/{id}/timeline`       | История              |
| POST   | `/incidents/{id}/investigations` | Запуск расследования |

## **6.4. AI Investigations**

| Method | Endpoint                        | Назначение              |
| ------ | ------------------------------- | ----------------------- |
| GET    | `/investigations/{id}`          | Результат расследования |
| GET    | `/investigations/{id}/agents`   | Статусы агентов         |
| GET    | `/investigations/{id}/evidence` | Доказательства          |
| GET    | `/investigations/{id}/stream`   | SSE обновления          |
| GET    | `/investigations/{id}/report`   | Итоговый отчёт          |

## **6.5. Runbooks**

| Method | Endpoint                        | Назначение                 |
| ------ | ------------------------------- | -------------------------- |
| GET    | `/runbooks`                     | Список инструкций          |
| POST   | `/runbooks`                     | Создание инструкции        |
| GET    | `/runbooks/{id}`                | Детали                     |
| POST   | `/recommendations/{id}/approve` | Подтверждение рекомендации |

В MVP `approve` означает подтверждение плана человеком, а не автоматическое исполнение команд.

### **Пример регистрации агента**

Запрос:

```
{
  "enrollment_token": "temporary-token",
  "hostname": "production-node-01",
  "platform": "linux",
  "architecture": "amd64",
  "agent_version": "0.1.0"
}
```

Ответ:

```
{
  "agent_id": "uuid",
  "credential": "agent-secret",
  "config": {
    "heartbeat_interval": 30,
    "batch_interval": 10
  }
}
```

Enrollment token должен быть одноразовым и иметь короткий TTL. Credential выдаётся только один раз, в дальнейшем хранится в защищённом виде и может быть отозван или заменён.

# **7. Структура монорепозитория**

Я рекомендую сразу сделать аккуратный monorepo, поскольку у нас несколько языков и самостоятельных компонентов.

```
jevio-sentinel/
│
├── apps/
│   ├── api/
│   │   ├── app/
│   │   │   ├── api/
│   │   │   │   └── v1/
│   │   │   ├── core/
│   │   │   ├── models/
│   │   │   ├── schemas/
│   │   │   ├── repositories/
│   │   │   ├── services/
│   │   │   ├── workers/
│   │   │   └── main.py
│   │   ├── migrations/
│   │   ├── tests/
│   │   └── pyproject.toml
│   │
│   ├── worker/
│   │   ├── sentinel_worker/
│   │   │   ├── ingestion/
│   │   │   ├── alerting/
│   │   │   ├── investigations/
│   │   │   ├── agents/
│   │   │   └── main.py
│   │   └── pyproject.toml
│   │
│   └── web/
│       ├── src/
│       │   ├── app/
│       │   ├── components/
│       │   ├── features/
│       │   │   ├── dashboard/
│       │   │   ├── agents/
│       │   │   ├── incidents/
│       │   │   ├── investigations/
│       │   │   └── settings/
│       │   ├── hooks/
│       │   ├── services/
│       │   └── types/
│       └── package.json
│
├── agents/
│   └── sentinel-agent/
│       ├── cmd/
│       │   └── sentinel-agent/
│       ├── internal/
│       │   ├── collectors/
│       │   │   ├── host/
│       │   │   ├── docker/
│       │   │   └── logs/
│       │   ├── transport/
│       │   ├── spool/
│       │   ├── config/
│       │   ├── identity/
│       │   └── health/
│       ├── pkg/
│       ├── go.mod
│       └── Dockerfile
│
├── contracts/
│   ├── openapi/
│   ├── events/
│   └── json-schema/
│
├── deploy/
│   ├── compose/
│   ├── otel/
│   ├── prometheus/
│   ├── loki/
│   └── systemd/
│
├── docs/
│   ├── architecture/
│   ├── adr/
│   ├── api/
│   ├── development/
│   └── runbooks/
│
├── scripts/
├── tests/
│   ├── integration/
│   ├── e2e/
│   └── fixtures/
│
├── .github/
│   └── workflows/
│
├── docker-compose.yml
├── Makefile
├── README.md
├── CONTRIBUTING.md
├── SECURITY.md
├── LICENSE
└── .env.example
```

### **Правила организации кода**

- Python: `uv`, Ruff, mypy или Pyright, pytest.
- Go: `gofmt`, `golangci-lint`, Go testing.
- Frontend: pnpm, TypeScript strict mode, ESLint.
- OpenAPI — единый контракт между frontend и backend.
- JSON Schema — контракты событий между агентом и сервером.
- Все миграции БД версионируются.
- Каждый компонент должен запускаться и тестироваться независимо.

# **8. Безопасность**

Для такого продукта безопасность не является дополнительной функцией. Sentinel получает доступ к чувствительной информации об инфраструктуре.

Я предлагаю следующие обязательные ограничения.

| Риск                            | Решение                              |
| ------------------------------- | ------------------------------------ |
| Несанкционированное подключение | Enrollment tokens                    |
| Кража credentials               | Хеширование, ротация, TLS            |
| Утечка секретов из логов        | Redaction до передачи                |
| Prompt injection через логи     | Логи считаются недоверенными данными |
| Опасные AI-команды              | Запрет произвольного исполнения      |
| Компрометация агента            | Минимальные права                    |
| Доступ между пользователями     | Workspace isolation, RBAC            |
| Подмена событий                 | Подписанные запросы / TLS            |

Особенно важно: AI-агент не должен иметь возможности самостоятельно исполнять произвольный shell-код.

В дальнейшем можно создать безопасный Execution Engine с allowlisted-командами, политиками, approval workflow и audit log. Но это отдельный этап.

# **9. MVP — что именно выпускаем первым**

Я хочу зафиксировать чёткую границу MVP, чтобы проект не превратился в бесконечную разработку.

**Jevio Sentinel v0.1.0**

MVP scope

В первой версии пользователь сможет:

- Развернуть платформу локально через Docker Compose.
- Подключить Linux-сервер.
- Смотреть CPU, RAM, Disk и Docker containers.
- Получать информацию об ошибках.
- Создавать и просматривать инциденты.
- Запускать AI-расследование.
- Получать RCA с доказательствами.
- Видеть рекомендации по исправлению.
- Просматривать историю работы AI-агентов.

  **Что пока не входит:**
- Автономное выполнение команд.
- Kubernetes.
- Полноценный APM.
- Многоуровневая корпоративная RBAC.
- Коммерческая SaaS-биллинг-система.

## **Критерии готовности MVP**

Я бы считал первую версию готовой, когда можно продемонстрировать три сценария:

**Сценарий A — High CPU**

Искусственно создаём высокую нагрузку на CPU. Sentinel обнаруживает превышение порога, создаёт инцидент и показывает историю метрик.

**Сценарий B — Container Crash**

Останавливаем контейнер. Sentinel обнаруживает остановку, собирает последние доступные логи и формирует расследование.

**Сценарий C — Memory Problem**

Создаём искусственную утечку памяти в тестовом приложении. Sentinel сопоставляет рост RAM, рестарты и сообщения в логах, после чего формирует RCA.

Все три сценария должны воспроизводиться автоматически в тестовом окружении. Это будет значительно убедительнее, чем просто демонстрация красивого Dashboard.

# **10. Последовательность разработки**

Предлагаю разбить разработку на семь этапов.

## **Development Roadmap**

1. **Phase 0 — Foundation**

   Подготовка
   - Создать GitHub repository.
   - Подготовить monorepo.
   - Настроить CI/CD.
   - Описать ADR.
   - Настроить Docker Compose.
   - Подготовить базовые модели БД.
2. **Phase 1 — Agent**
   - Go Agent.
   - Host metrics.
   - Docker monitoring.
   - Heartbeat.
   - Enrollment.
   - Local spool.
   - Secure transport.
3. **Phase 2 — Control Plane**
   - FastAPI.
   - PostgreSQL.
   - Redis Streams.
   - Agent management.
   - Telemetry ingestion.
   - Event processing.
4. **Phase 3 — Monitoring**
   - Prometheus.
   - Loki.
   - Alert rules.
   - Incident lifecycle.
   - Event correlation.
5. **Phase 4 — Multi-Agent Intelligence**
   - Investigation orchestrator.
   - Triage Agent.
   - Metrics Agent.
   - Logs Agent.
   - Change Agent.
   - RCA Agent.
   - Remediation Agent.
6. **Phase 5 — Dashboard**
   - Overview.
   - Infrastructure.
   - Incidents.
   - Investigation timeline.
   - Evidence viewer.
   - AI recommendations.
7. **Phase 6 — Release**
   - E2E tests.
   - Нагрузочное тестирование.
   - Security review.
   - Документация.
   - Demo environment.
   - GitHub Release v0.1.0.

Ориентировочно это 4–6 недель при регулярной разработке. Это плановая оценка, а не обещание срока: особенно сильно на неё повлияет качество multi-agent investigation и инфраструктурной части.

# **11. Как будем оценивать качество**

Для портфолио недостаточно написать «реализована отказоустойчивая система». Нужно получить измеримые результаты.

Предлагаю собирать следующие метрики:

| Метрика               | Что измеряет                         |
| --------------------- | ------------------------------------ |
| MTTD                  | Время обнаружения инцидента          |
| MTTR                  | Время восстановления                 |
| Detection Precision   | Точность обнаружения                 |
| False Positive Rate   | Доля ложных срабатываний             |
| Investigation Latency | Время AI-расследования               |
| RCA Accuracy          | Качество определения причины         |
| Agent Reliability     | Успешность выполнения задач агентами |
| Token Cost            | Стоимость AI-расследования           |

Особенно интересен отдельный benchmark:

Создать набор из 20–30 воспроизводимых сценариев с известной причиной сбоя и проверить, насколько точно Sentinel определяет root cause.

Это позволит сравнивать:

- один универсальный LLM;
- multi-agent workflow;
- multi-agent workflow с дополнительными evidence checks.

Таким образом, проект получит ещё и исследовательскую составляющую.

# **12. Open-source стратегия**

Я предлагаю использовать **Apache License 2.0**. Она подходит для проекта, который потенциально может использоваться и частными разработчиками, и коммерческими командами.

В репозитории обязательно должны быть:

- README с архитектурой и демонстрацией.
- CONTRIBUTING.md.
- SECURITY.md.
- LICENSE.
- CODE_OF_CONDUCT.md.
- GitHub Issues и Projects.
- CI с тестами и линтерами.
- Release notes.
- Документация по самостоятельному развёртыванию.

Структура GitHub README должна быть такой:

1. What is Jevio Sentinel?
2. Features.
3. Architecture.
4. Demo.
5. Quick Start.
6. Installation.
7. Configuration.
8. AI Agents.
9. Security.
10. Roadmap.
11. Contributing.

# **13. Финальная фиксация технических решений**

Вот конфигурация, которую я предлагаю принять за основу.

# **Jevio Sentinel v0.1**

Предлагаемая спецификация

| Компонент            | Решение                  |
| -------------------- | ------------------------ |
| Тип продукта         | Open-source self-hosted  |
| Архитектура          | Modular Monolith + Agent |
| Backend              | Python / FastAPI         |
| Infrastructure Agent | Go                       |
| Frontend             | React / TypeScript       |
| Database             | PostgreSQL               |
| Queue                | Redis Streams            |
| Metrics              | Prometheus               |
| Logs                 | Loki                     |
| Telemetry            | OpenTelemetry            |
| AI                   | Multi-Agent              |
| Orchestration        | Custom workflow engine   |
| Deployment           | Docker Compose           |
| Testing              | pytest + Go tests + E2E  |
| License              | Apache 2.0               |
| Initial OS           | Linux                    |

**Три архитектурных решения, которые я особенно хочу сохранить:**

1. AI не заменяет мониторинг. Сначала детерминированное обнаружение, потом AI-расследование.
2. Multi-agent система должна быть управляемой и воспроизводимой. Все результаты, доказательства и переходы состояний сохраняются.
3. Sentinel не должен требовать root-доступа ко всей инфраструктуре ради красивой демонстрации. Минимальные права и безопасность важнее автономности.

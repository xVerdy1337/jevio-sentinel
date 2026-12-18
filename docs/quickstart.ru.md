# Быстрый запуск Jevio Sentinel

Это предварительная версия для тестовой среды. Для первого знакомства достаточно локальной сборки с SQLite. Полный стек Compose включает PostgreSQL, Redis, OpenTelemetry Collector, Prometheus и Loki.

## Запуск без Docker на Windows

Откройте PowerShell в корне репозитория. Нужны Python 3.13, uv, Node 22 и pnpm.

```powershell
python scripts/configure.py
Set-Location apps/web
pnpm.cmd install --frozen-lockfile
pnpm.cmd build
Set-Location ../api
uv sync --frozen
uv run alembic upgrade head
$env:OLLAMA_MODEL = "lfm3:latest"
uv run uvicorn app.main:app --host 127.0.0.1 --port 8077
```

Команда с OLLAMA_MODEL предполагает, что модель уже установлена в локальной Ollama. Если пропустить её, по умолчанию будут работать только правила. Для повторного запуска собранного приложения достаточно последних двух команд из папки apps/api. Остановить процесс можно сочетанием Ctrl+C.

Откройте <http://127.0.0.1:8077>. Имя пользователя — **admin**. Пароль находится в переменной ADMIN_PASSWORD в корневом файле `.env`. Генератор сохраняет существующий файл. После создания пользователя изменение переменной не сменит пароль в базе.

## Проверка расследования

1. Нажмите **Load demo**, если в базе ещё нет демонстрационных хостов. Данные сохраняются в текущей базе. Для реальной инфраструктуры используйте отдельную установку.
2. Откройте **High memory usage**. Сравните значения RAM в разделе **Evidence**, счётчик перезапусков и отфильтрованные сообщения об ошибках.
3. Нажмите **Run investigation**. Через список запусков можно сравнить новый результат с исходным расчётом по правилам.
4. Раскройте этапы **Agent activity**. Значение **rules** обозначает расчёт по правилам. Значение **rules (fallback)** появляется при таймауте или отклонении ответа модели.
5. Проверьте предложенный план. **Approve plan** сохраняет подтверждение в журнале. Исполнения команд в Sentinel нет. После проверки восстановления выберите **Resolve**.

## Docker Compose

Запускайте из корня репозитория при работающем Docker Engine. Если локальная версия уже занимает порт 8077, задайте в корневом `.env` другую переменную PORT, например `PORT=8078`.

```sh
python scripts/configure.py
docker compose build api
docker compose up -d --wait
docker compose ps
```

Установка Compose имеет собственную базу PostgreSQL. Данные локальной версии на SQLite туда автоматически не переносятся. Остановка — `docker compose down`. Для доступа с других машин настройте HTTPS через обратный прокси, включите SECURE_COOKIE и ограничьте доступ к внутренним сервисам.

## Подключение Linux

Соберите агент из каталога agents/sentinel-agent на Linux командой `go build -o sentinel-agent ./cmd/sentinel-agent`. Для кросс-компиляции из PowerShell перед сборкой задайте `$env:GOOS="linux"` и нужное значение GOARCH. Например, для x86-64 подойдёт amd64.

Выберите **Add host → Generate token**. Токен действует десять минут и принимается один раз. На Linux выполните от отдельного пользователя без прав root в Bash следующие команды, указав адрес своего сервера.

```bash
export SENTINEL_URL=https://sentinel.example.org
read -rs -p 'Enrollment token: ' ENROLLMENT_TOKEN
export ENROLLMENT_TOKEN
./sentinel-agent
```

Для последующих запусков достаточно адреса и сохранённого файла identity.json. Удалите переменную из родительской оболочки командой `unset ENROLLMENT_TOKEN`. Сохраняйте каталог состояния в приватном месте. Для systemd есть [пример службы](../deploy/systemd/jevio-sentinel.service). Перед включением службы создайте пользователя sentinel, установите бинарный файл в /usr/local/bin, перенесите каталог состояния в /var/lib/jevio-sentinel с владельцем sentinel и правами 0700, запишите SENTINEL_URL в /etc/jevio-sentinel/agent.env.

Для наблюдения за Docker нужен локальный API-прокси с фильтрацией маршрутов и полей, описанный в [SECURITY.md](../SECURITY.md). Сбор логов по умолчанию выключен. Не давайте агенту прямой доступ к сокету Docker.

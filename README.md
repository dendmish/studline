# StudLine

[Открыть StudLine](https://studline.duckdns.org/ui/) · [Swagger](https://studline.duckdns.org/docs) · [Состояние](https://studline.duckdns.org/status)

Демонстрация доступна в течение тестового периода SpaceWeb. Соединение защищено HTTPS. Авторизации нет, поэтому используйте только вымышленные данные.

Студенческий планировщик учебных заданий.

## Быстрый запуск

Нужны Git и Python 3.12 или 3.13. На Ubuntu 26.04 установите их командой `sudo apt install git python3 python3-venv`. В Linux или macOS выполните следующие команды.

```bash
git clone https://github.com/dendmish/studline.git
cd studline
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Откройте [StudLine](http://127.0.0.1:8000/ui/), [проверку сервера](http://127.0.0.1:8000/status) или [Swagger UI](http://127.0.0.1:8000/docs). Для остановки нажмите Ctrl+C. При повторном запуске достаточно активировать окружение и запустить Uvicorn из корня проекта.

**Деморежим** хранит примеры в браузере. Для проверки API выберите «Деморежим → Сервер FastAPI», укажите адрес страницы до `/ui/` и нажмите «Применить». Данные между режимами не переносятся. Авторизации нет, все клиенты сервера работают с общими записями. Используйте только учебные примеры.

## Интерфейс

| Список и фильтры | Календарь | Предметы |
| --- | --- | --- |
| ![Задания](docs/tasks.png) | ![Календарь](docs/calendar.png) | ![Предметы](docs/subjects.png) |

[Подробнее о режимах интерфейса](frontend/README.md)

## Как устроено приложение

1. Браузер загружает HTML, CSS и JavaScript из `frontend/`. В `app.js` находятся список и календарь, в `subjects.js` — управление предметами. Сборка не требуется.
2. Uvicorn запускает приложение FastAPI из `main.py`. Оно раздаёт интерфейс и подключает маршруты из `routers/tasks.py` и `routers/subjects.py`.
3. За валидацию данных отвечает Pydantic (`schemas.py`). В `task_rules.py` определены статусы заданий и функция проверки просрочки. Результат проверки передаётся на фронтенд через поле `is_overdue`.
4. В `database.py` настроены соединение и сессии SQLAlchemy. Классы в `models.py` наследуют Base и сопоставляют объекты Python со строками таблиц SQLite. TaskRepository в `repositories/tasks.py` объединяет операции с заданиями в БД.

### Где хранятся данные

Файл `db.sqlite3` создаётся рядом с `database.py`. В базе данных две таблицы — `subjects` (предметы) и `tasks` (задания). Название предмета должно быть уникальным. У задания предусмотрены три статуса — `new`, `in_progress` и `done`.

Каждое задание привязано к предмету через `subject_id`. Удалить предмет можно только после удаления или переноса всех связанных с ним заданий.

## API

| Путь | Методы | Пример тела |
| --- | --- | --- |
| /status | GET | Без тела |
| /subjects | GET списка, POST создания | `{"name":"Алгебра"}` |
| /subjects/{subject_id} | PATCH названия, DELETE | `{"name":"Геометрия"}` |
| /tasks | GET списка, POST создания | `{"title":"Решить пример","subject_id":1,"deadline":"2026-12-17"}` |
| /tasks/{task_id} | GET одного задания, PATCH отдельных полей, DELETE | `{"status":"in_progress"}` |

Для GET и DELETE тело не требуется. Создание возвращает 201 и объект с id, удаление — 204. Ошибка 404 означает отсутствие записи, 409 — повтор имени предмета или попытку удалить предмет со связанными заданиями, 422 — ошибку входных данных. [Схема OpenAPI](http://127.0.0.1:8000/openapi.json).


## Автотесты и GitHub Actions

В корне проекта активируйте виртуальное окружение и установите зависимости для разработки. Для запуска тех же проверок, что и на GitHub, используйте Python 3.13.

```bash
python -m pip install -r requirements-dev.txt
python -m pytest -v --cov=main --cov=models --cov=schemas --cov=database --cov=task_rules --cov=routers --cov=repositories --cov-report=term-missing
```

Тесты в [tests/](tests/) проверяют состояние приложения, операции с предметами и заданиями, правила сроков и обработку ошибок. Для запросов к API тесты создают временную базу SQLite.

[GitHub Actions](https://github.com/dendmish/studline/actions/workflows/tests.yml) запускает проверки при push и pull request на Ubuntu с Python 3.13. Конфигурация находится в [tests.yml](.github/workflows/tests.yml). Все 32 автоматических теста прошли успешно. Покрытие кода бэкенда составляет 99%.

## Запуск на Linux

Для запуска в качестве службы используйте [инструкцию по установке](deployment/README.md). После установки проверяйте состояние командой `systemctl status studline`.

# Развертывание StudLine на Ubuntu 26.04 с systemd

Для установки потребуется сервер с Ubuntu, systemd и правами sudo. Приложение использует порт 8000, Nginx — порт 80.

Авторизация не предусмотрена, поэтому для публичной демонстрации рекомендуется использовать только тестовые данные.

## Установка

```bash
sudo apt update
sudo apt install -y git python3 python3-venv curl
git clone https://github.com/dendmish/studline.git
cd studline
sudo bash deployment/install.sh
systemctl is-enabled studline
systemctl is-active studline
curl -fsS http://127.0.0.1:8000/ui/ >/dev/null
sudo python3 deployment/check.py
```

Скрипт `install.sh` копирует приложение в `/opt/studline/app`, создаёт виртуальное окружение в `/opt/studline/venv` и настраивает автозапуск службы через systemd. Uvicorn запускается на `127.0.0.1:8000`. При аварийном завершении служба автоматически перезапускается через 3 секунды.


При успешной установке команды проверки возвращают `enabled` и `active`.

Скрипт `check.py` проверяет сохранение предметов, заданий и их статусов после перезапуска службы. При успешной проверке выводится `SQLite OK`.

Просмотр последних 50 записей журнала службы:

```bash
sudo journalctl -u studline -n 50 --no-pager
```

## Сетевой доступ

Для закрытого показа выполните на ноутбуке `ssh -L 8080:127.0.0.1:8000 user@SERVER_IP`, подставив логин и IP машины. Откройте [интерфейс](http://127.0.0.1:8080/ui/).

Для доступа к приложению по HTTP можно использовать Nginx в качестве обратного прокси. Следующие команды заменяют стандартную конфигурацию Nginx. HTTPS настраивается отдельно.

```bash
sudo apt install -y nginx
sudo cp /etc/nginx/sites-available/default /etc/nginx/default.before-studline
sudo install -m 644 deployment/nginx.conf /etc/nginx/sites-available/default
sudo nginx -t && sudo systemctl enable --now nginx && sudo systemctl reload nginx
```

Для внешнего доступа разрешите входящие подключения на порт 80, сохранив доступ по SSH. Порт 8000 оставьте закрытым для внешних подключений.

После настройки интерфейс доступен по адресу `http://SERVER_IP/ui/`, проверка состояния — `http://SERVER_IP/status`.

## Обновление приложения

Для обновления приложения выполните следующие команды из корня репозитория на ветке `main`.

```bash
git pull --ff-only origin main
sudo bash deployment/install.sh
sudo python3 deployment/check.py
```

Перед обновлением установщик сохраняет резервную копию существующей базы данных `db.sqlite3` в каталоге `/opt/studline`. При изменении структуры таблиц может потребоваться миграция базы данных.

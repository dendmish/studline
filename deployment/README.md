# StudLine на чистой Ubuntu 24.04 с systemd

Используйте отдельную виртуальную машину с sudo. На сервере должны быть свободны порты 8000 и 80. Для показа используйте только демонстрационные данные. Все посетители могут изменять и удалять записи.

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

Команды предполагают, что каталог deployment уже вошёл в main. До слияния распакуйте готовый архив и выполняйте команды с шага install.sh из папки с main.py.

Установщик копирует код в /opt/studline/app, создаёт окружение в /opt/studline/venv и включает службу при загрузке. Пользователь studline может создавать SQLite и журнал рядом с database.py. Sticky bit защищает принадлежащие root файлы от удаления службой. Uvicorn слушает только локальный адрес. При аварии systemd повторяет запуск через три секунды.

Ожидайте enabled, active и SQLite OK. Проверка создаёт предмет со случайным именем, перезапускает службу, сверяет запись и удаляет её. Задания в памяти процесса при этом сбрасываются. Логи доступны через `sudo journalctl -u studline -n 50 --no-pager`.

## Сетевой доступ

Для закрытого показа выполните на ноутбуке `ssh -L 8080:127.0.0.1:8000 user@SERVER_IP`, подставив логин и IP машины. Откройте [интерфейс](http://127.0.0.1:8080/ui/).

Для временной публичной демонстрации по HTTP на чистом сервере со штатным сайтом Nginx выполните следующие команды. Они заменяют конфигурацию стартовой страницы. HTTP передаёт данные открыто.

```bash
sudo apt install -y nginx
sudo cp /etc/nginx/sites-available/default /etc/nginx/default.before-studline
sudo install -m 644 deployment/nginx.conf /etc/nginx/sites-available/default
sudo nginx -t && sudo systemctl enable --now nginx && sudo systemctl reload nginx
```

Разрешите входящий TCP 80 в панели провайдера и в активном межсетевом экране, сохранив SSH. Оставьте 8000 закрытым. Проверьте http://SERVER_IP/ui/ и /status с телефона через мобильную сеть. Выберите серверный режим с адресом http://SERVER_IP. После показа закройте порт 80 и остановите выделенную виртуальную машину согласно условиям провайдера.

## Проверка и обновление

На выделенной демомашине создайте предмет через /docs, запишите id, выполните `sudo reboot`. После повторного подключения проверьте состояние службы и GET /subjects. Для проверки восстановления при сбое на тестовой машине выполните `sudo systemctl kill --signal=SIGKILL --kill-whom=main studline`, через пять секунд проверьте `systemctl status studline`.

После слияния изменений в main выполните из чистого клона на ветке main следующие команды.

```bash
git pull --ff-only origin main
sudo bash deployment/install.sh
sudo python3 deployment/check.py
```

Установщик сохраняет копию существующего db.sqlite3 в /opt/studline перед копированием кода. При изменении схемы БД предварительно согласуйте миграцию. Повторно проверьте создание, редактирование и удаление задания, сохранение после перезапуска, формат /openapi.json и актуальность снимков в README.

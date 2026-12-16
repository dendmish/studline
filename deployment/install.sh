#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
test "$(id -u)" = 0
test -d /run/systemd/system
test -f main.py
root=/opt/studline
if ! id studline >/dev/null 2>&1; then
    useradd --system --user-group --home-dir /nonexistent --shell /usr/sbin/nologin studline
fi
install -d -m 755 "$root"
install -d -o root -g studline -m 1770 "$root/app"
python3 -m venv "$root/venv"
"$root/venv/bin/python" -m pip install -r requirements.txt
if systemctl is-active --quiet studline; then
    systemctl stop studline
fi
if test -f "$root/app/db.sqlite3"; then
    cp -p "$root/app/db.sqlite3" "$root/backup-$(date +%s).sqlite3"
fi
cp -R ./*.py frontend routers repositories "$root/app/"
install -m 644 deployment/studline.service /etc/systemd/system/studline.service
systemctl daemon-reload
systemctl enable studline
systemctl restart studline
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:8000/status

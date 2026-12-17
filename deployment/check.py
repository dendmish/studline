"""Run against a demo instance only. Checks both tables after a service restart."""
import json
import subprocess
import time
import uuid
from urllib.request import Request, urlopen


def api(path, method="GET", body=None):
    data = json.dumps(body).encode() if body else None
    request = Request("http://127.0.0.1:8000" + path, data, method=method,
                      headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=4) as response:
        return json.loads(response.read() or b"null")


def verify(restart):
    name = "demo-" + uuid.uuid4().hex
    subject = api("/subjects", "POST", {"name": name})
    task = api("/tasks", "POST", {"title": name, "subject_id": subject["id"],
                                  "deadline": "2026-12-17"})
    path = "/tasks/" + str(task["id"])
    updated = api(path, "PATCH", {"status": "in_progress"})
    restart()
    for _ in range(25):
        try:
            api("/status")
            break
        except OSError:
            time.sleep(0.5)
    if subject not in api("/subjects"):
        raise RuntimeError("После перезапуска предмет не найден с прежним ID")
    if updated["status"] != "in_progress" or api(path) != updated:
        raise RuntimeError("Задание или статус не сохранились")
    api(path, "DELETE")
    api("/subjects/" + str(subject["id"]), "DELETE")
    print("SQLite OK", subject["id"])


if __name__ == "__main__":
    verify(lambda: subprocess.run(["systemctl", "restart", "studline"], check=True))

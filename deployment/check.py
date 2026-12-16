"""Run against a demo instance only. Restart clears in-memory tasks."""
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
    restart()
    for _ in range(25):
        try:
            api("/status")
            break
        except OSError:
            time.sleep(0.5)
    if subject not in api("/subjects"):
        raise RuntimeError("После перезапуска предмет не найден с прежним ID")
    api("/subjects/" + str(subject["id"]), "DELETE")
    print("SQLite OK", subject["id"])


if __name__ == "__main__":
    verify(lambda: subprocess.run(["systemctl", "restart", "studline"], check=True))

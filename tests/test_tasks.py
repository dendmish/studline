from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def subject_id(client: TestClient):
    response = client.post("/subjects", json={"name": "Эконометрика"})

    assert response.status_code == 201

    return response.json()["id"]

@pytest.fixture
def task(client: TestClient, subject_id: int):
    response = client.post("/tasks", json={"title": "Подготовиться к экзамену", "subject_id": subject_id, "deadline": "2026-12-25"})

    assert response.status_code == 201

    return response.json()


def test_create_task(client: TestClient, subject_id: int):
    response = client.post("/tasks", json={"title": "Подготовиться к экзамену", "subject_id": subject_id, "deadline": "2026-12-25"})

    assert response.status_code == 201

    data = response.json()

    assert data["id"] > 0
    assert data["title"] == "Подготовиться к экзамену"
    assert data["subject_id"] == subject_id
    assert data["deadline"] == "2026-12-25"
    assert data["status"] == "new"

def test_get_tasks(client: TestClient, task: dict):
    response = client.get("/tasks")

    assert response.status_code == 200
    assert response.json() == [task]


def test_get_task_by_id(client: TestClient, task: dict):
    response = client.get(f"/tasks/{task['id']}")

    assert response.status_code == 200
    assert response.json() == task


def test_get_missing_task(client: TestClient):
    response = client.get("/tasks/999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Задание не найдено"


def test_update_task_status(client: TestClient, task: dict):
    response = client.patch(f"/tasks/{task["id"]}", json={"status": "in_progress"})

    assert response.status_code == 200

    data = response.json()

    assert data["status"] == "in_progress"
    assert data["title"] == task["title"]
    assert data["deadline"] == task["deadline"]
    assert data["subject_id"] == task["subject_id"]


def test_update_task(client: TestClient, task: dict):
    response = client.patch(f"/tasks/{task["id"]}", json={"title": "Защитить проект StudLine", "deadline": "2026-12-30"})

    assert response.status_code == 200

    data = response.json()

    assert data["title"] == "Защитить проект StudLine"
    assert data["deadline"] == "2026-12-30"
    assert data["status"] == task["status"]


def test_update_task_invalid_status(client: TestClient, task: dict):
    response = client.patch(f"/tasks/{task["id"]}", json={"status": "incorrect"})

    assert response.status_code == 422


def test_update_missing_task(client: TestClient):
    response = client.patch("/tasks/999", json={"status": "done"})

    assert response.status_code == 404
    assert response.json()["detail"] == "Задание не найдено"


def test_update_task_subject(client: TestClient, task: dict):
    subject = client.post("/subjects", json={"name": "Машинное обучение"})

    assert subject.status_code == 201

    subject_id = subject.json()["id"]

    response = client.patch(f"/tasks/{task['id']}", json={"subject_id": subject_id})

    assert response.status_code == 200
    assert response.json()["subject_id"] == subject_id


def test_update_task_missing_subject(client: TestClient, task: dict):
    response = client.patch(f"/tasks/{task['id']}", json={"subject_id": 999})

    assert response.status_code == 404
    assert response.json()["detail"] == "Предмет не найден"

def test_delete_task(client: TestClient, task: dict):
    response = client.delete(f"/tasks/{task['id']}")

    assert response.status_code == 204

    deleted_task = client.get(f"/tasks/{task['id']}")

    assert deleted_task.status_code == 404


def test_delete_missing_task(client: TestClient):
    response = client.delete("/tasks/999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Задание не найдено"


def test_create_task_missing_subject(client: TestClient):
    response = client.post("/tasks", json={"title": "Подготовиться к экзамену", "subject_id": 999, "deadline": "2026-12-25"})

    assert response.status_code == 404
    assert response.json()["detail"] == "Предмет не найден"


def test_create_task_empty_title(client: TestClient, subject_id: int):
    response = client.post("/tasks", json={"title": "   ", "subject_id": subject_id, "deadline": "2026-12-25"})

    assert response.status_code == 422


def test_create_task_invalid_deadline(client: TestClient, subject_id: int):
    response = client.post("/tasks", json={"title": "Подготовиться к экзамену", "subject_id": subject_id, "deadline": "2026-02-30"})

    assert response.status_code == 422


def test_overdue_task(client: TestClient, subject_id: int):
    yesterday = date.today() - timedelta(days=1)

    response = client.post("/tasks", json={"title": "Сдать домашнее задание", "subject_id": subject_id, "deadline": yesterday.isoformat()})

    assert response.status_code == 201
    assert response.json()["is_overdue"] is True


def test_completed_task_is_not_overdue(client: TestClient, task: dict):
    yesterday = date.today() - timedelta(days=1)

    response = client.patch(f"/tasks/{task['id']}", json={"deadline": yesterday.isoformat(), "status": "done"})

    assert response.status_code == 200
    assert response.json()["is_overdue"] is False

def test_create_task_extra_field(client: TestClient, subject_id: int):
    response = client.post("/tasks", json={"title": "Подготовиться к экзамену", "subject_id": subject_id, "deadline": "2026-12-25", "unknown_field": "test"})

    assert response.status_code == 422

from fastapi.testclient import TestClient


def test_create_subject(client: TestClient):
    response = client.post("/subjects", json={"name": "Эконометрика"})

    assert response.status_code == 201

    data = response.json()

    assert data["name"] == "Эконометрика"
    assert data["id"] > 0

def test_get_subjects(client: TestClient):
    create_response = client.post("/subjects", json={"name": "Эконометрика"})

    assert create_response.status_code == 201

    response = client.get("/subjects")

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 1
    assert data[0]["name"] == "Эконометрика"
    assert data[0]["id"] == create_response.json()["id"]

def test_rename_subject(client: TestClient):
    create_response = client.post("/subjects", json={"name": "Эконометрика"})

    assert create_response.status_code == 201

    subject_id = create_response.json()["id"]

    response = client.patch(f"/subjects/{subject_id}", json={"name": "Машинное обучение"})

    assert response.status_code == 200
    data = response.json()

    assert data["id"] == subject_id
    assert data["name"] == "Машинное обучение"

def test_create_duplicate_subject(client: TestClient):
    response = client.post("/subjects", json={"name": "Эконометрика"})

    assert response.status_code == 201

    duplicate = client.post("/subjects", json={"name": "Эконометрика"})

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Предмет уже существует"

def test_create_empty_subject(client: TestClient):
    response = client.post("/subjects", json={"name": "   "})

    assert response.status_code == 422

def test_delete_subject(client: TestClient):
    response = client.post("/subjects", json={"name": "Эконометрика"})

    assert response.status_code == 201

    subject_id = response.json()["id"]

    delete_response = client.delete(f"/subjects/{subject_id}")

    assert delete_response.status_code == 204

    subjects = client.get("/subjects")

    assert subjects.status_code == 200
    assert subjects.json() == []

def test_delete_missing_subject(client: TestClient):
    response = client.delete("/subjects/999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Предмет не найден"

def test_delete_subject_with_tasks(client: TestClient):
    subject = client.post("/subjects", json={"name": "Эконометрика"})

    assert subject.status_code == 201

    subject_id = subject.json()["id"]

    task = client.post(
        "/tasks",
        json={
            "title": "Выполнить домашнее задание",
            "subject_id": subject_id,
            "deadline": "2026-12-25"
        }
    )

    assert task.status_code == 201

    response = client.delete(f"/subjects/{subject_id}")

    assert response.status_code == 409
    assert response.json()["detail"] == ("Нельзя удалить предмет, пока к нему привязаны задания")
    assert client.get("/subjects").json() == [subject.json()]
    assert client.get("/tasks").json() == [task.json()]
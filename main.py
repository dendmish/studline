from fastapi import FastAPI, HTTPException 
from fastapi.staticfiles import StaticFiles
from datetime import date
from itertools import count
from pydantic import BaseModel, ConfigDict, Field

from routers.subjects import router as subject_router


app = FastAPI(title="StudLine")

app.mount(
    "/ui",
    StaticFiles(directory="frontend", html=True),
    name="ui"
)
app.include_router(subject_router)


@app.get('/status')
def app_status():
    return{"status": "Ok"}

class TaskCreate(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
    )
    title: str = Field(min_length=1, max_length=200)
    subject: str = Field(default="", max_length=60)
    deadline: date
class Task(TaskCreate):
    id: int
    done: bool = False
task_ids = count(1)
tasks: list[Task] = []

class TaskUpdate(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    title: str | None = Field(
        default=None,
        min_length=1,
        max_length=200
    )
    subject: str | None = Field(
        default=None,
        max_length=60
    )
    deadline: date | None = None
    done: bool | None = None

@app.patch("/tasks/{task_id}")
def update_task(task_id: int, task_update: TaskUpdate) -> Task:
    for task in tasks:
        if task.id == task_id:
            changes = task_update.model_dump(exclude_none=True)

            for field, value in changes.items():
                setattr(task, field, value)

            return task

    raise HTTPException(
        status_code=404,
        detail="Задание не найдено"
    )

tasks.append(Task(id=next(task_ids), title="Finish FastAPI course", subject="Programming", deadline=date(2026, 12, 17)))

@app.get("/tasks")
def get_tasks() -> list[Task]:
    return tasks

@app.post("/tasks", status_code=201)
def create_task(data: TaskCreate) -> Task:
    task = Task(
        id=next(task_ids),
        **data.model_dump()
    )

    tasks.append(task)
    return task

@app.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: int):
    for task in tasks:
        if task.id == task_id:
            tasks.remove(task)
            return

    raise HTTPException(
        status_code=404,
        detail="Задание не найдено"
    )

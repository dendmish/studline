from sqlalchemy import select
from sqlalchemy.orm import Session
from models import Task
from schemas import TaskCreate, TaskUpdate

class TaskRepository:
    def __init__(self, session: Session):
        self.session = session

    def get_all(self) -> list[Task]:
        statement = select(Task).order_by(Task.id)
        return list(self.session.scalars(statement))

    def get_by_id(self, task_id: int) -> Task | None:
        return self.session.get(Task, task_id)

    def create(self, data: TaskCreate) -> Task: 
        task = Task(**data.model_dump())
        self.session.add(task)
        self.session.commit()
        self.session.refresh(task)

        return task

    def update(self, task: Task, data: TaskUpdate) -> Task:
        changes = data.model_dump(exclude_none=True)

        for field, value in changes.items():
            setattr(task, field, value)

        self.session.commit()
        self.session.refresh(task)

        return task

    def delete(self, task: Task) -> None:
        self.session.delete(task)
        self.session.commit()

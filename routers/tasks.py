from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Subject
from repositories.tasks import TaskRepository
from schemas import TaskCreate, TaskRead, TaskUpdate


router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("", response_model=list[TaskRead])
def get_tasks(db: Session = Depends(get_db)):
    repository = TaskRepository(db)
    return repository.get_all()

@router.get("/{task_id}", response_model=TaskRead)
def get_task(task_id: int, db: Session =Depends(get_db)):
    repository = TaskRepository(db)
    task = repository.get_by_id(task_id)

    if task is None:
        raise HTTPException(status_code=404, detail='Задание не найдено')
    return task


@router.post("", response_model=TaskRead, status_code=201)
def create_task(data: TaskCreate, db: Session = Depends(get_db)):
    subject = db.get(Subject, data.subject_id)

    if subject is None: 
        raise HTTPException(status_code=404, detail="Предмет не найден")

    repository = TaskRepository(db)
    return repository.create(data)


@router.patch("/{task_id}", response_model=TaskRead)
def update_task(task_id: int, data: TaskUpdate, db: Session = Depends(get_db)):
    repository = TaskRepository(db)
    task = repository.get_by_id(task_id)

    if task is None:
        raise HTTPException(status_code=404, detail="Задание не найдено")

    if data.subject_id is not None:
        subject = db.get(Subject, data.subject_id)

        if subject is None:
            raise HTTPException(status_code=404, detail="Предмет не найден")

    return repository.update(task, data)


@router.delete("/{task_id}", status_code=204)
def delete_task(task_id: int, db: Session = Depends(get_db)):
    repository = TaskRepository(db)
    task = repository.get_by_id(task_id)

    if task is None:
        raise HTTPException(status_code=404, detail="Задание не найдено")

    repository.delete(task)
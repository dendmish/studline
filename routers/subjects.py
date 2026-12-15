from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import Base, engine, get_db
from models import Subject
from schemas import SubjectCreate, SubjectRead


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    yield


router = APIRouter(prefix="/subjects", tags=["Subjects"], lifespan=lifespan)


@router.post("", status_code=201)
def create_subject(data: SubjectCreate, db: Session = Depends(get_db)) -> SubjectRead:
    subject = Subject(name=data.name)
    db.add(subject)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Предмет уже существует") from exc
    db.refresh(subject)
    return SubjectRead.model_validate(subject)


@router.get("")
def get_subjects(db: Session = Depends(get_db)) -> list[SubjectRead]:
    subjects = db.scalars(select(Subject).order_by(Subject.id))
    return [SubjectRead.model_validate(subject) for subject in subjects]

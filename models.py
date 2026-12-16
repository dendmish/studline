from datetime import date
from sqlalchemy import String, Enum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from database import Base
from schemas import TaskStatus


class Subject(Base):
    __tablename__ = "subjects"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id"))
    deadline: Mapped[date] = mapped_column()
    status: Mapped[TaskStatus] = mapped_column(
        Enum(TaskStatus, 
             values_callable=lambda statuses: [s.value for s in statuses],
             create_constraint=True,
        ),
        default=TaskStatus.NEW,
    )
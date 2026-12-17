from datetime import date
from task_rules import TaskStatus, is_overdue
from pydantic import BaseModel, ConfigDict, Field, computed_field

class TaskCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    subject_id: int = Field(gt=0)
    deadline: date

class TaskRead(TaskCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    status: TaskStatus

    @computed_field
    @property
    def is_overdue(self) -> bool:
        return is_overdue(self.deadline, self.status, date.today())

class TaskUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    subject_id: int | None = Field(default=None, gt=0)
    deadline: date | None = None
    status: TaskStatus | None = None 

class SubjectCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=1, max_length=60)


class SubjectRead(SubjectCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int

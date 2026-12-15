from datetime import date
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

class TaskCreate(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
    subject_id: int = Field(gt=0)
    deadline: date
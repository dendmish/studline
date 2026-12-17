from datetime import date
from enum import Enum

class TaskStatus(str, Enum):
    NEW = "new"
    IN_PROGRESS = "in_progress"
    DONE = "done"

def is_overdue(deadline: date, status: TaskStatus, today: date) -> bool:
    return deadline < today and status != TaskStatus.DONE


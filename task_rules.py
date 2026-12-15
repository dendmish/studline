from datetime import date
from schemas import TaskStatus

def is_overdue(deadline: date, status: TaskStatus, today: date) -> bool:
    return deadline < today and status != TaskStatus.DONE


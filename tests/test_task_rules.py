from datetime import date

from schemas import TaskStatus
from task_rules import is_overdue


def test_new_task_is_overdue():
    today = date(2026, 12, 17)
    deadline = date(2026, 12, 15)

    result = is_overdue(deadline, TaskStatus.NEW, today)

    assert result is True


def test_in_progress_task_is_overdue():
    today = date(2026, 12, 17)
    deadline = date(2026, 12, 16)

    result = is_overdue(deadline, TaskStatus.IN_PROGRESS, today)

    assert result is True


def test_completed_task_is_not_overdue():
    today = date(2026, 12, 17)
    deadline = date(2026, 12, 16)

    result = is_overdue(deadline, TaskStatus.DONE, today)

    assert result is False


def test_task_due_today_is_not_overdue():
    today = date(2026, 12, 17)
    deadline = date(2026, 12, 17)

    result = is_overdue(deadline, TaskStatus.NEW, today)

    assert result is False


def test_future_task_is_not_overdue():
    today = date(2026, 12, 17)
    deadline = date(2026, 12, 18)

    result = is_overdue(deadline, TaskStatus.NEW, today)

    assert result is False

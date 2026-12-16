from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from routers.tasks import router as task_router
from routers.subjects import router as subject_router


app = FastAPI(title="StudLine")
app.include_router(subject_router)
app.include_router(task_router)
app.mount(
    "/ui",
    StaticFiles(directory="frontend", html=True),
    name="ui"
)


@app.get('/status')
def app_status():
    return{"status": "Ok"}


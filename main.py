from fastapi import FastAPI

app = FastAPI(title="StudLine")

@app.get('/status')
def app_status():
    return{"status": "Ok"}
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db import init_db
from app.routers import boxes, images, projects


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db().close()
    yield


app = FastAPI(title="TaPaT", lifespan=lifespan)
app.include_router(projects.router)
app.include_router(images.router)
app.include_router(boxes.router)

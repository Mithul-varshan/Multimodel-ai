from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import (
    agents,
    auth,
    dashboard,
    interviews,
    multimodal,
    projects,
    reports,
    reviews,
    tasks,
    workspace,
)
from app.seed import seed_initial_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="SkillVerse AI API",
    description="Virtual IT Workplace powered by Agentic LangGraph & Multimodal Gemini AI",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded files cleanly for UI preview
app.mount("/uploads", StaticFiles(directory=str(settings.upload_path)), name="uploads")

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(projects.router)
app.include_router(tasks.router)
app.include_router(agents.router)
app.include_router(multimodal.router)
app.include_router(workspace.router)
app.include_router(reviews.router)
app.include_router(interviews.router)
app.include_router(reports.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "SkillVerse AI Backend",
        "gemini_configured": bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "YOUR_GEMINI_API_KEY"),
    }

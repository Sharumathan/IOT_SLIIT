from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import time
import os

from sqlalchemy import create_engine, Column, Integer, Float, MetaData, Table, asc
from sqlalchemy.orm import sessionmaker

# Database Configuration
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./sensor.db")

# Railway's PostgreSQL URL sometimes starts with "postgres://", but SQLAlchemy requires "postgresql://"
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(
    DATABASE_URL, 
    # check_same_thread is only needed for SQLite
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
metadata = MetaData()

readings = Table(
    "readings",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("timestamp", Integer),
    Column("temperature", Float),
    Column("humidity", Float),
    Column("smoke", Integer)
)

# Create tables
metadata.create_all(bind=engine)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SensorData(BaseModel):
    temperature: float
    humidity: float
    smoke: int

# Mount the static directory
if not os.path.exists("static"):
    os.makedirs("static")
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.post("/data")
def receive_data(data: SensorData):
    db = SessionLocal()
    ins = readings.insert().values(
        timestamp=int(time.time()),
        temperature=data.temperature,
        humidity=data.humidity,
        smoke=data.smoke
    )
    db.execute(ins)
    db.commit()
    db.close()
    return {"status": "stored"}

@app.get("/history")
def get_history(last_minutes: Optional[int] = None):
    db = SessionLocal()
    
    if last_minutes is not None:
        cutoff = int(time.time()) - (last_minutes * 60)
        query = readings.select().where(readings.c.timestamp >= cutoff).order_by(asc(readings.c.id))
    else:
        query = readings.select().order_by(asc(readings.c.id))
        
    result = db.execute(query).fetchall()
    db.close()
    
    # Return as list of lists exactly as sqlite did previously to avoid breaking frontend
    return [[r.timestamp, r.temperature, r.humidity, r.smoke] for r in result]

@app.get("/")
def home():
    return FileResponse("static/index.html")
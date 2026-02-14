from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, Query, File, UploadFile
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import io
import csv
import re
import base64
from PIL import Image
import httpx

# Cloud OCR configuration
OCR_SPACE_API_KEY = os.environ.get('OCR_SPACE_API_KEY', 'helloworld')  # Free API key
OCR_SPACE_URL = "https://api.ocr.space/parse/image"

# Optional: pytesseract for local MRZ OCR (fallback)
try:
    import pytesseract
    PYTESSERACT_AVAILABLE = True
except ImportError:
    PYTESSERACT_AVAILABLE = False
    print("Info: pytesseract not available - using cloud OCR (OCR.space)")

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'pilgrim_tracker')]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET', 'pilgrim-tracker-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Security
security = HTTPBearer()

# Create the main app
app = FastAPI(title="Pilgrim Tracker API")

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class UserBase(BaseModel):
    email: EmailStr
    name: str
    role: str = Field(..., pattern="^(admin|scanner)$")

class UserCreate(UserBase):
    password: str

class User(UserBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserInDB(User):
    password_hash: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class GroupBase(BaseModel):
    name: str
    expected_count: int = 0

class GroupCreate(GroupBase):
    pass

class Group(GroupBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

class PilgrimBase(BaseModel):
    full_name: str
    passport_number: str
    nationality: str
    date_of_birth: str
    gender: str = Field(..., pattern="^(male|female)$")
    health_notes: Optional[str] = ""
    assistance_needed: bool = False
    group_id: Optional[str] = None
    passport_expiry: Optional[str] = None  # Store but don't display

class PilgrimCreate(PilgrimBase):
    pass

class Pilgrim(PilgrimBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    qr_code_value: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

class PilgrimWithGroup(Pilgrim):
    group_name: Optional[str] = None

class CheckpointBase(BaseModel):
    name: str
    type: str = "standard"

class CheckpointCreate(CheckpointBase):
    pass

class Checkpoint(CheckpointBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ScanEventBase(BaseModel):
    pilgrim_id: str
    checkpoint_id: str
    status: str = Field(default="scanned", pattern="^(scanned|exception)$")
    exception_type: Optional[str] = None
    offline_synced: bool = False
    batch_label: Optional[str] = None  # For batch/bus scanning mode

class ScanEventCreate(ScanEventBase):
    timestamp: Optional[datetime] = None
    offline_id: Optional[str] = None

class ScanEvent(ScanEventBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    scanned_by_user_id: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class ScanEventWithDetails(ScanEvent):
    pilgrim_name: Optional[str] = None
    checkpoint_name: Optional[str] = None
    scanner_name: Optional[str] = None

class BulkScanSync(BaseModel):
    scans: List[ScanEventCreate]

class DashboardStats(BaseModel):
    total_pilgrims: int
    total_groups: int
    total_checkpoints: int
    total_scans: int
    checkpoints_stats: List[dict]

class SearchResult(BaseModel):
    pilgrim: Pilgrim
    group_name: Optional[str]
    last_scan: Optional[dict]

# ==================== AUTH HELPERS ====================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> UserInDB:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await db.users.find_one({"id": user_id})
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return UserInDB(**user)

async def require_admin(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if email exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = UserInDB(
        id=str(uuid.uuid4()),
        email=user_data.email,
        name=user_data.name,
        role=user_data.role,
        password_hash=get_password_hash(user_data.password)
    )
    await db.users.insert_one(user.dict())
    
    # Generate token
    token = create_access_token({"sub": user.id, "role": user.role})
    return TokenResponse(
        access_token=token,
        user=UserResponse(id=user.id, email=user.email, name=user.name, role=user.role)
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(login_data: LoginRequest):
    user = await db.users.find_one({"email": login_data.email})
    if not user or not verify_password(login_data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    user_obj = UserInDB(**user)
    token = create_access_token({"sub": user_obj.id, "role": user_obj.role})
    return TokenResponse(
        access_token=token,
        user=UserResponse(id=user_obj.id, email=user_obj.email, name=user_obj.name, role=user_obj.role)
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: UserInDB = Depends(get_current_user)):
    return UserResponse(id=current_user.id, email=current_user.email, name=current_user.name, role=current_user.role)

# ==================== GROUP ROUTES ====================

@api_router.post("/groups", response_model=Group)
async def create_group(group_data: GroupCreate, current_user: UserInDB = Depends(require_admin)):
    group = Group(**group_data.dict())
    await db.groups.insert_one(group.dict())
    return group

@api_router.get("/groups", response_model=List[Group])
async def list_groups(current_user: UserInDB = Depends(get_current_user)):
    groups = await db.groups.find().to_list(1000)
    return [Group(**g) for g in groups]

@api_router.get("/groups/{group_id}", response_model=Group)
async def get_group(group_id: str, current_user: UserInDB = Depends(get_current_user)):
    group = await db.groups.find_one({"id": group_id})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    return Group(**group)

@api_router.put("/groups/{group_id}", response_model=Group)
async def update_group(group_id: str, group_data: GroupCreate, current_user: UserInDB = Depends(require_admin)):
    result = await db.groups.update_one({"id": group_id}, {"$set": group_data.dict()})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Group not found")
    group = await db.groups.find_one({"id": group_id})
    return Group(**group)

@api_router.delete("/groups/{group_id}")
async def delete_group(group_id: str, current_user: UserInDB = Depends(require_admin)):
    result = await db.groups.delete_one({"id": group_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Group not found")
    return {"message": "Group deleted"}

# ==================== CHECKPOINT ROUTES ====================

@api_router.post("/checkpoints", response_model=Checkpoint)
async def create_checkpoint(checkpoint_data: CheckpointCreate, current_user: UserInDB = Depends(require_admin)):
    checkpoint = Checkpoint(**checkpoint_data.dict())
    await db.checkpoints.insert_one(checkpoint.dict())
    return checkpoint

@api_router.get("/checkpoints", response_model=List[Checkpoint])
async def list_checkpoints(current_user: UserInDB = Depends(get_current_user)):
    checkpoints = await db.checkpoints.find().to_list(1000)
    return [Checkpoint(**c) for c in checkpoints]

@api_router.get("/checkpoints/{checkpoint_id}", response_model=Checkpoint)
async def get_checkpoint(checkpoint_id: str, current_user: UserInDB = Depends(get_current_user)):
    checkpoint = await db.checkpoints.find_one({"id": checkpoint_id})
    if not checkpoint:
        raise HTTPException(status_code=404, detail="Checkpoint not found")
    return Checkpoint(**checkpoint)

@api_router.put("/checkpoints/{checkpoint_id}", response_model=Checkpoint)
async def update_checkpoint(checkpoint_id: str, checkpoint_data: CheckpointCreate, current_user: UserInDB = Depends(require_admin)):
    result = await db.checkpoints.update_one({"id": checkpoint_id}, {"$set": checkpoint_data.dict()})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Checkpoint not found")
    checkpoint = await db.checkpoints.find_one({"id": checkpoint_id})
    return Checkpoint(**checkpoint)

@api_router.delete("/checkpoints/{checkpoint_id}")
async def delete_checkpoint(checkpoint_id: str, current_user: UserInDB = Depends(require_admin)):
    result = await db.checkpoints.delete_one({"id": checkpoint_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Checkpoint not found")
    return {"message": "Checkpoint deleted"}

# ==================== PILGRIM ROUTES ====================

@api_router.post("/pilgrims", response_model=Pilgrim)
async def create_pilgrim(pilgrim_data: PilgrimCreate, current_user: UserInDB = Depends(require_admin)):
    pilgrim = Pilgrim(**pilgrim_data.dict())
    await db.pilgrims.insert_one(pilgrim.dict())
    
    # Update group count if assigned
    if pilgrim.group_id:
        await db.groups.update_one({"id": pilgrim.group_id}, {"$inc": {"expected_count": 1}})
    
    return pilgrim

@api_router.get("/pilgrims", response_model=List[PilgrimWithGroup])
async def list_pilgrims(
    group_id: Optional[str] = None,
    search: Optional[str] = None,
    current_user: UserInDB = Depends(get_current_user)
):
    query = {}
    if group_id:
        query["group_id"] = group_id
    if search:
        query["$or"] = [
            {"full_name": {"$regex": search, "$options": "i"}},
            {"passport_number": {"$regex": search, "$options": "i"}}
        ]
    
    pilgrims = await db.pilgrims.find(query).to_list(1000)
    
    # Get group names
    group_ids = list(set(p.get("group_id") for p in pilgrims if p.get("group_id")))
    groups = await db.groups.find({"id": {"$in": group_ids}}).to_list(100)
    group_map = {g["id"]: g["name"] for g in groups}
    
    result = []
    for p in pilgrims:
        pilgrim = PilgrimWithGroup(**p, group_name=group_map.get(p.get("group_id")))
        result.append(pilgrim)
    
    return result

@api_router.get("/pilgrims/{pilgrim_id}", response_model=PilgrimWithGroup)
async def get_pilgrim(pilgrim_id: str, current_user: UserInDB = Depends(get_current_user)):
    pilgrim = await db.pilgrims.find_one({"id": pilgrim_id})
    if not pilgrim:
        raise HTTPException(status_code=404, detail="Pilgrim not found")
    
    group_name = None
    if pilgrim.get("group_id"):
        group = await db.groups.find_one({"id": pilgrim["group_id"]})
        if group:
            group_name = group["name"]
    
    return PilgrimWithGroup(**pilgrim, group_name=group_name)

@api_router.get("/pilgrims/qr/{qr_code_value}", response_model=PilgrimWithGroup)
async def get_pilgrim_by_qr(qr_code_value: str, current_user: UserInDB = Depends(get_current_user)):
    pilgrim = await db.pilgrims.find_one({"qr_code_value": qr_code_value})
    if not pilgrim:
        raise HTTPException(status_code=404, detail="Pilgrim not found")
    
    group_name = None
    if pilgrim.get("group_id"):
        group = await db.groups.find_one({"id": pilgrim["group_id"]})
        if group:
            group_name = group["name"]
    
    return PilgrimWithGroup(**pilgrim, group_name=group_name)

@api_router.put("/pilgrims/{pilgrim_id}", response_model=Pilgrim)
async def update_pilgrim(pilgrim_id: str, pilgrim_data: PilgrimCreate, current_user: UserInDB = Depends(require_admin)):
    existing = await db.pilgrims.find_one({"id": pilgrim_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Pilgrim not found")
    
    # Handle group change
    old_group_id = existing.get("group_id")
    new_group_id = pilgrim_data.group_id
    
    result = await db.pilgrims.update_one({"id": pilgrim_id}, {"$set": pilgrim_data.dict()})
    
    # Update group counts if group changed
    if old_group_id != new_group_id:
        if old_group_id:
            await db.groups.update_one({"id": old_group_id}, {"$inc": {"expected_count": -1}})
        if new_group_id:
            await db.groups.update_one({"id": new_group_id}, {"$inc": {"expected_count": 1}})
    
    pilgrim = await db.pilgrims.find_one({"id": pilgrim_id})
    return Pilgrim(**pilgrim)

@api_router.delete("/pilgrims/{pilgrim_id}")
async def delete_pilgrim(pilgrim_id: str, current_user: UserInDB = Depends(require_admin)):
    pilgrim = await db.pilgrims.find_one({"id": pilgrim_id})
    if not pilgrim:
        raise HTTPException(status_code=404, detail="Pilgrim not found")
    
    # Update group count
    if pilgrim.get("group_id"):
        await db.groups.update_one({"id": pilgrim["group_id"]}, {"$inc": {"expected_count": -1}})
    
    await db.pilgrims.delete_one({"id": pilgrim_id})
    return {"message": "Pilgrim deleted"}

# ==================== SCAN EVENT ROUTES ====================

@api_router.post("/scans", response_model=ScanEvent)
async def create_scan(scan_data: ScanEventCreate, current_user: UserInDB = Depends(get_current_user)):
    # Verify pilgrim exists
    pilgrim = await db.pilgrims.find_one({"id": scan_data.pilgrim_id})
    if not pilgrim:
        raise HTTPException(status_code=404, detail="Pilgrim not found")
    
    # Check for duplicate scan at same checkpoint (within last hour)
    one_hour_ago = datetime.utcnow() - timedelta(hours=1)
    existing = await db.scan_events.find_one({
        "pilgrim_id": scan_data.pilgrim_id,
        "checkpoint_id": scan_data.checkpoint_id,
        "timestamp": {"$gte": one_hour_ago}
    })
    
    is_duplicate = existing is not None
    
    scan = ScanEvent(
        pilgrim_id=scan_data.pilgrim_id,
        checkpoint_id=scan_data.checkpoint_id,
        scanned_by_user_id=current_user.id,
        status=scan_data.status,
        exception_type=scan_data.exception_type,
        offline_synced=scan_data.offline_synced,
        batch_label=scan_data.batch_label,
        timestamp=scan_data.timestamp or datetime.utcnow()
    )
    await db.scan_events.insert_one(scan.dict())
    
    # Add duplicate flag to response
    response_dict = scan.dict()
    response_dict["is_duplicate"] = is_duplicate
    
    return scan

@api_router.post("/scans/bulk", response_model=dict)
async def bulk_sync_scans(bulk_data: BulkScanSync, current_user: UserInDB = Depends(get_current_user)):
    """Sync offline scans in bulk"""
    synced_count = 0
    errors = []
    
    for scan_data in bulk_data.scans:
        try:
            # Check if already synced (by offline_id)
            if scan_data.offline_id:
                existing = await db.scan_events.find_one({"offline_id": scan_data.offline_id})
                if existing:
                    continue
            
            scan = ScanEvent(
                pilgrim_id=scan_data.pilgrim_id,
                checkpoint_id=scan_data.checkpoint_id,
                scanned_by_user_id=current_user.id,
                status=scan_data.status,
                exception_type=scan_data.exception_type,
                offline_synced=True,
                batch_label=scan_data.batch_label,
                timestamp=scan_data.timestamp or datetime.utcnow()
            )
            scan_dict = scan.dict()
            if scan_data.offline_id:
                scan_dict["offline_id"] = scan_data.offline_id
            
            await db.scan_events.insert_one(scan_dict)
            synced_count += 1
        except Exception as e:
            errors.append(str(e))
    
    return {"synced": synced_count, "errors": errors}

@api_router.get("/scans", response_model=List[ScanEventWithDetails])
async def list_scans(
    checkpoint_id: Optional[str] = None,
    pilgrim_id: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(default=100, le=1000),
    current_user: UserInDB = Depends(get_current_user)
):
    query = {}
    if checkpoint_id:
        query["checkpoint_id"] = checkpoint_id
    if pilgrim_id:
        query["pilgrim_id"] = pilgrim_id
    if status:
        query["status"] = status
    
    scans = await db.scan_events.find(query).sort("timestamp", -1).limit(limit).to_list(limit)
    
    # Get related data with projection (only fetch needed fields)
    pilgrim_ids = list(set(s["pilgrim_id"] for s in scans))
    checkpoint_ids = list(set(s["checkpoint_id"] for s in scans))
    user_ids = list(set(s["scanned_by_user_id"] for s in scans))
    
    pilgrims = await db.pilgrims.find({"id": {"$in": pilgrim_ids}}, {"id": 1, "full_name": 1}).to_list(1000)
    checkpoints = await db.checkpoints.find({"id": {"$in": checkpoint_ids}}, {"id": 1, "name": 1}).to_list(100)
    users = await db.users.find({"id": {"$in": user_ids}}, {"id": 1, "name": 1}).to_list(100)
    
    pilgrim_map = {p["id"]: p["full_name"] for p in pilgrims}
    checkpoint_map = {c["id"]: c["name"] for c in checkpoints}
    user_map = {u["id"]: u["name"] for u in users}
    
    result = []
    for s in scans:
        scan = ScanEventWithDetails(
            **s,
            pilgrim_name=pilgrim_map.get(s["pilgrim_id"]),
            checkpoint_name=checkpoint_map.get(s["checkpoint_id"]),
            scanner_name=user_map.get(s["scanned_by_user_id"])
        )
        result.append(scan)
    
    return result

@api_router.get("/scans/export")
async def export_scans_csv(
    checkpoint_id: Optional[str] = None,
    current_user: UserInDB = Depends(require_admin)
):
    query = {}
    if checkpoint_id:
        query["checkpoint_id"] = checkpoint_id
    
    scans = await db.scan_events.find(query).sort("timestamp", -1).to_list(10000)
    
    # Get related data with projection (only fetch needed fields)
    pilgrim_ids = list(set(s["pilgrim_id"] for s in scans))
    checkpoint_ids = list(set(s["checkpoint_id"] for s in scans))
    
    pilgrims = await db.pilgrims.find({"id": {"$in": pilgrim_ids}}, {"id": 1, "full_name": 1, "passport_number": 1}).to_list(1000)
    checkpoints = await db.checkpoints.find({"id": {"$in": checkpoint_ids}}, {"id": 1, "name": 1}).to_list(100)
    
    pilgrim_map = {p["id"]: p for p in pilgrims}
    checkpoint_map = {c["id"]: c["name"] for c in checkpoints}
    
    # Generate CSV
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Timestamp", "Pilgrim Name", "Passport", "Checkpoint", "Status", "Exception Type"])
    
    for s in scans:
        pilgrim = pilgrim_map.get(s["pilgrim_id"], {})
        writer.writerow([
            s["timestamp"].isoformat() if isinstance(s["timestamp"], datetime) else s["timestamp"],
            pilgrim.get("full_name", "Unknown"),
            pilgrim.get("passport_number", ""),
            checkpoint_map.get(s["checkpoint_id"], "Unknown"),
            s["status"],
            s.get("exception_type", "")
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=scan_events.csv"}
    )

# ==================== SEARCH ROUTE ====================

@api_router.get("/search", response_model=SearchResult)
async def search_pilgrim(
    q: str = Query(..., min_length=1),
    current_user: UserInDB = Depends(get_current_user)
):
    # Search by name, passport, or QR code
    pilgrim = await db.pilgrims.find_one({
        "$or": [
            {"full_name": {"$regex": q, "$options": "i"}},
            {"passport_number": {"$regex": q, "$options": "i"}},
            {"qr_code_value": q}
        ]
    })
    
    if not pilgrim:
        raise HTTPException(status_code=404, detail="Pilgrim not found")
    
    # Get group name
    group_name = None
    if pilgrim.get("group_id"):
        group = await db.groups.find_one({"id": pilgrim["group_id"]})
        if group:
            group_name = group["name"]
    
    # Get last scan
    last_scan = await db.scan_events.find_one(
        {"pilgrim_id": pilgrim["id"]},
        sort=[("timestamp", -1)]
    )
    
    last_scan_info = None
    if last_scan:
        checkpoint = await db.checkpoints.find_one({"id": last_scan["checkpoint_id"]})
        last_scan_info = {
            "checkpoint_name": checkpoint["name"] if checkpoint else "Unknown",
            "timestamp": last_scan["timestamp"].isoformat() if isinstance(last_scan["timestamp"], datetime) else last_scan["timestamp"],
            "status": last_scan["status"]
        }
    
    return SearchResult(
        pilgrim=Pilgrim(**pilgrim),
        group_name=group_name,
        last_scan=last_scan_info
    )

# ==================== DASHBOARD ROUTE ====================

@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard(current_user: UserInDB = Depends(get_current_user)):
    total_pilgrims = await db.pilgrims.count_documents({})
    total_groups = await db.groups.count_documents({})
    total_checkpoints = await db.checkpoints.count_documents({})
    total_scans = await db.scan_events.count_documents({})
    
    # Get per-checkpoint stats
    checkpoints = await db.checkpoints.find().to_list(100)
    groups = await db.groups.find().to_list(100)
    total_expected = sum(g.get("expected_count", 0) for g in groups)
    
    checkpoints_stats = []
    for cp in checkpoints:
        scanned = await db.scan_events.count_documents({
            "checkpoint_id": cp["id"],
            "status": "scanned"
        })
        # Count unique pilgrims scanned
        pipeline = [
            {"$match": {"checkpoint_id": cp["id"], "status": "scanned"}},
            {"$group": {"_id": "$pilgrim_id"}},
            {"$count": "unique_pilgrims"}
        ]
        result = await db.scan_events.aggregate(pipeline).to_list(1)
        unique_scanned = result[0]["unique_pilgrims"] if result else 0
        
        checkpoints_stats.append({
            "id": cp["id"],
            "name": cp["name"],
            "type": cp.get("type", "standard"),
            "scanned": unique_scanned,
            "expected": total_expected,
            "total_scans": scanned
        })
    
    return DashboardStats(
        total_pilgrims=total_pilgrims,
        total_groups=total_groups,
        total_checkpoints=total_checkpoints,
        total_scans=total_scans,
        checkpoints_stats=checkpoints_stats
    )

# ==================== CHECK DUPLICATE ROUTE ====================

@api_router.get("/scans/check-duplicate")
async def check_duplicate(
    pilgrim_id: str,
    checkpoint_id: str,
    current_user: UserInDB = Depends(get_current_user)
):
    """Check if pilgrim was already scanned at this checkpoint recently"""
    one_hour_ago = datetime.utcnow() - timedelta(hours=1)
    existing = await db.scan_events.find_one({
        "pilgrim_id": pilgrim_id,
        "checkpoint_id": checkpoint_id,
        "timestamp": {"$gte": one_hour_ago}
    })
    
    return {"is_duplicate": existing is not None}

# ==================== MRZ PARSING ROUTES ====================

# Country code to name mapping for common passport countries
COUNTRY_CODES = {
    "SAU": "Saudi Arabia", "EGY": "Egypt", "PAK": "Pakistan", "IDN": "Indonesia",
    "MYS": "Malaysia", "TUR": "Turkey", "BGD": "Bangladesh", "IND": "India",
    "NGA": "Nigeria", "MAR": "Morocco", "JOR": "Jordan", "IRQ": "Iraq",
    "SYR": "Syria", "YEM": "Yemen", "OMN": "Oman", "KWT": "Kuwait",
    "ARE": "United Arab Emirates", "QAT": "Qatar", "BHR": "Bahrain",
    "GBR": "United Kingdom", "USA": "United States", "CAN": "Canada",
    "AUS": "Australia", "FRA": "France", "DEU": "Germany", "ITA": "Italy",
}

class MRZParseRequest(BaseModel):
    mrz_text: str  # Two MRZ lines separated by newline

class MRZImageRequest(BaseModel):
    image_base64: str  # Base64 encoded passport image

class MRZParseResponse(BaseModel):
    success: bool
    data: Optional[dict] = None
    error: Optional[str] = None

def parse_mrz_date(date_str: str) -> str:
    """Convert YYMMDD to YYYY-MM-DD"""
    if len(date_str) != 6:
        return ""
    yy, mm, dd = date_str[:2], date_str[2:4], date_str[4:6]
    # Assume years 00-30 are 2000s, 31-99 are 1900s
    year = int(yy)
    if year <= 30:
        year += 2000
    else:
        year += 1900
    return f"{year}-{mm}-{dd}"

def parse_mrz_lines(line1: str, line2: str) -> dict:
    """Parse TD3 format MRZ (passport, 2 lines of 44 chars)"""
    try:
        # Clean lines
        line1 = line1.strip().upper().replace(' ', '')
        line2 = line2.strip().upper().replace(' ', '')
        
        # Validate lengths
        if len(line1) < 44 or len(line2) < 44:
            # Try TD2 format (36 chars)
            if len(line1) >= 36 and len(line2) >= 36:
                return parse_mrz_td2(line1, line2)
            return {"error": "Invalid MRZ format - lines too short"}
        
        # TD3 format parsing
        doc_type = line1[0:2].replace('<', '')
        country_code = line1[2:5]
        names_section = line1[5:44]
        
        # Parse names (surname<<given_names)
        name_parts = names_section.split('<<')
        surname = name_parts[0].replace('<', ' ').strip() if len(name_parts) > 0 else ""
        given_names = name_parts[1].replace('<', ' ').strip() if len(name_parts) > 1 else ""
        full_name = f"{given_names} {surname}".strip()
        
        # Line 2 parsing
        passport_number = line2[0:9].replace('<', '').strip()
        nationality = line2[10:13]
        date_of_birth = parse_mrz_date(line2[13:19])
        sex = line2[20]
        expiry_date = parse_mrz_date(line2[21:27])
        
        gender = "female" if sex == "F" else "male"
        
        return {
            "full_name": full_name.title(),
            "passport_number": passport_number,
            "nationality": COUNTRY_CODES.get(nationality, nationality),
            "nationality_code": nationality,
            "date_of_birth": date_of_birth,
            "gender": gender,
            "passport_expiry": expiry_date,
        }
    except Exception as e:
        return {"error": f"MRZ parsing failed: {str(e)}"}

def parse_mrz_td2(line1: str, line2: str) -> dict:
    """Parse TD2 format MRZ (ID cards, 2 lines of 36 chars)"""
    try:
        doc_type = line1[0:2].replace('<', '')
        country_code = line1[2:5]
        names_section = line1[5:36]
        
        name_parts = names_section.split('<<')
        surname = name_parts[0].replace('<', ' ').strip() if len(name_parts) > 0 else ""
        given_names = name_parts[1].replace('<', ' ').strip() if len(name_parts) > 1 else ""
        full_name = f"{given_names} {surname}".strip()
        
        passport_number = line2[0:9].replace('<', '').strip()
        nationality = line2[10:13]
        date_of_birth = parse_mrz_date(line2[13:19])
        sex = line2[20]
        expiry_date = parse_mrz_date(line2[21:27])
        
        gender = "female" if sex == "F" else "male"
        
        return {
            "full_name": full_name.title(),
            "passport_number": passport_number,
            "nationality": COUNTRY_CODES.get(nationality, nationality),
            "nationality_code": nationality,
            "date_of_birth": date_of_birth,
            "gender": gender,
            "passport_expiry": expiry_date,
        }
    except Exception as e:
        return {"error": f"TD2 MRZ parsing failed: {str(e)}"}

@api_router.post("/mrz/parse", response_model=MRZParseResponse)
async def parse_mrz_text(request: MRZParseRequest, current_user: UserInDB = Depends(require_admin)):
    """Parse MRZ text (2 lines) and extract passport data"""
    try:
        lines = request.mrz_text.strip().split('\n')
        if len(lines) < 2:
            return MRZParseResponse(success=False, error="MRZ must have 2 lines")
        
        result = parse_mrz_lines(lines[0], lines[1])
        if "error" in result:
            return MRZParseResponse(success=False, error=result["error"])
        
        return MRZParseResponse(success=True, data=result)
    except Exception as e:
        return MRZParseResponse(success=False, error=str(e))

@api_router.post("/mrz/ocr", response_model=MRZParseResponse)
async def ocr_mrz_image(request: MRZImageRequest, current_user: UserInDB = Depends(require_admin)):
    """Extract MRZ from passport image using Cloud OCR - image is NOT stored"""
    
    try:
        logger.info("Starting MRZ OCR processing")
        
        # Decode base64 image
        try:
            image_data = base64.b64decode(request.image_base64)
            logger.info(f"Decoded image data, size: {len(image_data)} bytes")
        except Exception as e:
            logger.error(f"Base64 decode failed: {e}")
            return MRZParseResponse(success=False, error="Invalid image data format")
        
        # Try cloud OCR first (OCR.space)
        ocr_text = await perform_cloud_ocr(image_data)
        
        if not ocr_text:
            # Fall back to local pytesseract if available
            if PYTESSERACT_AVAILABLE:
                logger.info("Cloud OCR failed, trying local pytesseract")
                ocr_text = perform_local_ocr(image_data)
            
            if not ocr_text:
                return MRZParseResponse(
                    success=False, 
                    error="OCR could not extract text from image. Please try a clearer image or use manual input."
                )
        
        logger.info(f"OCR extracted text: {ocr_text[:200]}...")
        
        # Parse MRZ from OCR text
        result = parse_mrz_from_ocr_text(ocr_text)
        
        if "error" in result:
            logger.warning(f"MRZ parse error: {result['error']}")
            return MRZParseResponse(success=False, error=result["error"])
        
        logger.info(f"MRZ parsed successfully: {result.get('full_name', 'unknown')}")
        return MRZParseResponse(success=True, data=result)
        
    except Exception as e:
        logger.error(f"MRZ OCR failed: {str(e)}")
        return MRZParseResponse(success=False, error=f"OCR processing failed: {str(e)}")


async def perform_cloud_ocr(image_data: bytes) -> Optional[str]:
    """Perform OCR using OCR.space cloud API"""
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Encode image to base64 for API
            image_base64 = base64.b64encode(image_data).decode('utf-8')
            
            # Determine image type
            image_type = "image/jpeg"
            if image_data[:4] == b'\x89PNG':
                image_type = "image/png"
            
            payload = {
                'apikey': OCR_SPACE_API_KEY,
                'language': 'eng',
                'isOverlayRequired': 'false',
                'detectOrientation': 'true',
                'scale': 'true',
                'OCREngine': '2',  # Engine 2 is better for typed text
                'base64Image': f'data:{image_type};base64,{image_base64}'
            }
            
            response = await client.post(OCR_SPACE_URL, data=payload)
            result = response.json()
            
            logger.info(f"OCR.space response: {result}")
            
            if result.get('IsErroredOnProcessing'):
                logger.error(f"OCR.space error: {result.get('ErrorMessage')}")
                return None
            
            parsed_results = result.get('ParsedResults', [])
            if not parsed_results:
                return None
            
            extracted_text = parsed_results[0].get('ParsedText', '')
            return extracted_text
            
    except Exception as e:
        logger.error(f"Cloud OCR failed: {e}")
        return None


def perform_local_ocr(image_data: bytes) -> Optional[str]:
    """Perform OCR using local pytesseract (fallback)"""
    if not PYTESSERACT_AVAILABLE:
        return None
    
    try:
        from PIL import ImageEnhance, ImageFilter
        
        image = Image.open(io.BytesIO(image_data))
        
        # Convert to RGB if needed
        if image.mode == 'RGBA':
            image = image.convert('RGB')
        
        # Convert to grayscale and enhance
        gray_image = image.convert('L')
        enhanced = ImageEnhance.Contrast(gray_image).enhance(2.5)
        enhanced = enhanced.filter(ImageFilter.SHARPEN)
        
        # Extract text
        text = pytesseract.image_to_string(enhanced, config='--oem 3 --psm 6')
        return text
        
    except Exception as e:
        logger.error(f"Local OCR failed: {e}")
        return None


def parse_mrz_from_ocr_text(ocr_text: str) -> dict:
    """Parse MRZ lines from OCR text output"""
    lines = ocr_text.split('\n')
    
    line1_candidates = []  # Name line (starts with P<)
    line2_candidates = []  # Data line (passport number, dates)
    
    for line in lines:
        # Clean up the line
        clean = line.replace(' ', '').upper()
        clean = ''.join(c for c in clean if c.isalnum() or c == '<')
        
        if len(clean) < 30:
            continue
        
        # Line 1: Name line - starts with P<
        if clean.startswith('P<') and '<' in clean[2:] and len(clean) >= 40:
            if len(clean) >= 40:
                line1_candidates.append(clean)
                logger.info(f"Found Line1 candidate: {clean}")
        
        # Line 2: Data line - starts with alphanumeric, NOT P<
        elif not clean.startswith('P<') and clean[0].isalnum():
            # Check if it has the right pattern: mix of letters and numbers
            alpha_count = sum(1 for c in clean[:20] if c.isalpha())
            digit_count = sum(1 for c in clean[:20] if c.isdigit())
            
            if digit_count >= 8 and alpha_count >= 2 and len(clean) >= 40:
                line2_candidates.append(clean)
                logger.info(f"Found Line2 candidate: {clean}")
    
    # Select best candidates
    if not line1_candidates:
        logger.warning("No Line1 (name line) found")
        return {"error": "Could not find passport name line (P<...). Please use a clearer image or Manual entry."}
    
    if not line2_candidates:
        logger.warning("No Line2 (data line) found")
        return {"error": "Could not find passport data line. Please use a clearer image or Manual entry."}
    
    # Pick the longest/best candidates
    line1 = max(line1_candidates, key=len)[:44]  # MRZ line 1 is 44 chars
    line2 = max(line2_candidates, key=len)[:44]  # MRZ line 2 is 44 chars
    
    # Normalize: pad with < if too short
    line1 = line1.ljust(44, '<')
    line2 = line2.ljust(44, '<')
    
    logger.info(f"Final MRZ - Line1: {line1}, Line2: {line2}")
    
    # Parse the MRZ lines
    return parse_mrz_lines(line1, line2)

# ==================== BATCH SCANNING ROUTES ====================

class BatchCompletionRequest(BaseModel):
    checkpoint_id: str
    group_id: Optional[str] = None
    batch_label: Optional[str] = None
    scanned_pilgrim_ids: List[str]

class BatchSummaryResponse(BaseModel):
    total_expected: int
    total_scanned: int
    missing_count: int
    missing_pilgrims: List[dict]

@api_router.post("/batch/summary", response_model=BatchSummaryResponse)
async def get_batch_summary(
    request: BatchCompletionRequest,
    current_user: UserInDB = Depends(get_current_user)
):
    """Get summary of a batch scan session"""
    # Get expected pilgrims
    query = {}
    if request.group_id:
        query["group_id"] = request.group_id
    
    all_pilgrims = await db.pilgrims.find(query).to_list(1000)
    total_expected = len(all_pilgrims)
    
    # Find missing pilgrims
    scanned_set = set(request.scanned_pilgrim_ids)
    missing_pilgrims = []
    for p in all_pilgrims:
        if p["id"] not in scanned_set:
            missing_pilgrims.append({
                "id": p["id"],
                "full_name": p["full_name"],
                "passport_number": p["passport_number"],
                "group_id": p.get("group_id")
            })
    
    return BatchSummaryResponse(
        total_expected=total_expected,
        total_scanned=len(request.scanned_pilgrim_ids),
        missing_count=len(missing_pilgrims),
        missing_pilgrims=missing_pilgrims
    )

class MarkNotPresentRequest(BaseModel):
    checkpoint_id: str
    pilgrim_ids: List[str]
    batch_label: Optional[str] = None

@api_router.post("/batch/mark-not-present", response_model=dict)
async def mark_pilgrims_not_present(
    request: MarkNotPresentRequest,
    current_user: UserInDB = Depends(get_current_user)
):
    """Mark multiple pilgrims as not present at a checkpoint"""
    marked_count = 0
    
    for pilgrim_id in request.pilgrim_ids:
        # Verify pilgrim exists
        pilgrim = await db.pilgrims.find_one({"id": pilgrim_id})
        if not pilgrim:
            continue
        
        scan = ScanEvent(
            pilgrim_id=pilgrim_id,
            checkpoint_id=request.checkpoint_id,
            scanned_by_user_id=current_user.id,
            status="exception",
            exception_type="not_present",
            batch_label=request.batch_label,
            timestamp=datetime.utcnow()
        )
        await db.scan_events.insert_one(scan.dict())
        marked_count += 1
    
    return {"marked": marked_count, "total": len(request.pilgrim_ids)}

@api_router.get("/batch/group-pilgrims/{group_id}")
async def get_group_pilgrims_for_batch(
    group_id: str,
    current_user: UserInDB = Depends(get_current_user)
):
    """Get pilgrims for a specific group - optimized for batch scanning"""
    pilgrims = await db.pilgrims.find({"group_id": group_id}).to_list(1000)
    return {
        "pilgrims": [{
            "id": p["id"],
            "full_name": p["full_name"],
            "qr_code_value": p["qr_code_value"],
        } for p in pilgrims],
        "total": len(pilgrims)
    }

# ==================== SEED DATA ROUTE (DEV ONLY) ====================

@api_router.post("/seed")
async def seed_demo_data():
    """Seed database with demo data"""
    
    # Clear existing data
    await db.users.delete_many({})
    await db.groups.delete_many({})
    await db.checkpoints.delete_many({})
    await db.pilgrims.delete_many({})
    await db.scan_events.delete_many({})
    
    # Create admin user
    admin = UserInDB(
        id=str(uuid.uuid4()),
        email="admin@pilgrim.com",
        name="Admin User",
        role="admin",
        password_hash=get_password_hash("admin123")
    )
    await db.users.insert_one(admin.dict())
    
    # Create scanner user
    scanner = UserInDB(
        id=str(uuid.uuid4()),
        email="scanner@pilgrim.com",
        name="Scanner User",
        role="scanner",
        password_hash=get_password_hash("scanner123")
    )
    await db.users.insert_one(scanner.dict())
    
    # Create groups
    group_a = Group(id=str(uuid.uuid4()), name="Group A", expected_count=15)
    group_b = Group(id=str(uuid.uuid4()), name="Group B", expected_count=15)
    await db.groups.insert_many([group_a.dict(), group_b.dict()])
    
    # Create checkpoints
    checkpoint_names = [
        ("Departure Airport", "departure"),
        ("Jeddah Arrival", "arrival"),
        ("Hotel", "accommodation"),
        ("Haram", "religious"),
        ("Mina", "religious"),
        ("Departure Jeddah", "departure")
    ]
    checkpoints = []
    for name, cp_type in checkpoint_names:
        cp = Checkpoint(id=str(uuid.uuid4()), name=name, type=cp_type)
        checkpoints.append(cp)
        await db.checkpoints.insert_one(cp.dict())
    
    # Create 30 pilgrims
    nationalities = ["Saudi Arabia", "Egypt", "Pakistan", "Indonesia", "Malaysia", "Turkey", "Bangladesh", "India", "Nigeria", "Morocco"]
    first_names = ["Ahmad", "Mohammed", "Ali", "Hassan", "Omar", "Yusuf", "Ibrahim", "Fatima", "Aisha", "Khadija", "Maryam", "Zahra", "Salman", "Bilal", "Hamza"]
    last_names = ["Khan", "Ahmed", "Hassan", "Ali", "Rahman", "Shah", "Malik", "Qureshi", "Syed", "Begum"]
    
    pilgrims = []
    for i in range(30):
        group_id = group_a.id if i < 15 else group_b.id
        gender = "female" if i % 4 == 0 else "male"
        pilgrim = Pilgrim(
            id=str(uuid.uuid4()),
            full_name=f"{first_names[i % len(first_names)]} {last_names[i % len(last_names)]}",
            passport_number=f"P{str(i+1).zfill(7)}",
            nationality=nationalities[i % len(nationalities)],
            date_of_birth=f"{1960 + (i % 40)}-{str((i % 12) + 1).zfill(2)}-{str((i % 28) + 1).zfill(2)}",
            gender=gender,
            health_notes="Diabetes" if i % 10 == 0 else "",
            assistance_needed=i % 8 == 0,
            group_id=group_id,
            qr_code_value=str(uuid.uuid4())
        )
        pilgrims.append(pilgrim)
        await db.pilgrims.insert_one(pilgrim.dict())
    
    return {
        "message": "Demo data seeded successfully",
        "users": {
            "admin": {"email": "admin@pilgrim.com", "password": "admin123"},
            "scanner": {"email": "scanner@pilgrim.com", "password": "scanner123"}
        },
        "groups": 2,
        "checkpoints": 6,
        "pilgrims": 30
    }

# ==================== ROOT ROUTE ====================

@api_router.get("/")
async def root():
    return {"message": "Pilgrim Tracker API", "version": "1.0.0"}

# Include router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

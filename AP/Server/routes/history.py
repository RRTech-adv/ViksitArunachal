from fastapi import APIRouter, HTTPException

from services.db_service import DatabaseService
from models.schemas import HistoryEntry

router = APIRouter(prefix="/history", tags=["history"])

@router.get("/{district_name}", response_model=list[HistoryEntry])
async def get_district_history(district_name: str):
    """
    Retrieve version history for a specific district
    
    Returns all document uploads and extractions for the district,
    including both latest and historical versions.
    """
    db_service = DatabaseService()
    history = db_service.get_district_history(district_name)
    
    if not history:
        raise HTTPException(
            status_code=404,
            detail=f"No history found for district: {district_name}"
        )
    
    return [
        HistoryEntry(
            document_id=entry["document_id"],
            file_name=entry["file_name"],
            upload_date=entry["upload_date"],
            uploaded_by=entry["uploaded_by"],
            sector_name=entry["sector_name"],
            sub_category=entry["sub_category"],
            version_date=entry["version_date"],
            is_latest=entry["is_latest"]
        )
        for entry in history
    ]

@router.get("/document/{document_id}")
async def get_document_content(document_id: int):
    """Return raw document content and metadata by document id."""
    db_service = DatabaseService()
    doc = db_service.get_document_by_id(document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return {
        "document_id": doc["id"],
        "file_name": doc["file_name"],
        "upload_date": doc["upload_date"],
        "uploaded_by": doc["uploaded_by"],
        "raw_text": doc.get("raw_text") or ""
    }


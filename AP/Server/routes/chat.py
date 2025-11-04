from fastapi import APIRouter, HTTPException
from typing import Optional, List, Dict
import re

from services.extraction_service import ExtractionService
from services.gemini_client import GeminiClient
from services.db_service import DatabaseService
from models.schemas import ChatRequest, ChatResponseModel

router = APIRouter(prefix="/chat", tags=["chat"])

def _wants_chart(query: str) -> bool:
    return bool(re.search(r"\b(chart|graph|plot|visuali[sz]e|bar\s*chart|line\s*chart|pie\s*chart|scatter)\b", query, flags=re.IGNORECASE))

def _wants_table(query: str) -> bool:
    return bool(re.search(r"\b(table|tabular|columns|rows)\b", query, flags=re.IGNORECASE))

def _wants_compare(query: str) -> bool:
    # Detect explicit comparison phrasing
    return bool(re.search(r"\b(compare|comparison|vs\.?|versus|compare\s+(with|to)|compared\s+(with|to))\b", query, flags=re.IGNORECASE))

def _extract_as_of_date(query: str) -> Optional[str]:
    # Look for phrases like "as of 2024-09-30" or any ISO date in query
    iso = re.search(r"(\b20\d{2}-\d{2}-\d{2}\b)", query)
    if iso:
        return iso.group(1)
    return None

@router.post("/", response_model=ChatResponseModel)
async def chat(request: ChatRequest):
    """
    Chat endpoint integrating Gemini to query data contextually
    """
    extraction_service = ExtractionService()
    gemini_client = GeminiClient()
    db = DatabaseService()

    want_chart = _wants_chart(request.query)
    want_table = _wants_table(request.query)
    want_compare = _wants_compare(request.query)
    as_of_date = _extract_as_of_date(request.query)
    
    # Attempt to detect one or more district names from the query if not provided
    query_lower = request.query.lower()
    district_names_list = db.get_district_names_list()

    provided_district = request.district_name
    detected: List[str] = []

    # Always include provided district if present
    if provided_district:
        detected = [provided_district]

    # Also scan the query for any other district mentions
    for dn in district_names_list:
        if dn.lower() in query_lower and dn not in detected:
            detected.append(dn)

    # If still none detected, ask user to specify
    if not detected:
        return {
            "query": request.query,
            "response": "Please specify a district name in your query or provide it in the request."
        }

    # Only run comparison when the user explicitly asks to compare and 2+ districts are present
    if want_compare and len(detected) >= 2:
        contexts_by_district: Dict[str, str] = {}
        for dn in detected[:5]:  # limit to first 5 to keep context manageable
            context = extraction_service.get_context_for_chat(
                district_name=dn,
                sector_name=request.sector_name,
                sub_category=request.sub_category,
                as_of_date=as_of_date
            )
            contexts_by_district[dn] = context
        
        response_text = gemini_client.generate_comparison_chat_response(
            question=request.query,
            contexts_by_district=contexts_by_district,
            want_chart=want_chart,
            want_table=want_table,
        )
        
        if not response_text:
            raise HTTPException(
                status_code=500,
                detail="Failed to generate chat response"
            )
        
        return {
            "query": request.query,
            "response": response_text
        }

    # Single district flow (default)
    # Choose primary: prefer provided district; otherwise first detected mention
    district_name = provided_district or detected[0]

    # Get context data from database
    context_data = extraction_service.get_context_for_chat(
        district_name=district_name,
        sector_name=request.sector_name,
        sub_category=request.sub_category,
        as_of_date=as_of_date
    )
    
    if "No data found" in context_data:
        return {
            "query": request.query,
            "response": f"Sorry, I couldn't find any data for the district '{district_name}'. Please upload documents for this district first."
        }
    
    # Use the query directly
    question = request.query
    
    # Generate chat response using Gemini
    response_text = gemini_client.generate_chat_response(
        question=question,
        context_data=context_data,
        district_name=district_name,
        want_chart=want_chart,
        want_table=want_table,
    )
    
    if not response_text:
        raise HTTPException(
            status_code=500,
            detail="Failed to generate chat response"
        )
    
    return {
        "query": request.query,
        "response": response_text
    }


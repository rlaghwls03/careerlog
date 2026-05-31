from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .rag import answer_question, delete_document, get_document_status, ingest_pdf, ingest_pdfs
from .schemas import (
    ChatRequest,
    ChatResponse,
    DeleteDocumentResponse,
    DocumentStatusResponse,
    MultiUploadResponse,
    UploadResponse,
)


settings = get_settings()

app = FastAPI(title="CareerLog API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "message": "CareerLog backend is running",
    }


@app.post("/api/documents/upload", response_model=UploadResponse)
async def upload_document(file: UploadFile = File(...)) -> UploadResponse:
    try:
        return await ingest_pdf(file)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    finally:
        await file.close()


@app.post("/api/documents/upload-many", response_model=MultiUploadResponse)
async def upload_documents(files: list[UploadFile] = File(...)) -> MultiUploadResponse:
    try:
        return await ingest_pdfs(files)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    finally:
        for file in files:
            await file.close()


@app.get("/api/documents/status", response_model=DocumentStatusResponse)
def document_status() -> DocumentStatusResponse:
    try:
        return get_document_status()
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.delete("/api/documents/{filename}", response_model=DeleteDocumentResponse)
def remove_document(filename: str) -> DeleteDocumentResponse:
    try:
        return delete_document(filename)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/chat", response_model=ChatResponse)
def chat(request: ChatRequest) -> ChatResponse:
    try:
        return answer_question(request.question)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

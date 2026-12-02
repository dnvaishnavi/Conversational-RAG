import uuid
from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from db import init_db
import crud as func
from rag import (
    ingest,
    rewrite_question,
    retrieve_chunks,
    generate_answer,
)
from config import embeddings, llm


# Initialize SQLite when the FastAPI application starts.
@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    print("Database initialized successfully!")
    yield


app = FastAPI(
    title="Conversational RAG API",
    description="Multi-document conversational RAG application",
    version="1.0.0",
    lifespan=lifespan,
)


# Allow the React development server to call this API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class MessageRequest(BaseModel):
    role: str
    content: str


class AskRequest(BaseModel):
    question: str


BASE_DIR = Path(__file__).resolve().parent

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@app.get("/")
def root():
    return {"message": "Conversational RAG API is running"}


@app.post("/chats")
def create_chat():
    session_id = func.create_chat()
    return {
        "session_id": session_id,
        "message": "Chat created successfully",
    }


@app.get("/chats")
def get_chats():
    return func.get_all_chats()


@app.get("/chats/{session_id}")
def get_chat(session_id: str):
    chat = func.get_chat(session_id)

    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    return chat


@app.delete("/chats/{session_id}")
def delete_chat(session_id: str):
    deleted = func.delete_chat(session_id)

    if not deleted:
        raise HTTPException(status_code=404, detail="Chat not found")

    # Note: SQLite chat deletion does not automatically delete the
    # corresponding ChromaDB collection or files from the uploads folder.
    return {"message": "Chat deleted successfully"}


@app.post("/chats/{session_id}/messages")
def save_message(session_id: str, request: MessageRequest):
    if not func.get_chat(session_id):
        raise HTTPException(status_code=404, detail="Chat not found")

    if request.role not in ["user", "assistant"]:
        raise HTTPException(status_code=400, detail="Invalid message role")

    content = request.content.strip()
    if not content:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    message_id = func.save_message(session_id, request.role, content)

    return {
        "message_id": message_id,
        "message": "Message saved successfully",
    }


@app.get("/chats/{session_id}/messages")
def get_messages(session_id: str):
    if not func.get_chat(session_id):
        raise HTTPException(status_code=404, detail="Chat not found")

    return func.get_chat_history(session_id)


@app.post("/chats/{session_id}/documents")
async def upload_document(
    session_id: str,
    file: UploadFile = File(...),
):
    if not func.get_chat(session_id):
        raise HTTPException(status_code=404, detail="Chat not found")

    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is missing")

    # Only PDF and TXT are currently supported by rag.py's ingest_file().
    original_filename = Path(file.filename).name
    file_ext = Path(original_filename).suffix.lower()

    if file_ext not in [".pdf", ".txt"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid file type. Only PDF and TXT files are allowed.",
        )

    document_id = str(uuid.uuid4())
    stored_filename = f"{document_id}_{original_filename}"
    file_path = UPLOAD_DIR / stored_filename

    try:
        contents = await file.read()

        if not contents:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")

        file_path.write_bytes(contents)

        # Ingest only this uploaded file into this chat's ChromaDB collection.
        ingestion_result = ingest(
            file_path=str(file_path),
            session_id=session_id,
            filename=original_filename,
        )

        # Save document metadata after successful ingestion.
        func.add_document(
            document_id=document_id,
            session_id=session_id,
            filename=original_filename,
            file_path=str(file_path),
            file_type=file_ext,
        )

        return {
            "document_id": document_id,
            "filename": original_filename,
            "message": "Document uploaded and ingested successfully",
            "chunks": ingestion_result["chunks"],
        }

    except HTTPException:
        if file_path.exists():
            file_path.unlink()
        raise

    except Exception as e:
        if file_path.exists():
            file_path.unlink()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to upload and ingest document: {str(e)}",
        )

    finally:
        await file.close()


@app.get("/chats/{session_id}/documents")
def list_documents(session_id: str):
    if not func.get_chat(session_id):
        raise HTTPException(status_code=404, detail="Chat not found")

    return func.get_documents(session_id)




@app.post("/chats/{session_id}/ask")
def ask_question(session_id: str, request: AskRequest):
    if not func.get_chat(session_id):
        raise HTTPException(status_code=404, detail="Chat not found")

    question = request.question.strip()

    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    documents = func.get_documents(session_id)

    if not documents:
        raise HTTPException(
            status_code=400,
            detail="Upload a document before asking a question.",
        )
    chat=func.get_chat(session_id)
    title = chat["title"]

    if title == "New Chat":
        try:
            generated_title = func.generate_chat_title(question)

            if generated_title:
                func.update_chat_title(session_id, generated_title)
                title = generated_title

        except Exception as e:
            print(f"Title generation failed: {e}")

    # Fetch previous messages before saving the current question.
    chat_history = func.get_chat_history(session_id, limit=6)

    # Save the user's original question.
    func.save_message(session_id, "user", question)

    try:
        standalone_question = rewrite_question(question, chat_history)

        retrieved_chunks = retrieve_chunks(
            standalone_question,
            session_id,
        )

        answer = generate_answer(
            question,
            retrieved_chunks,
            chat_history,
        )

        func.save_message(session_id, "assistant", answer)

        sources = sorted({
            chunk["source"]
            for chunk in retrieved_chunks
        })

        return {
            "session_id": session_id,
            "question": question,
            "standalone_question": standalone_question,
            "answer": answer,
            "sources": sources,
            "title": title if chat["title"] == "New Chat" else chat["title"],
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate answer: {str(e)}",
        )

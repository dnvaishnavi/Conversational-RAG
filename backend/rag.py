from pathlib import Path
import uuid
import os 
import numpy as np
from config import embeddings, llm,chroma_client, CHUNK_SIZE, CHUNK_OVERLAP, TOP_K
from sklearn.metrics.pairwise import cosine_similarity
from langchain_text_splitters import RecursiveCharacterTextSplitter
import pymupdf
from docx import Document


def load_documents(folder):
    documents = []

    for f in os.listdir(folder):
        file_path = os.path.join(folder, f)
        extension = os.path.splitext(f)[1].lower()

        if extension == ".txt":
            with open(file_path, "r", encoding="utf-8") as file:
                text = file.read()

        elif extension == ".pdf":
            pdf = pymupdf.open(file_path)

            text = "\n".join(
                page.get_text()
                for page in pdf
            )

            pdf.close()

        elif extension == ".docx":
            doc = Document(file_path)

            text = "\n".join(
                paragraph.text
                for paragraph in doc.paragraphs
            )

        else:
            continue

        documents.append({
            "name": f,
            "text": text
        })

    return documents


def ingest(file_path: str, session_id: str, filename: str):

    file_path = Path(file_path)

    if not file_path.is_file():
        raise FileNotFoundError(
            f"Uploaded file not found: {file_path}"
        )

    extension = file_path.suffix.lower()

    if extension == ".txt":
        with open(file_path, "r", encoding="utf-8") as file:
            text = file.read()

    elif extension == ".pdf":
        pdf = pymupdf.open(str(file_path))
        text = "\n".join(page.get_text() for page in pdf)
        pdf.close()

    else:
        raise ValueError("Unsupported file type")

    if not text.strip():
        raise ValueError("No readable text found")

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP
    )

    chunks = splitter.split_text(text)

    collection = chroma_client.get_or_create_collection(
        name=f"chat_{session_id}",
        metadata={"hnsw:space": "cosine"}
    )

    chunk_embeddings = embeddings.embed_documents(chunks)

    collection.add(
        ids=[str(uuid.uuid4()) for _ in chunks],
        documents=chunks,
        embeddings=chunk_embeddings,
        metadatas=[{"source": filename} for _ in chunks]
    )

    return {
        "message": "Document ingested successfully",
        "chunks": len(chunks)
    }

def retrieve_chunks(query: str, session_id: str):

    # Get the collection belonging to this chat
    collection = chroma_client.get_collection(
        name=f"chat_{session_id}"
    )

    # Generate embedding for the question
    

    query_embedding =  embeddings.embed_query(query)

    # Retrieve relevant chunks
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(TOP_K, collection.count()),
        include=["documents", "metadatas", "distances"]
    )

    retrieved_chunks = []

    for i in range(len(results["documents"][0])):
        retrieved_chunks.append({
            "text": results["documents"][0][i],
            "source": results["metadatas"][0][i]["source"],
            "distance": results["distances"][0][i]
        })

    return retrieved_chunks


def rewrite_question(question: str, chat_history: list):
    history = ""

    for message in chat_history:
        history += f"{message['role']}: {message['content']}\n"

    prompt = f"""
    You are a question rewriting assistant.

    Given the conversation history and the latest user question,
    rewrite the latest question as a standalone question.
    Rules:
    - Resolve references such as it, they, this, that, and those.
    - Use relevant context from the conversation.
    - Preserve the original meaning.
    Conversation history:
    {history}

    Latest user question:
    {question}
    """
    response = llm.invoke(prompt)

    return response.text.strip()

def generate_answer(
    question: str,
    retrieved_chunks: list,
    chat_history: list
):
    # Prepare conversation history
    history = ""

    for message in chat_history:
        history += f"{message['role']}: {message['content']}\n"

    # Prepare document context
    context = ""

    for i, chunk in enumerate(retrieved_chunks, start=1):
        context += f"""
        Source: {chunk['source']}
        Content: {chunk['text']}
        """

    prompt = f"""
    You are a helpful document-based assistant.

    Answer the user's question using the provided document context.
    - Use the retrieved documents as the primary source.
    - Do not invent facts or information.
    - If the answer is not available in the documents,
      clearly say that the uploaded documents do not contain enough information.

    Conversation history:
    {history}

    Retrieved document context:
    {context}

    User question:
    {question}

    Answer:
    """

    response = llm.invoke(prompt)

    return response.text.strip()
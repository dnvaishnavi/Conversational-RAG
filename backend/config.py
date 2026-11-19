import os
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI,GoogleGenerativeAIEmbeddings
import chromadb
from pathlib import Path
BASE_DIR = Path(__file__).resolve().parent
chroma_client = chromadb.PersistentClient(
    path="./chroma_db"
)

load_dotenv()
google_api_key = os.getenv("GOOGLE_API_KEY")
if not google_api_key:
    raise ValueError("GOOGLE_API_KEY is not set in the environment variables.")


embeddings = GoogleGenerativeAIEmbeddings(
    model="models/gemini-embedding-001",
    google_api_key=google_api_key
)    
llm = ChatGoogleGenerativeAI(
    model="gemini-3.1-flash-lite",
    google_api_key=google_api_key
)

CHUNK_SIZE, CHUNK_OVERLAP, TOP_K = 500, 50, 3
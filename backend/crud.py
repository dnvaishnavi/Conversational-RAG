import uuid
from db import get_connection
from config import llm
def create_chat(title="New Chat"):
    session_id = str(uuid.uuid4())
    conn = get_connection()
    cursor=conn.cursor()

    cursor.execute(""" INSERT INTO chat_sessions (session_id, title)
        VALUES (?, ?)""", (session_id, title))
    conn.commit()
    conn.close()

    return session_id
def get_all_chats():
    conn = get_connection()

    chats = conn.execute("""
        SELECT * FROM chat_sessions
        ORDER BY updated_at DESC
    """).fetchall()
    conn.close()

    return [dict(chat) for chat in chats]

def get_chat(session_id):
    conn = get_connection()

    chat = conn.execute("""
        SELECT * FROM chat_sessions
        WHERE session_id = ?
    """, (session_id,)).fetchone()

    conn.close()

    return dict(chat) if chat else None
def generate_chat_title(question: str):
    prompt = f"""
    Generate a concise title for a conversation based on the user's question.

    Rules:
    - Use 2 to 5 words.
    - Capture the main topic.
    User question: {question}
    """

    response = llm.invoke(prompt)
    content = response.content

    if isinstance(content, list):
        title = " ".join(
            block["text"]
            for block in content
            if isinstance(block, dict) and block.get("type") == "text"
        )
    else:
        title = content

    return title.strip().strip('"').strip("'")
def update_chat_title(session_id,title):
    conn = get_connection()
    cursor = conn.cursor()
    updated_title = cursor.execute("""
            Update chat_sessions 
            SET title=?,updated_at = CURRENT_TIMESTAMP
            WHERE session_id = ?
        """, (title,session_id,))
    updated= cursor.rowcount>0
    conn.commit()
    conn.close()
    return updated              
    
def delete_chat(session_id):
    conn = get_connection()

    cursor = conn.cursor()
    cursor.execute("""
        DELETE FROM chat_sessions
        WHERE session_id = ?
    """, (session_id,))

    deleted = cursor.rowcount > 0

    conn.commit()
    conn.close()

    return deleted

# MESSAGE OPERATIONS
# -------------------------------

def save_message(session_id, role, content):
    conn = get_connection()

    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO messages (session_id, role, content)
        VALUES (?, ?, ?)
    """, (session_id, role, content))

    message_id = cursor.lastrowid

    cursor.execute("""
        UPDATE chat_sessions
        SET updated_at = CURRENT_TIMESTAMP
        WHERE session_id = ?
    """, (session_id,))

    conn.commit()
    conn.close()

    return message_id


def get_chat_history(session_id, limit=None):
    conn = get_connection()

    query = """
        SELECT message_id, session_id, role, content, created_at
        FROM messages
        WHERE session_id = ?
        ORDER BY message_id ASC
    """

    if limit is not None:
        query = """
            SELECT * FROM (
                SELECT message_id, session_id, role, content, created_at
                FROM messages
                WHERE session_id = ?
                ORDER BY message_id DESC
                LIMIT ?
            )
            ORDER BY message_id ASC
        """
        messages = conn.execute(
            query, (session_id, limit)
        ).fetchall()
    else:
        messages = conn.execute(
            query, (session_id,)
        ).fetchall()

    conn.close()

    return [dict(message) for message in messages]


# -------------------------------
# DOCUMENT OPERATIONS
# -------------------------------

def add_document(
    document_id,
    session_id,
    filename,
    file_path,
    file_type
):
    conn = get_connection()

    conn.execute("""
        INSERT INTO documents (
            document_id,
            session_id,
            filename,
            file_path,
            file_type
        )
        VALUES (?, ?, ?, ?, ?)
    """, (
        document_id,
        session_id,
        filename,
        file_path,
        file_type
    ))

    conn.commit()
    conn.close()


def get_documents(session_id):
    conn = get_connection()

    documents = conn.execute("""
        SELECT * FROM documents
        WHERE session_id = ?
        ORDER BY uploaded_at DESC
    """, (session_id,)).fetchall()

    conn.close()

    return [dict(document) for document in documents]


def delete_document(document_id, session_id):
    conn = get_connection()

    cursor = conn.cursor()

    cursor.execute("""
        DELETE FROM documents
        WHERE document_id = ? AND session_id = ?
    """, (document_id, session_id))

    deleted = cursor.rowcount > 0

    conn.commit()
    conn.close()

    return deleted

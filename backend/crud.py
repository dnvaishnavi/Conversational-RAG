import uuid
from db import get_connection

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

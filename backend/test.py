
from db import init_db
from crud import (
    create_chat,
    get_all_chats,
    save_message,
    get_chat_history,
    delete_chat
)

init_db()

# Create chat
session_id = create_chat("Test Conversation")
print("Created:", session_id)

# Save messages
save_message(session_id, "user", "What is RAG?")
save_message(
    session_id,
    "assistant",
    "RAG stands for Retrieval-Augmented Generation."
)

# Retrieve history
history = get_chat_history(session_id)

for message in history:
    print(message["role"], ":", message["content"])

# Retrieve chats
print(get_all_chats())

# Delete chat
print("Deleted:", delete_chat(session_id))

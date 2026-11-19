
import { MessageSquare, Plus, Trash2, PanelLeftClose } from "lucide-react";

function Sidebar({
  chats = [],
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
}) {
  return (
    <aside className="sidebar">

      {/* Application Header */}
      <div className="sidebar-header">
        <h2>ContextChat</h2>
        <PanelLeftClose size={20} />
      </div>

      {/* New Chat Button */}
      <button
        className="new-chat-btn"
        onClick={onNewChat}
      >
        <Plus size={18} />
        <span>New Chat</span>
      </button>

      {/* Chat History */}
      <div className="chat-history">
        <h4>Recent Conversations</h4>

        {chats.length === 0 ? (
          <p className="empty-chats">
            No conversations yet.
          </p>
        ) : (
          chats.map((chat) => {
            const chatId = chat.session_id ?? chat.id;

            return (
              <div
                key={chatId}
                className={`chat-item ${
                  activeChatId === chatId ? "active" : ""
                }`}
              >
                <button
                  className="chat-select-btn"
                  onClick={() => onSelectChat(chatId)}
                >
                  <MessageSquare size={16} />

                  <span>
                    {chat.title || "New Conversation"}
                  </span>
                </button>

                <button
                  className="delete-chat-btn"
                  onClick={() => onDeleteChat(chatId)}
                  title="Delete chat"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Sidebar Footer */}
      <div className="sidebar-footer">
        <p>Conversational RAG Assistant</p>
      </div>

    </aside>
  );
}

export default Sidebar;

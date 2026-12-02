
import { useEffect, useRef } from "react";
import { Bot, User, FileText } from "lucide-react";

function ChatWindow({ messages = [], loading = false }) {
  const bottomRef = useRef(null);

  // Scroll to the latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  return (
    <div className="chat-window">

      {messages.length === 0 && (
        <div className="welcome-message">
          <Bot size={40} />
          <h2>Welcome to ContextChat</h2>
          <p>
            Upload your documents and ask questions
            to get contextual answers.
          </p>
        </div>
      )}

      {messages.map((message, index) => {
        const isUser = message.role === "user";

        return (
          <div
            key={message.id ?? index}
            className={`message-row ${
              isUser ? "user-row" : "assistant-row"
            }`}
          >
            <div className="message-avatar">
              {isUser ? (
                <User size={18} />
              ) : (
                <Bot size={18} />
              )}
            </div>

            <div className="message-content">
              <span className="message-role">
                {isUser ? "You" : "Assistant"}
              </span>

              <div className="message-text">
                {message.content ?? message.message}
              </div>

              {/* Source documents */}
              {!isUser &&
                message.sources?.length > 0 && (
                  <div className="message-sources">
                    <p>Sources</p>

                    {message.sources.map((source, i) => (
                      <div key={i} className="source-item">
                        <FileText size={14} />
                        <span>
                          {typeof source === "string"
                            ? source
                            : source.source || source.filename || "Document"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
            </div>
          </div>
        );
      })}

      {/* Loading indicator */}
      {loading && (
        <div className="loading-message">
          <Bot size={18} />
          <span>Thinking...</span>
        </div>
      )}

      <div ref={bottomRef} />

    </div>
  );
}




export default ChatWindow;

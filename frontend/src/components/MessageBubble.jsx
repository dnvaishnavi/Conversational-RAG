import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot, User, FileText } from "lucide-react";

function MessageBubble({ message }) {
  const isUser = message.role === "user";

  const content = message.content ?? message.message ?? "";

  return (
    <div
      className={`message-row ${
        isUser ? "user-row" : "assistant-row"
      }`}
    >
      {/* Avatar */}
      <div className="message-avatar">
        {isUser ? (
          <User size={18} />
        ) : (
          <Bot size={18} />
        )}
      </div>

      {/* Message Content */}
      <div className="message-content">
        <span className="message-role">
          {isUser ? "You" : "Assistant"}
        </span>

                <div className="message-text">
          {isUser ? (content) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {content}
            </ReactMarkdown>
          )}
        </div>

        {/* Source Documents */}
        {!isUser && message.sources?.length > 0 && (
          <div className="message-sources">
            <p>Sources</p>

            {message.sources.map((source, index) => (
              <div key={index} className="source-item">
                <FileText size={14} />

                <span>
                  {typeof source === "string"
                    ? source
                    : source.source ||
                      source.filename ||
                      "Document"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default MessageBubble;

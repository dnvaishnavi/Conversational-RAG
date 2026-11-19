
import { useRef, useState } from "react";
import { Send, Paperclip, LoaderCircle } from "lucide-react";

function ChatInput({
  onSendMessage,
  onUploadDocument,
  loading = false,
  uploading = false,
}) {
  const [question, setQuestion] = useState("");
  const fileInputRef = useRef(null);

  // Send question
  const handleSubmit = (e) => {
    e.preventDefault();

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || loading) return;

    onSendMessage(trimmedQuestion);
    setQuestion("");
  };

  // Select document
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "application/pdf",
      "text/plain",
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("Only PDF and TXT files are supported.");
      e.target.value = "";
      return;
    }

    onUploadDocument(file);
    e.target.value = "";
  };

  return (
    <div className="chat-input-container">

      <form onSubmit={handleSubmit} className="chat-input-form">

        {/* Upload Document */}
        <button
          type="button"
          className="upload-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          title="Upload document"
        >
          {uploading ? (
            <LoaderCircle size={20} className="spin" />
          ) : (
            <Paperclip size={20} />
          )}
        </button>

        <input
          type="file"
          ref={fileInputRef}
          accept=".pdf,.txt"
          onChange={handleFileChange}
          hidden
        />

        {/* Question Input */}
        <input
          type="text"
          className="question-input"
          placeholder="Ask something about your documents..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={loading}
        />

        {/* Send Button */}
        <button
          type="submit"
          className="send-btn"
          disabled={!question.trim() || loading}
          title="Send message"
        >
          {loading ? (
            <LoaderCircle size={20} className="spin" />
          ) : (
            <Send size={20} />
          )}
        </button>

      </form>

      <p className="input-hint">
        Upload PDF or TXT files. Answers are generated from your documents.
      </p>

    </div>
  );
}

export default ChatInput;

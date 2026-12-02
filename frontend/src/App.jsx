
import { useState, useEffect, useCallback } from "react";

import {
  PanelLeftOpen,
  PanelRightOpen,
} from "lucide-react";

import Sidebar from "./components/sidebar";
import ChatWindow from "./components/ChatWindow";
import ChatInput from "./components/ChatInput";
import DocumentPanel from "./components/DocumentPanel";

import {
  createChat,
  getChats,
  getMessages,
  getDocuments,
  uploadDocument,
  askQuestion,
  deleteChat,
} from "./services/api";

import "./App.css";

const extractList = (data, key) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return [];
};

const getSessionId = (chat) =>
  chat?.session_id ?? chat?.id ?? null;

function App() {
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [documents, setDocuments] = useState([]);

  const [showSidebar, setShowSidebar] = useState(true);
  const [showDocuments, setShowDocuments] = useState(true);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // 1. Load chats

  const loadChats = useCallback(async () => {
    try {
      const response = await getChats();
      const chatList = extractList(response.data, "chats");
      setChats(chatList);
      return chatList;
    } catch (err) {
      console.error("Error loading chats:", err);
      setError("Unable to load chat history.");
      return [];
    }
  }, []);

  useEffect(() => {
    loadChats();
  }, [loadChats]);

  // 2. Load messages and documents

  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      setDocuments([]);
      return;
    }

    let cancelled = false;

    const loadChatData = async () => {
      try {
        setError("");

        const [messageResponse, documentResponse] =
          await Promise.all([
            getMessages(activeChatId),
            getDocuments(activeChatId),
          ]);

        if (cancelled) return;

        setMessages(
          extractList(messageResponse.data, "messages")
        );

        setDocuments(
          extractList(documentResponse.data, "documents")
        );
      } catch (err) {
        if (cancelled) return;

        console.error("Error loading chat data:", err);
        setError("Unable to load this conversation.");
      }
    };

    loadChatData();

    return () => {
      cancelled = true;
    };
  }, [activeChatId]);

  // 3. Create chat

  const handleNewChat = async () => {
    try {
      setError("");

      const response = await createChat();
      const newChat = response.data;
      const newSessionId = getSessionId(newChat);

      if (!newSessionId) {
        throw new Error("Session ID missing from response.");
      }

      setChats((previousChats) => [
        newChat,
        ...previousChats.filter(
          (chat) => getSessionId(chat) !== newSessionId
        ),
      ]);

      setActiveChatId(newSessionId);
    } catch (err) {
      console.error("Error creating chat:", err);
      setError("Unable to create a new chat.");
    }
  };

  // 4. Select chat

  const handleSelectChat = (sessionId) => {
    setActiveChatId(sessionId);
    setError("");
  };

  // 5. Delete chat

  const handleDeleteChat = async (sessionId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {
      await deleteChat(sessionId);

      const updatedChats = chats.filter(
        (chat) => getSessionId(chat) !== sessionId
      );

      setChats(updatedChats);

      if (activeChatId === sessionId) {
        setActiveChatId(null);
        setMessages([]);
        setDocuments([]);
      }
    } catch (err) {
      console.error("Error deleting chat:", err);
      setError("Unable to delete this conversation.");
    }
  };

  // 6. Send question

  const handleSendMessage = async (question) => {
    if (!activeChatId || loading) return;

    const currentSessionId = activeChatId;

    setError("");

    const userMessage = {
      id: Date.now(),
      role: "user",
      content: question,
    };

    setMessages((previousMessages) => [
      ...previousMessages,
      userMessage,
    ]);

    setLoading(true);

    try {
      const response = await askQuestion(
        currentSessionId,
        question
      );

      const data = response.data;

      const assistantMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content:
          data.answer ?? data.response ?? data.content ?? "",
        sources: data.sources ?? [],
      };

      if (currentSessionId === activeChatId) {
        setMessages((previousMessages) => [
          ...previousMessages,
          assistantMessage,
        ]);
      }
    } catch (err) {
      console.error("Error sending question:", err);

      if (currentSessionId === activeChatId) {
        setError("Unable to generate an answer. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // 7. Upload document

  const handleUploadDocument = async (file) => {
    if (!activeChatId || uploading) return;

    const currentSessionId = activeChatId;

    setError("");
    setUploading(true);

    try {
      await uploadDocument(currentSessionId, file);

      const response = await getDocuments(currentSessionId);

      const documentList = extractList(
        response.data,
        "documents"
      );

      if (currentSessionId === activeChatId) {
        setDocuments(documentList);
      }

      alert("Document uploaded successfully!");
    } catch (err) {
      console.error("Error uploading document:", err);
      setError("Document upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  // 8. Main UI

  return (
    <div className="app-layout">

      {/* LEFT SIDEBAR */}

      {showSidebar && (
        <Sidebar
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={handleSelectChat}
          onNewChat={handleNewChat}
          onDeleteChat={handleDeleteChat}
          onClose={() => setShowSidebar(false)}
        />
      )}

      {/* MAIN CONTENT */}

      <main className="main-content">

        <header className="main-header">
          <div className="header-title">
            <h2>ContextChat Assistant</h2>
            <p>Ask questions about your documents</p>
          </div>
        </header>

        {error && (
          <div className="error-message">
            {error}
            <button onClick={() => setError("")}>
              Dismiss
            </button>
          </div>
        )}

        <div className="workspace">

          {/* REOPEN LEFT SIDEBAR */}

          {!showSidebar && (
            <button
              className="panel-toggle-btn reopen-left"
              onClick={() => setShowSidebar(true)}
              title="Open chat history"
            >
              <PanelLeftOpen size={19} />
            </button>
          )}

          {/* CHAT SECTION */}

          <div className="chat-section">
            <ChatWindow
              messages={messages}
              loading={loading}
            />

            <ChatInput
              onSendMessage={handleSendMessage}
              onUploadDocument={handleUploadDocument}
              loading={loading}
              uploading={uploading}
            />
          </div>

          {/* RIGHT DOCUMENT PANEL */}

          {showDocuments && (
            <aside className="documents-section">
              <DocumentPanel
                documents={documents}
                uploading={uploading}
                onUploadDocument={handleUploadDocument}
                onClose={() => setShowDocuments(false)}
              />
            </aside>
          )}

          {/* REOPEN RIGHT PANEL */}

          {!showDocuments && (
            <button
              className="panel-toggle-btn reopen-right"
              onClick={() => setShowDocuments(true)}
              title="Open documents"
            >
              <PanelRightOpen size={19} />
            </button>
          )}

        </div>
      </main>
    </div>
  );
}

export default App;

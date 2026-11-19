
import { useState, useEffect, useCallback } from "react";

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

// Extract arrays from different possible API response formats
const extractList = (data, key) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return [];
};

// Extract the session ID from a chat object
const getSessionId = (chat) =>
  chat?.session_id ?? chat?.id ?? null;

function App() {
  // Application state
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [documents, setDocuments] = useState([]);

  // Loading states
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Error state
  const [error, setError] = useState("");

  // --------------------------------
  // 1. Load all chats
  // --------------------------------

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

  // Load chats when application starts
  useEffect(() => {
    loadChats();
  }, [loadChats]);

  // --------------------------------
  // 2. Load messages and documents
  //    when a chat is selected
  // --------------------------------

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

        const messageList = extractList(
          messageResponse.data,
          "messages"
        );

        const documentList = extractList(
          documentResponse.data,
          "documents"
        );

        setMessages(messageList);
        setDocuments(documentList);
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

  // --------------------------------
  // 3. Create a new chat
  // --------------------------------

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

  // --------------------------------
  // 4. Select an existing chat
  // --------------------------------

  const handleSelectChat = (sessionId) => {
    setActiveChatId(sessionId);
    setError("");
  };

  // --------------------------------
  // 5. Delete a chat
  // --------------------------------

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

  // --------------------------------
  // 6. Send a question to RAG
  // --------------------------------

  const handleSendMessage = async (question) => {
    if (!activeChatId || loading) return;

    const currentSessionId = activeChatId;

    setError("");

    // Display user's message immediately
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

      // Create assistant message from backend response
      const assistantMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: data.answer ?? data.response ?? data.content ?? "",
        sources: data.sources ?? [],
      };

      // Avoid displaying an answer in a different chat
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

  // --------------------------------
  // 7. Upload a document
  // --------------------------------

  const handleUploadDocument = async (file) => {
    if (!activeChatId || uploading) return;

    const currentSessionId = activeChatId;

    setError("");
    setUploading(true);

    try {
      await uploadDocument(currentSessionId, file);

      // Refresh document list after upload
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

  // --------------------------------
  // 8. Main application UI
  // --------------------------------

  return (
    <div className="app-layout">

      {/* Sidebar */}
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
      />

      {/* Main Content */}
      <main className="main-content">

  <header className="main-header">
    <h2>ContextChat Assistant</h2>
    <p>Ask questions about your documents</p>
  </header>

  {error && (
    <div className="error-message">
      {error}
      <button onClick={() => setError("")}>Dismiss</button>
    </div>
  )}

  <div className="workspace">

    {/* Chat section */}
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

    {/* Right document panel */}
    <aside className="documents-section">
      <DocumentPanel
        documents={documents}
        uploading={uploading}
        onUploadDocument={handleUploadDocument}
      />
    </aside>

  </div>

</main>
    </div>
  );
}

export default App;

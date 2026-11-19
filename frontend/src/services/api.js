import axios from "axios";
const API=axios.create(
    {
  baseURL: "http://127.0.0.1:8000",
}
);

// 1. Create a new chat
export const createChat = () => API.post("/chats");

//2.Fetch all chat sessions
export const getChats = () => API.get("/chats");


// 3. Fetch a particular chat
export const getChat = (sessionId) =>
  API.get(`/chats/${sessionId}`);

// 4. Delete a chat
export const deleteChat = (sessionId) => {
  return API.delete(`/chats/${sessionId}`);
};

// 5. Fetch messages of a chat
export const getMessages = (sessionId) => {
  return API.get(`/chats/${sessionId}/messages`);
};

// 6. Fetch documents uploaded to a chat
export const getDocuments = (sessionId) => {
  return API.get(`/chats/${sessionId}/documents`);
};

export const uploadDocument = (sessionId, file) => {
  const formData = new FormData();
  formData.append("file", file);

  return API.post(
    `/chats/${sessionId}/documents`,
    formData
  );
};

// 8. Ask a question
export const askQuestion = (sessionId, question) => {
  return API.post(`/chats/${sessionId}/ask`,{ question }
  );
};

export default API;
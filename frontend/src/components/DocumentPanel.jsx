
import { useRef } from "react";
import {
  FileText,
  File,
  Trash2,
  UploadCloud,
} from "lucide-react";

function DocumentPanel({
  documents = [],
  onDeleteDocument,
  onUploadDocument,
  uploading = false,
}) {
  const fileInputRef = useRef(null);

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

    onUploadDocument?.(file);
    e.target.value = "";
  };

  return (
    <div className="document-panel">

      <div className="document-panel-header">
        <div>
          <h3>Documents</h3>
          <p>{documents.length} uploaded</p>
        </div>

        <button
          className="document-upload-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <UploadCloud size={17} />
          {uploading ? "Uploading..." : "Upload"}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt"
          onChange={handleFileChange}
          hidden
        />
      </div>

      <div className="document-list">

        {documents.length === 0 ? (
          <div className="empty-documents">
            <FileText size={32} />
            <p>No documents uploaded yet.</p>
            <span>Upload PDF or TXT files to get started.</span>
          </div>
        ) : (
          documents.map((document) => {
            const documentId =
              document.id ?? document.document_id;

            return (
              <div
                className="document-item"
                key={documentId}
              >
                <div className="document-icon">
                  <File size={20} />
                </div>

                <div className="document-info">
                  <p className="document-name">
                    {document.filename ||
                      document.original_filename ||
                      "Untitled document"}
                  </p>

                  <span className="document-status">
                    Uploaded
                  </span>
                </div>

                <button
                  className="delete-document-btn"
                  onClick={() =>
                    onDeleteDocument?.(documentId)
                  }
                  title="Delete document"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })
        )}

      </div>
    </div>
  );
}

export default DocumentPanel;

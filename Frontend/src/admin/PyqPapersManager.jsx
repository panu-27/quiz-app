import React, { useState, useEffect, useRef, useCallback } from "react";
import api from "../api/axios";
import {
  Folder,
  FolderOpen,
  FileText,
  Plus,
  Upload,
  Trash2,
  Pencil,
  Check,
  X,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Loader2,
  Search,
  AlertTriangle,
} from "lucide-react";

const resolveFileUrl = (fileUrl) => {
  if (!fileUrl) return "";
  if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) return fileUrl;
  const base =
    (typeof window !== "undefined" && window.__API_URL__) ||
    api.defaults.baseURL ||
    import.meta.env.VITE_API_BASE_URL ||
    "http://localhost:5000/api";
  const cleanBase = base.replace(/\/api\/?$/, "").replace(/\/$/, "");
  const cleanPath = fileUrl.startsWith("/") ? fileUrl : `/${fileUrl}`;
  return `${cleanBase}${cleanPath}`;
};

export default function PyqPapersManager() {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newSectionName, setNewSectionName] = useState("");
  const [creatingSection, setCreatingSection] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSections, setExpandedSections] = useState({});

  // Rename state
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [savingRename, setSavingRename] = useState(false);

  // Upload modal state
  const [uploadTargetSection, setUploadTargetSection] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileTitles, setFileTitles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Feedback banner
  const [feedback, setFeedback] = useState(null);

  const notify = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const fetchSections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/institute/pyq-papers");
      const list = Array.isArray(res.data) ? res.data : [];
      setSections(list);
      if (list.length > 0) {
        setExpandedSections((prev) => {
          if (Object.keys(prev).length > 0) return prev;
          return { [list[0]._id]: true };
        });
      }
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to load HSC PYQ sections");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSections();
  }, [fetchSections]);

  const handleCreateSection = async (e) => {
    e.preventDefault();
    const trimmed = newSectionName.trim();
    if (!trimmed) return;

    setCreatingSection(true);
    try {
      const res = await api.post("/institute/pyq-papers/sections", { name: trimmed });
      setSections((prev) => [res.data, ...prev]);
      setExpandedSections((prev) => ({ ...prev, [res.data._id]: true }));
      setNewSectionName("");
      notify("success", `Section "${res.data.name}" created`);
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to create section");
    } finally {
      setCreatingSection(false);
    }
  };

  const toggleSection = (id) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startRename = (sec, e) => {
    e.stopPropagation();
    setRenamingId(sec._id);
    setRenameValue(sec.name);
  };

  const saveRename = async (sectionId, e) => {
    e?.stopPropagation();
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    setSavingRename(true);
    try {
      const res = await api.patch(`/institute/pyq-papers/sections/${sectionId}`, {
        name: trimmed,
      });
      setSections((prev) => prev.map((s) => (s._id === sectionId ? res.data : s)));
      setRenamingId(null);
      notify("success", `Renamed section to "${res.data.name}"`);
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to rename section");
    } finally {
      setSavingRename(false);
    }
  };

  const openUploadModal = (sec, e) => {
    e?.stopPropagation();
    setUploadTargetSection(sec);
    setSelectedFiles([]);
    setFileTitles([]);
  };

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []).filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (files.length === 0) {
      notify("error", "Please select valid PDF files");
      return;
    }
    setSelectedFiles(files);
    setFileTitles(
      files.map((f) => f.name.replace(/\.pdf$/i, "").replace(/_/g, " ").trim())
    );
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadTargetSection || selectedFiles.length === 0) return;

    setUploading(true);
    try {
      const formData = new FormData();
      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });
      formData.append("titles", JSON.stringify(fileTitles));

      const res = await api.post(
        `/institute/pyq-papers/sections/${uploadTargetSection._id}/upload`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        }
      );

      setSections((prev) =>
        prev.map((s) => (s._id === uploadTargetSection._id ? res.data : s))
      );
      setExpandedSections((prev) => ({ ...prev, [uploadTargetSection._id]: true }));
      notify(
        "success",
        `Uploaded ${selectedFiles.length} PDF${selectedFiles.length > 1 ? "s" : ""} to "${uploadTargetSection.name}"`
      );
      setUploadTargetSection(null);
      setSelectedFiles([]);
      setFileTitles([]);
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to upload PDF(s)");
    } finally {
      setUploading(false);
    }
  };

  const confirmDeleteSection = (sec, e) => {
    e.stopPropagation();
    setConfirmState({
      title: `Delete "${sec.name}"?`,
      message: `This will permanently delete the "${sec.name}" folder and all ${sec.papers?.length || 0} PDF(s) inside it.`,
      onConfirm: async () => {
        setDeleting(true);
        try {
          await api.delete(`/institute/pyq-papers/sections/${sec._id}`);
          setSections((prev) => prev.filter((s) => s._id !== sec._id));
          setConfirmState(null);
          notify("success", `Deleted section "${sec.name}"`);
        } catch (err) {
          notify("error", err.response?.data?.message || "Failed to delete section");
        } finally {
          setDeleting(false);
        }
      },
    });
  };

  const confirmDeletePaper = (sec, paper) => {
    setConfirmState({
      title: "Delete Paper PDF?",
      message: `Are you sure you want to remove "${paper.title}" from "${sec.name}"?`,
      onConfirm: async () => {
        setDeleting(true);
        try {
          const res = await api.delete(
            `/institute/pyq-papers/sections/${sec._id}/papers/${paper._id}`
          );
          setSections((prev) => prev.map((s) => (s._id === sec._id ? res.data : s)));
          setConfirmState(null);
          notify("success", `Removed "${paper.title}"`);
        } catch (err) {
          notify("error", err.response?.data?.message || "Failed to delete paper");
        } finally {
          setDeleting(false);
        }
      },
    });
  };

  const totalPapersCount = sections.reduce(
    (sum, sec) => sum + (sec.papers?.length || 0),
    0
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleSections = sections
    .map((sec) => {
      if (!normalizedQuery) return sec;
      const sectionMatches = sec.name.toLowerCase().includes(normalizedQuery);
      const matchingPapers = (sec.papers || []).filter((p) =>
        p.title.toLowerCase().includes(normalizedQuery)
      );
      if (sectionMatches) return sec;
      if (matchingPapers.length > 0) return { ...sec, papers: matchingPapers };
      return null;
    })
    .filter(Boolean);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-amber-500" />
            HSC PYQ Paper Manager
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create year/folder sections and upload HSC PYQ PDFs. Visible to all students irrespective of class or batch.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            {sections.length} {sections.length === 1 ? "Section" : "Sections"}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold">
            {totalPapersCount} {totalPapersCount === 1 ? "PDF" : "PDFs"}
          </span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold flex items-center justify-between border ${
            feedback.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-700"
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="p-0.5 opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Create Section + Search */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <form onSubmit={handleCreateSection} className="lg:col-span-7 flex gap-2">
          <input
            type="text"
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            placeholder="New section name (e.g. 2025, 2024, March 2023)"
            className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={creatingSection || !newSectionName.trim()}
            className="px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 hover:bg-slate-800 transition disabled:opacity-50 whitespace-nowrap"
          >
            {creatingSection ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            Create Section
          </button>
        </form>

        <div className="lg:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter sections or PDFs..."
            className="w-full pl-10 pr-8 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sections / Folder Tree */}
      {loading ? (
        <div className="py-14 flex flex-col items-center justify-center text-slate-400 gap-2">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-xs font-bold uppercase tracking-wider">Loading HSC PYQ Folders...</span>
        </div>
      ) : visibleSections.length === 0 ? (
        <div className="py-14 px-4 border-2 border-dashed border-slate-200 rounded-2xl text-center">
          <Folder className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">
            {sections.length === 0
              ? "No HSC PYQ sections yet"
              : "No matching sections or PDFs"}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {sections.length === 0
              ? 'Create a year section above (like "2025" or "2024") and upload PDFs inside it.'
              : "Try clearing your search filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleSections.map((sec) => {
            const isOpen = !!expandedSections[sec._id] || !!normalizedQuery;
            const papers = sec.papers || [];

            return (
              <div
                key={sec._id}
                className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm"
              >
                {/* Folder Header */}
                <div
                  onClick={() => toggleSection(sec._id)}
                  className="px-4 py-3.5 bg-slate-50 hover:bg-slate-100/80 transition cursor-pointer flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    )}
                    {isOpen ? (
                      <FolderOpen className="w-5 h-5 text-amber-500 flex-shrink-0" />
                    ) : (
                      <Folder className="w-5 h-5 text-amber-500 flex-shrink-0" />
                    )}

                    {renamingId === sec._id ? (
                      <div
                        className="flex items-center gap-1.5 flex-1 max-w-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveRename(sec._id, e);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                          autoFocus
                          className="w-full px-2.5 py-1 border border-blue-400 rounded-lg text-sm font-bold bg-white focus:outline-none"
                        />
                        <button
                          onClick={(e) => saveRename(sec._id, e)}
                          disabled={savingRename}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          title="Save name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenamingId(null);
                          }}
                          className="p-1.5 rounded-lg bg-slate-200 text-slate-600 hover:bg-slate-300"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-slate-800 text-sm truncate">
                          {sec.name}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-500 flex-shrink-0">
                          {papers.length} {papers.length === 1 ? "PDF" : "PDFs"}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Folder Actions */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={(e) => openUploadModal(sec, e)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload PDF
                    </button>
                    <button
                      onClick={(e) => startRename(sec, e)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white transition"
                      title="Rename section"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => confirmDeleteSection(sec, e)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      title="Delete section"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Folder Contents */}
                {isOpen && (
                  <div className="p-4 border-t border-slate-100 bg-white">
                    {papers.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                        <span>No PDFs uploaded in "{sec.name}" yet.</span>
                        <button
                          onClick={(e) => openUploadModal(sec, e)}
                          className="text-blue-600 font-bold hover:underline flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Upload PDFs to this folder
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                        {papers.map((paper) => (
                          <div
                            key={paper._id}
                            className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center flex-shrink-0">
                                <FileText className="w-4 h-4 text-red-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-800 truncate">
                                  {paper.title}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {paper.fileSize ? `${paper.fileSize} • ` : ""}
                                  {paper.originalName || "PDF Document"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <a
                                href={resolveFileUrl(paper.fileUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold flex items-center gap-1 transition"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                View
                              </a>
                              <button
                                onClick={() => confirmDeletePaper(sec, paper)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                                title="Delete PDF"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Upload PDFs Modal */}
      {uploadTargetSection && (
        <div className="fixed inset-0 z-[250] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Upload PDFs to "{uploadTargetSection.name}"
                </h3>
                <p className="text-xs text-slate-500">
                  Select one or more HSC paper PDFs and optionally customize their display names.
                </p>
              </div>
              <button
                onClick={() => setUploadTargetSection(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-blue-400 bg-slate-50 hover:bg-blue-50/30 rounded-xl p-6 text-center cursor-pointer transition"
              >
                <Upload className="w-7 h-7 text-blue-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">
                  Click to choose PDF file(s)
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  You can select multiple PDFs at once (max 50MB each)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  onChange={handleFilesSelected}
                  className="hidden"
                />
              </div>

              {selectedFiles.length > 0 && (
                <div className="max-h-60 overflow-y-auto space-y-2.5 pr-1">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate font-medium">{file.name}</span>
                        <span className="flex-shrink-0 ml-2">
                          {(file.size / (1024 * 1024)).toFixed(2)} MB
                        </span>
                      </div>
                      <input
                        type="text"
                        value={fileTitles[idx] || ""}
                        onChange={(e) => {
                          const next = [...fileTitles];
                          next[idx] = e.target.value;
                          setFileTitles(next);
                        }}
                        placeholder="Display title (e.g. HSC Physics 2025)"
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-400"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadTargetSection(null)}
                  disabled={uploading}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || selectedFiles.length === 0}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" /> Upload{" "}
                      {selectedFiles.length > 0 ? `(${selectedFiles.length})` : ""}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmState && (
        <div className="fixed inset-0 z-[260] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100">
            <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <h3 className="text-base font-bold text-slate-900">{confirmState.title}</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {confirmState.message}
            </p>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setConfirmState(null)}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmState.onConfirm}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

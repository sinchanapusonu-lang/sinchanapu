import { Download, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Project, ProjectDocument } from '../types';
import { formatBytes, formatDateTime } from '../utils/format';

export function DocumentSubmissionPage() {
  const { id: routeProjectId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(routeProjectId || 'all');
  const [uploadProjectId, setUploadProjectId] = useState(routeProjectId || '');
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectDocument | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadInitial() {
    setLoading(true);
    setError('');
    try {
      const projRes = await api.projects.list();
      setProjects(projRes.projects);
      if (routeProjectId) {
        setSelectedProjectId(routeProjectId);
        setUploadProjectId(routeProjectId);
      } else if (projRes.projects.length > 0 && !uploadProjectId) {
        setUploadProjectId(projRes.projects[0].id);
      }

      const docsRes = routeProjectId
        ? await api.documents.listByProject(routeProjectId)
        : await api.documents.listAll();
      setDocuments(docsRes.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeProjectId]);

  async function refreshDocuments(filterProjectId: string) {
    try {
      const res =
        filterProjectId && filterProjectId !== 'all'
          ? await api.documents.listByProject(filterProjectId)
          : await api.documents.listAll();
      setDocuments(res.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh documents.');
    }
  }

  async function handleFilterChange(projectId: string) {
    setSelectedProjectId(projectId);
    if (projectId !== 'all') setUploadProjectId(projectId);
    await refreshDocuments(projectId);
  }

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!uploadProjectId) {
      setError('Please select a target project.');
      return;
    }
    if (!selectedFile) {
      setError('Please choose a PDF, DOCX, or PPTX file to upload.');
      return;
    }

    const ext = selectedFile.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'docx', 'pptx'].includes(ext)) {
      setError('Only PDF, DOCX, and PPTX documents are supported.');
      return;
    }

    setUploading(true);
    try {
      await api.documents.upload(uploadProjectId, selectedFile);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice('Document uploaded successfully.');
      await refreshDocuments(selectedProjectId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(doc: ProjectDocument) {
    setError('');
    try {
      await api.documents.download(doc.id, doc.file_name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await api.documents.delete(deleteTarget.id);
      setDeleteTarget(null);
      setNotice('Document deleted.');
      await refreshDocuments(selectedProjectId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document.');
    } finally {
      setDeleting(false);
    }
  }

  const canUpload = user?.role === 'student' || user?.role === 'admin';
  const activeProject = routeProjectId ? projects.find((p) => p.id === routeProjectId) : undefined;

  return (
    <AppLayout
      title="Documents"
      breadcrumbs={activeProject ? ['Projects', activeProject.title] : undefined}
      primaryAction={
        activeProject ? (
          <Link
            to={`/projects/${activeProject.id}`}
            className="px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-50 whitespace-nowrap"
          >
            Back to Project
          </Link>
        ) : undefined
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              Project Document Submissions
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Upload, review, and download project reports, specifications, and presentations (PDF, DOCX, PPTX).
            </p>
          </div>

          {!routeProjectId && projects.length > 0 && (
            <select
              aria-label="Filter by project"
              value={selectedProjectId}
              onChange={(e) => handleFilterChange(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 min-w-[220px]"
            >
              <option value="all">All accessible projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {error && (
          <div className="px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}
        {notice && (
          <div className="px-4 py-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md">
            {notice}
          </div>
        )}

        {canUpload && projects.length > 0 && (
          <form
            onSubmit={handleUpload}
            className="bg-white border border-zinc-200 rounded-md p-5 flex flex-col lg:flex-row lg:items-end gap-4"
          >
            {!routeProjectId && (
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-medium text-zinc-700">Target project</label>
                <select
                  value={uploadProjectId}
                  onChange={(e) => setUploadProjectId(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex-1">
              <label htmlFor="doc-file" className="block text-xs font-medium text-zinc-700">
                Select file (.pdf, .docx, .pptx · max 20 MB)
              </label>
              <input
                ref={fileInputRef}
                id="doc-file"
                type="file"
                accept=".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="mt-1.5 block w-full text-xs text-zinc-700 file:mr-3 file:py-2 file:px-3 file:rounded-md file:border file:border-zinc-300 file:text-xs file:font-medium file:bg-zinc-50 file:text-zinc-800 hover:file:bg-zinc-100"
              />
            </div>

            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-900 rounded-md hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Document'}</span>
            </button>
          </form>
        )}

        {loading ? (
          <TableSkeleton rows={4} />
        ) : documents.length === 0 ? (
          <EmptyState
            title="No documents submitted"
            description={
              canUpload
                ? 'Upload a PDF report, Word document, or PowerPoint presentation above.'
                : 'No student deliverables have been submitted yet.'
            }
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                    <th className="py-2.5 px-5">File Name</th>
                    {!routeProjectId && <th className="py-2.5 px-4">Project</th>}
                    <th className="py-2.5 px-4">Format</th>
                    <th className="py-2.5 px-4">Size</th>
                    <th className="py-2.5 px-4">Uploaded By</th>
                    <th className="py-2.5 px-4">Uploaded At</th>
                    <th className="py-2.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 text-sm">
                  {documents.map((doc) => {
                    const parentProj = projects.find((p) => p.id === doc.project_id);
                    const canDelete =
                      user?.role === 'admin' ||
                      doc.uploaded_by === user?.id ||
                      parentProj?.created_by === user?.id;

                    return (
                      <tr key={doc.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="py-3.5 px-5 font-medium text-zinc-900 max-w-xs truncate">
                          {doc.file_name}
                        </td>
                        {!routeProjectId && (
                          <td className="py-3.5 px-4 text-xs text-zinc-600">
                            <Link to={`/projects/${doc.project_id}`} className="hover:underline">
                              {doc.project_title || 'Project'}
                            </Link>
                          </td>
                        )}
                        <td className="py-3.5 px-4 text-xs font-mono-tabular text-zinc-700">
                          {doc.file_type}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono-tabular text-zinc-600 whitespace-nowrap">
                          {formatBytes(doc.file_size)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-600">
                          {doc.uploader_name || 'Member'}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono-tabular text-zinc-500 whitespace-nowrap">
                          {formatDateTime(doc.uploaded_at)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-100"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download</span>
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(doc)}
                                aria-label={`Delete ${doc.file_name}`}
                                className="p-1.5 text-zinc-400 hover:text-red-600 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete document"
        message={`Permanently remove "${deleteTarget?.file_name}" from project storage?`}
        confirmLabel="Delete File"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </AppLayout>
  );
}

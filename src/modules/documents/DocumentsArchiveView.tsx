import React, { useMemo, useState } from 'react';
import { ExternalLink, FileSearch, Search, Tag, UserCheck } from 'lucide-react';
import { DocumentRecord } from './types';

interface DocumentsArchiveViewProps {
  documents: DocumentRecord[];
  loading: boolean;
}

export const DocumentsArchiveView: React.FC<DocumentsArchiveViewProps> = ({
  documents,
  loading,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q) ||
        doc.original_filename.toLowerCase().includes(q) ||
        doc.approved_by_email.toLowerCase().includes(q) ||
        doc.keywords.some((kw) => kw.toLowerCase().includes(q)),
    );
  }, [documents, query]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-2">
          <FileSearch className="w-5 h-5 text-blue-800" />
          <h2 className="font-bold text-slate-900">Kho Văn Bản Đã Duyệt ({filtered.length})</h2>
        </div>
        <div className="relative sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo từ khóa, tiêu đề, người duyệt..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải danh sách văn bản...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có văn bản nào khớp điều kiện tìm kiếm.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((doc) => (
            <div key={doc.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-bold text-slate-900 text-base">{doc.title}</h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Duyệt bởi: <strong className="text-slate-700">{doc.approved_by_email}</strong>
                    </span>
                    <span>
                      Ngày duyệt: {new Date(doc.approved_at).toLocaleDateString('vi-VN')}
                    </span>
                    <span>File: {doc.original_filename}</span>
                  </div>
                </div>

                {doc.drive_web_view_link && (
                  <a
                    href={doc.drive_web_view_link}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Xem file gốc (Drive)
                  </a>
                )}
              </div>

              <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                {doc.summary}
              </p>

              {doc.keywords.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-slate-400 mr-1" />
                  {doc.keywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => setQuery(kw)}
                      className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-800 text-xs font-medium transition"
                    >
                      #{kw}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

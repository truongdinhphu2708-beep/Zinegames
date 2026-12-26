import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Pin, Plus, Trash2, Video } from 'lucide-react';
import {
  deleteBulletin,
  deletePlusPreview,
  fetchBulletins,
  fetchPlusPreviews,
  saveBulletin,
  savePlusPreview,
} from '../services/hubService';
import { BulletinCategory, BulletinPost, PlusPreviewItem, PlusPreviewKind } from '../types';
import { DEVELOPER_HANDLE } from '../utils/handleUtils';

interface AdminBulletinsTabProps {
  adminHandle?: string;
}

export const AdminBulletinsTab: React.FC<AdminBulletinsTabProps> = ({
  adminHandle = DEVELOPER_HANDLE,
}) => {
  const [bulletins, setBulletins] = useState<BulletinPost[]>([]);
  const [previews, setPreviews] = useState<PlusPreviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Bulletin Form
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<BulletinCategory>('news');
  const [pinned, setPinned] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');

  // PLUS Preview Form
  const [prevTitle, setPrevTitle] = useState('');
  const [prevSummary, setPrevSummary] = useState('');
  const [prevKind, setPrevKind] = useState<PlusPreviewKind>('feature');
  const [prevMediaUrl, setPrevMediaUrl] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bList, pList] = await Promise.all([fetchBulletins(30), fetchPlusPreviews(30)]);
      setBulletins(bList);
      setPreviews(pList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddBulletin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      await saveBulletin(
        {
          title,
          body,
          category,
          pinned,
          mediaUrl: '',
          linkUrl: linkUrl.trim() || undefined,
          linkLabel: linkLabel.trim() || undefined,
        },
        adminHandle
      );
      setTitle('');
      setBody('');
      setPinned(false);
      setLinkUrl('');
      setLinkLabel('');
      setNotice('Đã đăng bản tin lên trang chủ!');
      await loadAll();
    } catch {
      setNotice('Không thể lưu bản tin. Kiểm tra quyền quản trị Firestore.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePin = async (b: BulletinPost) => {
    setBusy(true);
    try {
      await saveBulletin(
        {
          id: b.id,
          title: b.title,
          body: b.body,
          category: b.category,
          pinned: !b.pinned,
          mediaUrl: b.mediaUrl,
          linkUrl: b.linkUrl,
          linkLabel: b.linkLabel,
        },
        adminHandle
      );
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBulletin = async (id: string) => {
    setBusy(true);
    try {
      await deleteBulletin(id);
      setBulletins((prev) => prev.filter((item) => item.id !== id));
      setNotice('Đã xoá bản tin.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prevTitle.trim() || !prevSummary.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      await savePlusPreview(
        {
          title: prevTitle,
          summary: prevSummary,
          kind: prevKind,
          mediaUrl: prevMediaUrl.trim(),
        },
        adminHandle
      );
      setPrevTitle('');
      setPrevSummary('');
      setPrevMediaUrl('');
      setNotice('Đã đăng nội dung xem trước dành riêng cho thành viên PLUS!');
      await loadAll();
    } catch {
      setNotice('Không thể lưu bản xem trước PLUS.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePreview = async (id: string) => {
    setBusy(true);
    try {
      await deletePlusPreview(id);
      setPreviews((prev) => prev.filter((item) => item.id !== id));
      setNotice('Đã xoá bản xem trước PLUS.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl bg-[#0B63F6]/10 border border-[#0B63F6]/30 text-[#0B63F6] px-4 py-2.5 text-sm font-semibold">
          {notice}
        </div>
      )}

      {/* Bulletin Editor */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-slate-900">Bản tin trang chủ (Bulletins)</h2>
        </div>

        <form onSubmit={handleAddBulletin} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiêu đề thông báo..."
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as BulletinCategory)}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          >
            <option value="news">Tin tức</option>
            <option value="event">Sự kiện</option>
            <option value="update">Cập nhật</option>
            <option value="plus_preview">Thông báo PLUS</option>
          </select>
          <textarea
            required
            maxLength={2000}
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Nội dung bản tin..."
            className="md:col-span-2 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="Link đính kèm (tuỳ chọn, https://...)"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <input
            type="text"
            maxLength={60}
            value={linkLabel}
            onChange={(e) => setLinkLabel(e.target.value)}
            placeholder="Nhãn nút link (VD: Xem chi tiết)"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded accent-[#0B63F6]"
            />
            <span>Ghim lên đầu bản tin trang chủ</span>
          </label>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] px-4 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Đăng bản tin</span>
            </button>
          </div>
        </form>

        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {loading ? (
            <p className="p-4 text-xs text-slate-500">Đang tải bản tin...</p>
          ) : bulletins.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Chưa có bản tin nào.</p>
          ) : (
            bulletins.slice(0, 20).map((b) => (
              <div
                key={b.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    {b.pinned && (
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        Ghim
                      </span>
                    )}
                    <span className="text-sm font-bold text-slate-900">{b.title}</span>
                    <span className="text-[11px] text-slate-400">· {b.category}</span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{b.body}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleTogglePin(b)}
                    aria-label="Ghim hoặc bỏ ghim"
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      b.pinned
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-200 text-slate-600 hover:border-[#0B63F6]'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{b.pinned ? 'Bỏ ghim' : 'Ghim'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteBulletin(b.id)}
                    aria-label="Xoá bản tin"
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* PLUS Exclusive Previews */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Video className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-slate-900">
            Nội dung xem trước dành riêng cho PLUS
          </h2>
        </div>

        <form onSubmit={handleAddPreview} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            maxLength={140}
            value={prevTitle}
            onChange={(e) => setPrevTitle(e.target.value)}
            placeholder="Tiêu đề tính năng / video / live mới..."
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <select
            value={prevKind}
            onChange={(e) => setPrevKind(e.target.value as PlusPreviewKind)}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          >
            <option value="feature">Tính năng mới (feature)</option>
            <option value="video">Video xem trước (video)</option>
            <option value="live">Lịch live mới (live)</option>
          </select>
          <textarea
            required
            maxLength={1200}
            rows={2}
            value={prevSummary}
            onChange={(e) => setPrevSummary(e.target.value)}
            placeholder="Mô tả nội dung độc quyền cho thành viên PLUS..."
            className="md:col-span-2 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <input
            type="url"
            value={prevMediaUrl}
            onChange={(e) => setPrevMediaUrl(e.target.value)}
            placeholder="Link video / livestream (https://...)"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] px-4 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Đăng xem trước PLUS</span>
            </button>
          </div>
        </form>

        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {previews.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Chưa có nội dung xem trước PLUS.</p>
          ) : (
            previews.slice(0, 20).map((p) => (
              <div
                key={p.id}
                className="p-3.5 flex items-center justify-between gap-3 bg-white"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    [{p.kind.toUpperCase()}] {p.title}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{p.summary}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDeletePreview(p.id)}
                  aria-label="Xoá bản xem trước"
                  className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

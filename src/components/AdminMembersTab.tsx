import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Crown, ShieldCheck, UserPlus, XCircle } from 'lucide-react';
import {
  PLUS_DURATION_MS,
  fetchAllPlusRequestsAdmin,
  fetchPublicMemberBadges,
  isBadgePlusActive,
  resolvePlusRequestAdmin,
  upsertMemberBadgeAdmin,
} from '../services/hubService';
import { LeaderboardEntry, MemberBadge, PlusRequest } from '../types';
import { DEVELOPER_HANDLE, formatAtHandle } from '../utils/handleUtils';
import { BlackTickBadge, PlusBadge } from './MembershipBadges';

interface AdminMembersTabProps {
  adminHandle?: string;
  leaderboardPlayers: LeaderboardEntry[];
  onBadgesChanged?: () => void;
}

export const AdminMembersTab: React.FC<AdminMembersTabProps> = ({
  adminHandle = DEVELOPER_HANDLE,
  leaderboardPlayers,
  onBadgesChanged,
}) => {
  const [badges, setBadges] = useState<MemberBadge[]>([]);
  const [requests, setRequests] = useState<PlusRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Manual Grant Form (Black Tick & PLUS)
  const [targetUid, setTargetUid] = useState('');
  const [targetName, setTargetName] = useState('');
  const [grantBlackTick, setGrantBlackTick] = useState(true);
  const [grantPlus, setGrantPlus] = useState(false);
  const [featuredOnHome, setFeaturedOnHome] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bList, rList] = await Promise.all([
        fetchPublicMemberBadges(),
        fetchAllPlusRequestsAdmin(),
      ]);
      setBadges(bList);
      setRequests(rList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUid.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      await upsertMemberBadgeAdmin(
        {
          ownerId: targetUid.trim(),
          displayName: formatAtHandle(targetName.trim() || '@member'),
          blackTick: grantBlackTick,
          plusActive: grantPlus,
          plusExpiresAtMs: grantPlus ? Date.now() + PLUS_DURATION_MS : 0,
          featuredOnHome,
        },
        adminHandle
      );
      setNotice('Đã cập nhật huy hiệu thành viên trên Firestore!');
      await loadAll();
      onBadgesChanged?.();
    } catch {
      setNotice('Không thể cập nhật huy hiệu. Vui lòng kiểm tra quyền quản trị.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickToggle = async (
    badge: MemberBadge,
    field: 'blackTick' | 'plusActive' | 'featuredOnHome'
  ) => {
    setBusy(true);
    try {
      const nextPlus = field === 'plusActive' ? !badge.plusActive : badge.plusActive;
      await upsertMemberBadgeAdmin(
        {
          ownerId: badge.ownerId,
          displayName: badge.displayName,
          blackTick: field === 'blackTick' ? !badge.blackTick : badge.blackTick,
          plusActive: nextPlus,
          plusExpiresAtMs:
            field === 'plusActive'
              ? nextPlus
                ? Date.now() + PLUS_DURATION_MS
                : 0
              : badge.plusExpiresAtMs,
          featuredOnHome:
            field === 'featuredOnHome' ? !badge.featuredOnHome : badge.featuredOnHome,
        },
        adminHandle
      );
      await loadAll();
      onBadgesChanged?.();
    } finally {
      setBusy(false);
    }
  };

  const handleResolveRequest = async (req: PlusRequest, decision: 'approved' | 'rejected') => {
    setBusy(true);
    setNotice(null);
    try {
      const note =
        decision === 'approved'
          ? `Đã xác nhận qua ${adminHandle} (3 tháng)`
          : `Chưa tìm thấy giao dịch đối chiếu — vui lòng liên hệ ${adminHandle}`;
      await resolvePlusRequestAdmin(req, decision, note, adminHandle);
      setNotice(
        decision === 'approved'
          ? `Đã duyệt & kích hoạt PLUS 3 tháng cho ${req.displayName}!`
          : `Đã từ chối yêu cầu của ${req.displayName}.`
      );
      await loadAll();
      onBadgesChanged?.();
    } catch {
      setNotice('Không thể xử lý yêu cầu lúc này.');
    } finally {
      setBusy(false);
    }
  };

  const pickPlayer = (p: LeaderboardEntry) => {
    setTargetUid(p.uid);
    setTargetName(p.displayName);
    const existing = badges.find((b) => b.ownerId === p.uid);
    if (existing) {
      setGrantBlackTick(existing.blackTick);
      setGrantPlus(existing.plusActive);
      setFeaturedOnHome(existing.featuredOnHome);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl bg-[#0B63F6]/10 border border-[#0B63F6]/30 text-[#0B63F6] px-4 py-2.5 text-sm font-semibold">
          {notice}
        </div>
      )}

      {/* Pending PLUS Verification Requests */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Duyệt yêu cầu ZÌ NÈ PLUS (5.000đ / 3 tháng)
            </h2>
          </div>
          {pendingCount > 0 && (
            <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-800 text-xs font-bold">
              {pendingCount} chờ duyệt
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500">
          Chỉ bấm <strong>Duyệt PLUS</strong> sau khi bạn đã xác nhận giao dịch thật qua{' '}
          <strong>{adminHandle}</strong>. Không tự động xoá tài khoản người dùng.
        </p>

        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {loading ? (
            <p className="p-4 text-xs text-slate-500">Đang tải yêu cầu...</p>
          ) : requests.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Chưa có yêu cầu kích hoạt PLUS nào.</p>
          ) : (
            requests.slice(0, 30).map((r) => (
              <div
                key={r.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900">{r.displayName}</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {r.ownerId.slice(0, 12)}...
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        r.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-700'
                          : r.status === 'rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{r.contactNote}</p>
                </div>

                {r.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResolveRequest(r, 'approved')}
                      className="min-h-[36px] px-3 rounded-lg bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Duyệt PLUS</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResolveRequest(r, 'rejected')}
                      className="min-h-[36px] px-3 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Từ chối</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Grant Black Tick & PLUS Manually */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-sm">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-slate-900" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-slate-900">
            Cấp tích đen &amp; huy hiệu (chỉ Quản trị viên)
          </h2>
        </div>

        {leaderboardPlayers.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Chọn nhanh từ BXH
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {leaderboardPlayers.slice(0, 20).map((p) => (
                <button
                  key={p.uid}
                  type="button"
                  onClick={() => pickPlayer(p)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#0B63F6]/10 hover:text-[#0B63F6] text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {p.displayName}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSaveBadge} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={targetUid}
            onChange={(e) => setTargetUid(e.target.value)}
            placeholder="UID tài khoản Google..."
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <input
            type="text"
            required
            value={targetName}
            onChange={(e) => setTargetName(e.target.value)}
            placeholder="@handle hiển thị..."
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
          />
          <div className="md:col-span-2 flex flex-wrap items-center gap-5 text-sm font-medium text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={grantBlackTick}
                onChange={(e) => setGrantBlackTick(e.target.checked)}
                className="accent-slate-900"
              />
              <BlackTickBadge size="xs" />
              <span>Cấp tích đen</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={grantPlus}
                onChange={(e) => setGrantPlus(e.target.checked)}
                className="accent-[#0B63F6]"
              />
              <PlusBadge size="xs" />
              <span>Kích hoạt PLUS (+3 tháng)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={featuredOnHome}
                onChange={(e) => setFeaturedOnHome(e.target.checked)}
                className="accent-[#0B63F6]"
              />
              <span>Hiển thị trang chủ</span>
            </label>
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>Lưu huy hiệu</span>
            </button>
          </div>
        </form>

        {/* Active Badges List */}
        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {badges.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Chưa có tài khoản nào được cấp huy hiệu.</p>
          ) : (
            badges.map((b) => (
              <div
                key={b.ownerId}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold text-slate-900 truncate">
                    {formatAtHandle(b.displayName)}
                  </span>
                  {b.blackTick && <BlackTickBadge size="xs" />}
                  {isBadgePlusActive(b) && <PlusBadge size="xs" />}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickToggle(b, 'blackTick')}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      b.blackTick
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Tích đen: {b.blackTick ? 'Bật' : 'Tắt'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickToggle(b, 'plusActive')}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      b.plusActive
                        ? 'bg-[#0B63F6] text-white border-[#0B63F6]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    PLUS: {b.plusActive ? 'Bật' : 'Tắt'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickToggle(b, 'featuredOnHome')}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      b.featuredOnHome
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Trang chủ: {b.featuredOnHome ? 'Có' : 'Không'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

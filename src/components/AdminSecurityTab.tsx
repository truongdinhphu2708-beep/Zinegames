import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import {
  fetchSecurityEventsAdmin,
  resolveSecurityEventAdmin,
} from '../services/hubService';
import { LeaderboardEntry, SecurityEventRecord } from '../types';
import { updateLeaderboardEntryAdmin } from '../utils/adminSync';

interface AdminSecurityTabProps {
  leaderboardPlayers: LeaderboardEntry[];
  onRefreshLeaderboard: () => Promise<void>;
}

const EVENT_TYPE_LABEL: Record<SecurityEventRecord['eventType'], string> = {
  spam_code: 'Spam nhập mã / Voucher',
  spam_account: 'Tạo nhiều tài khoản liên tiếp',
  spam_spin: 'Spam lượt Vòng Quay Lì Xì',
};

export const AdminSecurityTab: React.FC<AdminSecurityTabProps> = ({
  leaderboardPlayers,
  onRefreshLeaderboard,
}) => {
  const [events, setEvents] = useState<SecurityEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchSecurityEventsAdmin(60);
      setEvents(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleToggleResolve = async (ev: SecurityEventRecord) => {
    setBusyId(ev.id);
    setFeedback(null);
    const nextStatus = ev.status === 'open' ? 'resolved' : 'open';
    try {
      await resolveSecurityEventAdmin(ev.id, nextStatus);
      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, status: nextStatus } : item))
      );
      setFeedback(
        nextStatus === 'resolved'
          ? 'Đã đánh dấu sự kiện an ninh là đã xử lý.'
          : 'Đã mở lại cảnh báo để theo dõi.'
      );
    } catch {
      setFeedback('Không thể cập nhật trạng thái cảnh báo.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAccountLock = async (ownerId: string, lock: boolean) => {
    const entry = leaderboardPlayers.find((p) => p.uid === ownerId);
    if (!entry) {
      setFeedback('Người dùng này chưa có bản ghi trên Bảng xếp hạng để khoá.');
      return;
    }
    setBusyId(ownerId);
    setFeedback(null);
    try {
      await updateLeaderboardEntryAdmin(ownerId, {
        displayName: entry.displayName,
        avatarPreset: entry.avatarPreset,
        bestScore: entry.bestScore,
        maxCombo: entry.maxCombo,
        gamesPlayed: entry.gamesPlayed,
        totalStars: entry.totalStars,
        role: entry.role,
        accountStatus: lock ? 'locked' : 'active',
      });
      await onRefreshLeaderboard();
      setFeedback(
        lock
          ? `Đã khoá trạng thái xếp hạng của ${entry.displayName}.`
          : `Đã mở khoá lại cho ${entry.displayName}.`
      );
    } catch {
      setFeedback('Không thể cập nhật trạng thái tài khoản trên BXH.');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = events.filter((ev) => (filter === 'all' ? true : ev.status === filter));
  const openCount = events.filter((ev) => ev.status === 'open').length;

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="rounded-2xl bg-white border border-[#EAE8ED] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-600">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            <span>Giám sát An ninh &amp; Chống Spam</span>
          </div>
          <h3 className="site-display text-xl font-bold text-[#111111]">
            Cảnh báo spam code, spin burst &amp; tạo tài khoản hàng loạt
          </h3>
          <p className="site-sm text-[#524F5A]">
            Đang mở: <strong className="text-rose-600 tabular-nums">{openCount}</strong> · Tổng sự
            kiện ghi nhận: <strong className="tabular-nums">{events.length}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#F8F7F4] p-1 border border-[#EAE8ED]">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'open', label: 'Chưa xử lý' },
                { id: 'resolved', label: 'Đã xử lý' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  filter === opt.id
                    ? 'bg-[#24104F] text-white'
                    : 'text-[#524F5A] hover:text-[#111111]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadEvents()}
            className="min-h-[38px] px-3.5 rounded-xl border border-[#EAE8ED] bg-[#F8F7F4] hover:bg-[#EAE8ED] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-slate-900 text-white px-4 py-2.5 text-xs font-semibold">
          {feedback}
        </div>
      )}

      {/* Events List */}
      <div className="rounded-2xl bg-white border border-[#EAE8ED] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#6E687B]">Đang tải nhật ký an ninh...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#111111]">
              Không có cảnh báo spam nào trong mục này.
            </p>
            <p className="text-xs text-[#6E687B]">
              Hệ thống vẫn tiếp tục theo dõi nhập sai mã liên tiếp, quay quá nhanh và tạo nhiều tài khoản.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EAE8ED]">
            {filtered.map((ev) => {
              const lbMatch = leaderboardPlayers.find((p) => p.uid === ev.ownerId);
              const isLocked = lbMatch?.accountStatus === 'locked';
              return (
                <div
                  key={ev.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          ev.severity === 'high'
                            ? 'text-rose-600'
                            : ev.severity === 'medium'
                              ? 'text-amber-600'
                              : 'text-slate-600'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{EVENT_TYPE_LABEL[ev.eventType]}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-[#111111]">{ev.displayName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#6E687B] tabular-nums">
                        {new Date(ev.createdAtMs).toLocaleString('vi-VN')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          ev.status === 'resolved'
                            ? 'text-emerald-700 font-semibold'
                            : 'text-rose-600 font-semibold'
                        }
                      >
                        {ev.status === 'resolved' ? 'Đã xử lý' : 'Đang mở'}
                      </span>
                    </div>
                    <p className="text-sm text-[#2A2635]">{ev.detail}</p>
                    <p className="text-[11px] font-mono text-[#6E687B]">UID: {ev.ownerId}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {lbMatch && (
                      <button
                        type="button"
                        disabled={busyId === ev.ownerId}
                        onClick={() => void handleToggleAccountLock(ev.ownerId, !isLocked)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                          isLocked
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        {isLocked ? (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Mở khoá BXH</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Khoá trên BXH</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyId === ev.id}
                      onClick={() => void handleToggleResolve(ev)}
                      className="min-h-[36px] px-3.5 rounded-lg border border-[#EAE8ED] hover:border-[#24104F] bg-[#F8F7F4] text-xs font-semibold text-[#111111] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {ev.status === 'open' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Đánh dấu đã xử lý</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Mở lại</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

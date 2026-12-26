import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Tv,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../i18n/translations';
import {
  PLUS_PRICE_VND,
  isBadgePlusActive,
  isPaidPlusActive,
  isPlayerTrialPlusActive,
  submitPlusVerificationRequest,
} from '../services/hubService';
import { MemberBadge, PlusPreviewItem, PlusRequest } from '../types';
import { DEVELOPER_HANDLE, formatAtHandle, sanitizeSafeUrl } from '../utils/handleUtils';
import { BlackTickBadge, PlusBadge } from './MembershipBadges';
import { GoogleGIcon } from './GoogleGIcon';

interface PlusMembershipPageProps {
  currentUserUid: string | null;
  playerHandle: string;
  myBadge: MemberBadge | null;
  myRequests: PlusRequest[];
  featuredMembers: MemberBadge[];
  previews: PlusPreviewItem[];
  isAdmin: boolean;
  trialPlusExpiresAtMs?: number;
  onBack: () => void;
  onGoogleSignIn: () => void;
  onRequestCreated: (req: PlusRequest) => void;
}

export const PlusMembershipPage: React.FC<PlusMembershipPageProps> = ({
  currentUserUid,
  playerHandle,
  myBadge,
  myRequests,
  featuredMembers,
  previews,
  isAdmin,
  trialPlusExpiresAtMs = 0,
  onBack,
  onGoogleSignIn,
  onRequestCreated,
}) => {
  const { lang, t } = useLanguage();
  const [contactNote, setContactNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const paidPlusActive = isAdmin || isPaidPlusActive(myBadge);
  const trialPlusActive = !paidPlusActive && isPlayerTrialPlusActive(trialPlusExpiresAtMs);
  const hasActivePlus = paidPlusActive || trialPlusActive;
  const pendingReq = myRequests.find((r) => r.status === 'pending');

  const expiresText = paidPlusActive
    ? myBadge && myBadge.plusExpiresAtMs > 0
      ? new Date(myBadge.plusExpiresAtMs).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')
      : lang === 'en'
        ? 'Verified Lifetime / Admin'
        : 'Vĩnh viễn / Quản trị'
    : trialPlusActive && trialPlusExpiresAtMs > 0
      ? `${new Date(trialPlusExpiresAtMs).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')} (${
          lang === 'en' ? '1-Month Free Trial' : 'Dùng thử 1 tháng'
        })`
      : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserUid) return;
    const trimmed = contactNote.trim();
    if (trimmed.length < 4) {
      setErrorMessage(
        lang === 'en'
          ? 'Please enter a short reference note (at least 4 characters).'
          : 'Vui lòng nhập nội dung đối chiếu (tối thiểu 4 ký tự).'
      );
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const created = await submitPlusVerificationRequest({
        ownerId: currentUserUid,
        displayName: formatAtHandle(playerHandle),
        contactNote: trimmed,
      });
      onRequestCreated(created);
      setContactNote('');
      setStatusMessage(t.plus.requestSubmitted);
    } catch {
      setErrorMessage(
        lang === 'en'
          ? 'Could not submit verification request right now. Please try again.'
          : 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const benefits = [
    {
      icon: Crown,
      title: t.plus.benefits.badgeTitle,
      desc: t.plus.benefits.badgeDesc,
    },
    {
      icon: Users,
      title: t.plus.benefits.homeTitle,
      desc: t.plus.benefits.homeDesc,
    },
    {
      icon: Sparkles,
      title: t.plus.benefits.featureTitle,
      desc: t.plus.benefits.featureDesc,
    },
    {
      icon: Tv,
      title: t.plus.benefits.mediaTitle,
      desc: t.plus.benefits.mediaDesc,
    },
  ];

  const comparisonRows = [
    {
      label: lang === 'en' ? 'Play games & earn coins from quests' : 'Chơi game & cày Xu làm nhiệm vụ',
      free: true,
      plus: true,
    },
    {
      label: lang === 'en' ? '7-day login rewards & voucher vault' : 'Đăng nhập 7 ngày & kho Voucher',
      free: true,
      plus: true,
    },
    {
      label: lang === 'en' ? 'Exclusive PLUS badge on profile & leaderboard' : 'Huy hiệu PLUS trên hồ sơ & BXH',
      free: false,
      plus: true,
    },
    {
      label: lang === 'en' ? 'Featured on Zì Nè Games home page' : 'Được hiển thị nổi bật tại trang chủ',
      free: false,
      plus: true,
    },
    {
      label: lang === 'en' ? 'Early feature & build previews' : 'Xem trước tính năng mới sắp ra mắt',
      free: false,
      plus: true,
    },
    {
      label: lang === 'en' ? 'Early video & live stream previews' : 'Xem trước video & lịch live mới',
      free: false,
      plus: true,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:border-[#0B63F6] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.common.backHome}</span>
        </button>

        <div className="inline-flex items-center gap-2">
          {hasActivePlus ? <PlusBadge size="sm" /> : null}
          {myBadge?.blackTick ? <BlackTickBadge size="md" /> : null}
        </div>
      </div>

      {/* Hero Banner */}
      <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-[0_12px_40px_rgba(11,99,246,0.09)]">
        <div className="p-6 sm:p-8 bg-gradient-to-br from-[#0B63F6] via-[#0B5CE5] to-[#083EA8] text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-sky-100">
              <Crown className="w-4 h-4" aria-hidden="true" />
              <span>{t.plus.title}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {t.plus.priceTag}
            </h1>
            <p className="text-sm sm:text-base text-sky-100/95 leading-relaxed">
              {t.plus.subtitle}
            </p>
          </div>

          <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 p-4 min-w-[230px] space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-100">
              {lang === 'en' ? 'Current Status' : 'Trạng thái tài khoản'}
            </p>
            <p className="text-lg font-black">
              {paidPlusActive
                ? t.plus.activeBadge
                : trialPlusActive
                  ? lang === 'en'
                    ? 'DSPLUS Free Trial'
                    : 'Dùng thử DSPLUS'
                  : pendingReq
                    ? t.plus.pendingBadge
                    : t.plus.freeBadge}
            </p>
            {hasActivePlus && (
              <p className="text-xs text-sky-100">
                {t.plus.expiresLabel} {expiresText}
              </p>
            )}
            <p className="text-xs font-mono text-sky-100/90">
              {currentUserUid ? formatAtHandle(playerHandle) : lang === 'en' ? 'Guest' : 'Khách'}
            </p>
          </div>
        </div>

        {/* Benefits Grid */}
        <div className="p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
            {t.plus.benefitsTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {benefits.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className="rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start gap-3.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#0B63F6]/10 dark:bg-[#0B63F6]/20 text-[#0B63F6] dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{b.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {b.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Free vs PLUS Comparison */}
      <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
          {t.plus.compareTitle}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">
                  {lang === 'en' ? 'Feature' : 'Quyền lợi'}
                </th>
                <th className="py-2.5 px-3 text-center font-bold">{t.plus.freeCol}</th>
                <th className="py-2.5 pl-3 text-center font-extrabold text-[#0B63F6] dark:text-sky-400">
                  {t.plus.plusCol}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {comparisonRows.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 pr-4 text-slate-800 dark:text-slate-200 font-medium">
                    {row.label}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {row.free ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
                    )}
                  </td>
                  <td className="py-3 pl-3 text-center">
                    <CheckCircle2 className="w-4 h-4 text-[#0B63F6] dark:text-sky-400 mx-auto" aria-hidden="true" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Real @dsphu Verification Request — ZERO fake payment */}
      <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B63F6]/10 text-[#0B63F6] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              {t.plus.paymentTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {t.plus.paymentNote}
            </p>
          </div>
        </div>

        <ol className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 rounded-2xl p-4 list-decimal list-inside">
          <li>{t.plus.paymentStep1}</li>
          <li>{t.plus.paymentStep2}</li>
          <li>{t.plus.paymentStep3}</li>
        </ol>

        {!currentUserUid ? (
          <div className="rounded-2xl border border-dashed border-[#0B63F6]/40 bg-[#0B63F6]/[0.04] p-5 text-center space-y-3">
            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
              {t.plus.signInRequired}
            </p>
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="min-h-[42px] px-5 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <GoogleGIcon className="w-4 h-4 bg-white rounded-full p-0.5" />
              <span>{t.common.signInGoogle}</span>
            </button>
          </div>
        ) : paidPlusActive ? (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-4 flex items-center gap-3 text-emerald-800 dark:text-emerald-200 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              {t.plus.activeBadge} — {t.plus.expiresLabel} {expiresText}
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {trialPlusActive && (
              <div className="rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 p-3.5 flex items-center gap-2.5 text-sky-900 dark:text-sky-200 text-xs sm:text-sm font-semibold">
                <Sparkles className="w-4 h-4 shrink-0 text-[#0B63F6]" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? `You are enjoying your 30-day free DSPLUS new-account trial (valid until ${expiresText}). You can request a 3-month renewal below.`
                    : `Tài khoản mới của bạn đang được tặng gói Dùng thử DSPLUS miễn phí 1 tháng (hiệu lực đến ${expiresText}).`}
                </span>
              </div>
            )}
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t.plus.contactLabel} ({PLUS_PRICE_VND.toLocaleString('vi-VN')}đ / 3 tháng · {DEVELOPER_HANDLE})
            </label>
            <textarea
              value={contactNote}
              onChange={(e) => setContactNote(e.target.value)}
              maxLength={240}
              rows={2}
              placeholder={t.plus.contactPlaceholder}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
            />
            {errorMessage && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{errorMessage}</p>
            )}
            {statusMessage && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {statusMessage}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting || Boolean(pendingReq)}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] disabled:opacity-55 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>
                {submitting
                  ? t.plus.submitting
                  : pendingReq
                    ? t.plus.pendingBadge
                    : t.plus.submitRequest}
              </span>
            </button>
          </form>
        )}

        {/* Request History */}
        {myRequests.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {lang === 'en' ? 'Your Verification Requests' : 'Lịch sử yêu cầu xác nhận'}
            </p>
            {myRequests.slice(0, 5).map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">
                    {r.contactNote}
                  </p>
                  {r.adminNote && (
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {DEVELOPER_HANDLE}: {r.adminNote}
                    </p>
                  )}
                </div>
                <span
                  className={`font-bold shrink-0 px-2.5 py-1 rounded-md ${
                    r.status === 'approved'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                      : r.status === 'rejected'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                  }`}
                >
                  {r.status === 'approved'
                    ? lang === 'en'
                      ? 'Approved'
                      : 'Đã duyệt'
                    : r.status === 'rejected'
                      ? lang === 'en'
                        ? 'Rejected'
                        : 'Từ chối'
                      : lang === 'en'
                        ? 'Pending'
                        : 'Chờ duyệt'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Exclusive PLUS Previews */}
      <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Video className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {t.plus.previewsTitle}
          </h2>
        </div>

        {!hasActivePlus ? (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
            <Lock className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
              {t.plus.previewsLocked}
            </p>
          </div>
        ) : previews.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t.plus.previewsEmpty}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {previews.map((p) => {
              const safeLink = sanitizeSafeUrl(p.mediaUrl, '');
              return (
                <article
                  key={p.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#0B63F6] dark:text-sky-400">
                    <span>{p.kind}</span>
                    <span className="text-slate-400 font-mono">
                      {new Date(p.createdAtMs).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{p.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {p.summary}
                  </p>
                  {safeLink && (
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B63F6] dark:text-sky-400 hover:underline pt-1"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'en' ? 'Open preview' : 'Mở bản xem trước'}</span>
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Featured PLUS Members */}
      {featuredMembers.length > 0 && (
        <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {t.plus.spotlightTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.plus.spotlightSub}</p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            {featuredMembers.map((m) => (
              <div
                key={m.ownerId}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {formatAtHandle(m.displayName)}
                </span>
                {m.blackTick && <BlackTickBadge size="xs" />}
                {isBadgePlusActive(m) && <PlusBadge size="xs" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

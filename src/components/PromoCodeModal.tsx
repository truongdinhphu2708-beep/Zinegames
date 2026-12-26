import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Gift,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  isPromoExhausted,
  isPromoExpired,
  normalizePromoCode,
  redeemPromoCode,
  RedeemResult,
} from '../services/promoService';
import { PromoCodeRecord, RedeemedGiftRecord } from '../types';
import { playUiSound } from '../utils/soundEffects';
import { GoogleGIcon } from './GoogleGIcon';
import { getVoucherHeroValue } from './VoucherTicketCard';

interface PromoCodeModalProps {
  open: boolean;
  initialCode?: string;
  publicVouchers?: PromoCodeRecord[];
  googleUser: User | null;
  authBusy?: boolean;
  onGoogleSignIn: () => void;
  onClose: () => void;
  onRedeemed: (result: RedeemResult) => void;
  onEquipGift?: (gift: RedeemedGiftRecord) => void;
  embedded?: boolean;
}

const CONFETTI_COLORS = ['#8952E8', '#F97316', '#10B981', '#F59E0B', '#EC4899', '#0EA5E9'];

/** Lightweight CSS/SVG confetti burst mimicking Shopee / TikTok Shop claim celebration */
const ClaimBurst: React.FC<{ active: boolean }> = ({ active }) => {
  const prefersReduced = useReducedMotion();
  if (!active || prefersReduced) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-20"
    >
      {Array.from({ length: 18 }).map((_, i) => {
        const angle = (i / 18) * Math.PI * 2;
        const dist = 95 + (i % 3) * 42;
        const x = Math.cos(angle) * dist;
        const y = Math.sin(angle) * dist - 20;
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        return (
          <motion.span
            key={i}
            initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
            animate={{
              opacity: 0,
              x,
              y,
              scale: 1.1,
              rotate: (i % 2 === 0 ? 1 : -1) * 180,
            }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: (i % 4) * 0.03 }}
            className="absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-sm"
            style={{ backgroundColor: color }}
          />
        );
      })}
    </div>
  );
};

export const PromoCodeCardContent: React.FC<{
  initialCode?: string;
  publicVouchers?: PromoCodeRecord[];
  googleUser: User | null;
  authBusy?: boolean;
  onGoogleSignIn: () => void;
  onRedeemed: (result: RedeemResult) => void;
  onEquipGift?: (gift: RedeemedGiftRecord) => void;
  onClose?: () => void;
  compact?: boolean;
}> = ({
  initialCode = '',
  publicVouchers = [],
  googleUser,
  authBusy = false,
  onGoogleSignIn,
  onRedeemed,
  onEquipGift,
  onClose,
  compact = false,
}) => {
  const activeVouchers = publicVouchers.filter(
    (v) => v.active && !isPromoExpired(v) && !isPromoExhausted(v)
  );
  const [codeInput, setCodeInput] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RedeemResult | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (initialCode) {
      setCodeInput(normalizePromoCode(initialCode));
      setResult(null);
    }
  }, [initialCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setResult(null);

    if (!googleUser) {
      setResult({
        ok: false,
        errorKind: 'auth',
        message: 'Vui lòng đăng nhập tài khoản Google để nhận quà và lưu trữ vĩnh viễn.',
      });
      return;
    }

    const cleaned = normalizePromoCode(codeInput);
    if (!cleaned) {
      setResult({
        ok: false,
        errorKind: 'invalid_format',
        message: 'Vui lòng nhập mã code trước khi bấm áp dụng.',
      });
      return;
    }

    setBusy(true);
    const res = await redeemPromoCode(googleUser, cleaned);
    setBusy(false);
    setResult(res);

    if (res.ok) {
      playUiSound('remember');
      setBurstKey((k) => k + 1);
      onRedeemed(res);
    } else {
      playUiSound('forget');
    }
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[24px] bg-[#FFFFFF] ${
        compact ? 'p-5 sm:p-7 border border-[#EAE8ED]' : 'px-5 sm:px-10 py-10 sm:py-14'
      }`}
    >
      {/* Creative Market inspired playful pastel SVG coupon / scissors / price-tag artwork flanking the centered card */}
      {!compact && (
        <>
          {/* Soft pastel brush clouds */}
          <svg
            aria-hidden="true"
            viewBox="0 0 800 360"
            className="pointer-events-none hidden sm:block absolute inset-0 w-full h-full object-cover opacity-90"
            preserveAspectRatio="xMidYMid slice"
          >
            <ellipse cx="145" cy="95" rx="78" ry="22" fill="#FDE2DF" opacity="0.85" />
            <ellipse cx="470" cy="70" rx="95" ry="18" fill="#FEF0D7" opacity="0.85" />
            <ellipse cx="715" cy="115" rx="72" ry="26" fill="#FDE6D2" opacity="0.75" />
            <ellipse cx="220" cy="310" rx="88" ry="20" fill="#FBE4EC" opacity="0.7" />
          </svg>

          {/* Left coral perforated coupon ticket & pastel lavender scissors */}
          <svg
            aria-hidden="true"
            viewBox="0 0 180 180"
            className="pointer-events-none hidden md:block absolute left-3 lg:left-8 top-1/2 -translate-y-1/2 w-36 h-36 lg:w-44 lg:h-44"
          >
            <g transform="rotate(-6 90 85)">
              <rect x="18" y="42" width="128" height="72" rx="10" fill="#FF927B" />
              <circle cx="18" cy="78" r="10" fill="#FFFFFF" />
              <circle cx="146" cy="78" r="10" fill="#FFFFFF" />
              <line
                x1="108"
                y1="50"
                x2="108"
                y2="106"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeDasharray="7 7"
                strokeLinecap="round"
              />
              <text
                x="44"
                y="94"
                fill="#FFFFFF"
                fontSize="42"
                fontWeight="800"
                fontFamily="system-ui, sans-serif"
              >
                %
              </text>
            </g>
            <path d="M138 30 L146 18" stroke="#FFC4B5" strokeWidth="5" strokeLinecap="round" />
            <path d="M150 42 L164 38" stroke="#FFC4B5" strokeWidth="5" strokeLinecap="round" />
            {/* Lavender scissors */}
            <g transform="translate(88 86) rotate(12)">
              <line x1="22" y1="6" x2="10" y2="52" stroke="#D79CD4" strokeWidth="9" strokeLinecap="round" />
              <line x1="10" y1="6" x2="36" y2="48" stroke="#E6B2E3" strokeWidth="9" strokeLinecap="round" />
              <circle cx="8" cy="58" r="13" fill="none" stroke="#D79CD4" strokeWidth="8" />
              <circle cx="40" cy="54" r="13" fill="none" stroke="#E6B2E3" strokeWidth="8" />
            </g>
          </svg>

          {/* Right warm peach art frame + coral star price tag */}
          <svg
            aria-hidden="true"
            viewBox="0 0 180 180"
            className="pointer-events-none hidden md:block absolute right-3 lg:right-8 top-1/2 -translate-y-1/2 w-36 h-36 lg:w-44 lg:h-44"
          >
            <rect x="28" y="42" width="128" height="106" rx="14" fill="#FFC59A" />
            <circle cx="122" cy="78" r="16" fill="#FFE8D6" />
            <path d="M40 132 L78 88 L108 122 L124 106 L146 132 Z" fill="#FFE8D6" />
            <rect x="42" y="138" width="44" height="6" rx="3" fill="#FFF3E9" />
            <rect x="94" y="138" width="46" height="6" rx="3" fill="#FFF3E9" />
            {/* Hanging coral star tag */}
            <g transform="rotate(-18 52 64)">
              <path d="M36 42 L78 42 L92 64 L78 86 L36 86 Z" fill="#FF8C75" />
              <circle cx="78" cy="64" r="4" fill="#FFC59A" />
              <path
                d="M57 52 L60 60 L68 60 L61.5 65 L64 73 L57 68 L50 73 L52.5 65 L46 60 L54 60 Z"
                fill="#FFFFFF"
              />
            </g>
            <path
              d="M62 48 Q74 28 96 42"
              fill="none"
              stroke="#E29BD6"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
        </>
      )}

      {/* Close button for modal */}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ nhập mã"
          className="absolute right-4 top-4 z-30 w-10 h-10 rounded-full border border-[#EAE8ED] bg-[#FFFFFF]/90 hover:bg-[#F4F2FA] text-[#524F5A] hover:text-[#111111] inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className="relative z-10 max-w-[440px] mx-auto space-y-6">
        {/* Heading inspired by attached Creative Market screenshot */}
        <div className="text-center space-y-1.5">
          <h2 className="site-display text-[28px] sm:text-[34px] font-semibold text-[#1E2528] leading-[1.15] tracking-[-0.02em]">
            Đổi mã quà &amp; ưu đãi
          </h2>
          <p className="site-sm text-[#524F5A]">
            Nhập mã từ sự kiện Zì Nè Games để nhận Xu, vật phẩm hoặc quà trang trí hồ sơ.
          </p>
        </div>

        {/* Crisp centered white form box */}
        <div className="relative rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] shadow-[0_16px_42px_rgba(36,16,79,0.09)] p-5 sm:p-6 space-y-4">
          <ClaimBurst key={burstKey} active={Boolean(result?.ok)} />

          <form onSubmit={handleSubmit} className="space-y-3.5 relative z-10">
            <label
              htmlFor="zine-promo-input"
              className="block site-sm font-semibold text-[#1E2528]"
            >
              Nhập mã khuyến mãi hoặc quà tặng bên dưới:
            </label>
            <input
              id="zine-promo-input"
              type="text"
              autoComplete="off"
              maxLength={32}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="VD: TET2026 hoặc QUATANGZN"
              className="w-full min-h-[48px] px-4 rounded-lg border border-[#C6CBD2] focus:border-[#0E7B73] bg-[#FFFFFF] site-body font-semibold tracking-[0.06em] uppercase text-[#111111] placeholder:normal-case placeholder:font-normal placeholder:tracking-normal placeholder:text-[#868B94] focus:outline-none transition-colors"
            />

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={busy}
              className="voucher-shimmer w-full min-h-[48px] px-5 rounded-lg bg-[#0E7B73] hover:bg-[#0A615A] text-[#FFFFFF] site-body font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Đang quét &amp; kiểm tra mã...</span>
                </>
              ) : (
                <span>Áp dụng mã ngay</span>
              )}
            </motion.button>
          </form>

          {/* Direct voucher picker so users can select a code without leaving the modal */}
          {activeVouchers.length > 0 && (
            <div className="relative z-10 space-y-2 pt-2 border-t border-[#EAE8ED]">
              <p className="text-[12px] font-bold text-[#1E2528]">
                Chọn nhanh Voucher đang mở ({activeVouchers.length}):
              </p>
              <div className="max-h-[156px] overflow-y-auto space-y-1.5 pr-1">
                {activeVouchers.slice(0, 6).map((v) => {
                  const isSelected = normalizePromoCode(codeInput) === v.code;
                  const hero = getVoucherHeroValue(v);
                  return (
                    <button
                      key={v.code}
                      type="button"
                      onClick={() => {
                        setCodeInput(v.code);
                        setResult(null);
                      }}
                      className={`w-full rounded-xl border-2 border-dashed px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#0E7B73] bg-[#E8F6F4]'
                          : 'border-[#C6CBD2] bg-[#F8F7F4] hover:border-[#0E7B73]/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`px-2 py-1 rounded-md text-[11px] font-black tabular-nums shrink-0 text-white ${
                            v.type === 'gift' ? 'bg-[#7C3AED]' : 'bg-[#DC2626]'
                          }`}
                        >
                          {hero.big}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold text-[#111111] truncate">
                            {v.title}
                          </div>
                          <div className="font-mono text-[11px] font-semibold text-[#0E7B73] truncate inline-flex items-center gap-1">
                            <Tag className="w-3 h-3" aria-hidden="true" />
                            <span>{v.code}</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-[#0E7B73] shrink-0 whitespace-nowrap">
                        {isSelected ? 'Đã chọn' : 'Chọn'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Auto-scan validation feedback */}
          <AnimatePresence mode="wait">
            {result && (
              <motion.div
                key={result.ok ? 'ok' : `err-${result.errorKind}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className={`relative z-10 rounded-xl p-4 border space-y-2.5 ${
                  result.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {result.ok ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1 flex-1 min-w-0">
                    <p className="site-sm font-semibold leading-snug">{result.message}</p>
                    {result.ok && result.redemption && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 site-sm text-emerald-800">
                        {result.redemption.type === 'reward' ? (
                          <>
                            {result.redemption.rewardCoins > 0 && (
                              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                                <Coins className="w-4 h-4 text-amber-600" />+
                                {result.redemption.rewardCoins.toLocaleString('vi-VN')} Xu
                              </span>
                            )}
                            {result.redemption.rewardTruck > 0 && (
                              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                                <ShoppingBag className="w-4 h-4 text-sky-600" />+
                                {result.redemption.rewardTruck} Xe tải VN
                              </span>
                            )}
                            {result.redemption.rewardBanhTrang > 0 && (
                              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                                <ShoppingBag className="w-4 h-4 text-orange-600" />+
                                {result.redemption.rewardBanhTrang} Bánh tráng
                              </span>
                            )}
                          </>
                        ) : (
                          <div className="flex items-center gap-3 w-full">
                            {result.redemption.giftImage ? (
                              <img
                                src={result.redemption.giftImage}
                                alt={result.redemption.giftName || result.redemption.title}
                                className="w-12 h-12 rounded-xl object-cover border border-emerald-300 shrink-0"
                              />
                            ) : result.redemption.giftIcon &&
                              (result.redemption.giftIcon.startsWith('data:image/') ||
                                result.redemption.giftIcon.startsWith('http') ||
                                result.redemption.giftIcon.startsWith('/')) ? (
                              <img
                                src={result.redemption.giftIcon}
                                alt={result.redemption.giftName || result.redemption.title}
                                className="w-12 h-12 rounded-xl object-contain border border-emerald-300 bg-white p-1 shrink-0"
                              />
                            ) : (
                              <span className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0 text-xl">
                                {result.redemption.giftIcon || <Gift className="w-6 h-6" />}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-emerald-950 truncate">
                                {result.redemption.giftName || result.redemption.title}
                              </p>
                              {onEquipGift && (
                                <button
                                  type="button"
                                  onClick={() => onEquipGift(result.redemption!)}
                                  className="mt-1 inline-flex items-center gap-1 site-sm font-semibold text-[#0E7B73] hover:underline cursor-pointer"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>Gắn lên hồ sơ ngay</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {!result.ok && result.errorKind === 'auth' && (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={onGoogleSignIn}
                        className="mt-2 min-h-[38px] px-4 rounded-lg bg-[#FFFFFF] border border-[#111111]/20 text-[#111111] site-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <GoogleGIcon className="w-4 h-4 shrink-0" />
                        <span>{authBusy ? 'Đang kết nối...' : 'Đăng nhập Google'}</span>
                      </button>
                    )}
                  </div>
                </div>
                {result.ok && (
                  <span className="promo-stamp-pop pointer-events-none absolute -top-2 -right-1 px-2.5 py-0.5 rounded border-2 border-emerald-600 bg-emerald-50/95 text-[11px] font-bold tracking-wider uppercase text-emerald-700">
                    ĐÃ NHẬN
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle rules note inspired by screenshot */}
          <div className="relative z-10 site-sm text-[#5A6069] leading-relaxed">
            Mỗi mã được hệ thống tự động quét hạn dùng, số lượt phát và chống nhập trùng.{' '}
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className="text-[#0E7B73] font-semibold hover:underline cursor-pointer"
            >
              Xem thể lệ tại đây.
            </button>
            {showRules && (
              <ul className="mt-2.5 pl-4 space-y-1 list-disc text-[#524F5A]">
                <li>Code ưu đãi cộng trực tiếp Xu hoặc vật phẩm vào tài khoản Google.</li>
                <li>Code tặng quà mở khoá ảnh/biểu tượng để gắn lên hồ sơ và trang trí web.</li>
                <li>Nhập sai 5 lần liên tiếp sẽ tạm khoá kiểm tra 15 giây để bảo mật.</li>
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const PromoCodeModal: React.FC<PromoCodeModalProps> = ({
  open,
  initialCode,
  publicVouchers,
  googleUser,
  authBusy,
  onGoogleSignIn,
  onClose,
  onRedeemed,
  onEquipGift,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Đổi mã quà và ưu đãi"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111111]/55 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[820px] max-h-[92vh] overflow-y-auto rounded-[24px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <PromoCodeCardContent
              initialCode={initialCode}
              publicVouchers={publicVouchers}
              googleUser={googleUser}
              authBusy={authBusy}
              onGoogleSignIn={onGoogleSignIn}
              onRedeemed={onRedeemed}
              onEquipGift={onEquipGift}
              onClose={onClose}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

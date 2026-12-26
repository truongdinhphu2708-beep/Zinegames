import React, { useEffect, useState } from 'react';
import { Check, Clock, Copy, Gift, Infinity as InfinityIcon, Sparkles, Tag } from 'lucide-react';
import { PromoCodeRecord } from '../types';
import { isPromoExhausted, isPromoExpired } from '../services/promoService';

function isIconUrl(icon: string): boolean {
  return (
    icon.startsWith('data:image/') ||
    icon.startsWith('https://') ||
    icon.startsWith('http://') ||
    icon.startsWith('/')
  );
}

export function formatVoucherCountdown(expiresAtMs: number, nowMs: number): string {
  const diff = expiresAtMs - nowMs;
  if (diff <= 0) return 'Đã hết hạn';
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days}n ${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

/** Isolated 1-second timer so parent pages never re-render every tick */
export const VoucherCountdown: React.FC<{
  expiresAtMs: number;
  className?: string;
  showIcon?: boolean;
}> = React.memo(({ expiresAtMs, className = '', showIcon = true }) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!expiresAtMs || expiresAtMs <= 0) return;
    if (expiresAtMs <= Date.now()) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAtMs]);

  if (!expiresAtMs || expiresAtMs <= 0) {
    return (
      <span className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`}>
        <InfinityIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Vô thời hạn</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 tabular-nums whitespace-nowrap ${className}`}>
      {showIcon && <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />}
      <span>{formatVoucherCountdown(expiresAtMs, nowMs)}</span>
    </span>
  );
});
VoucherCountdown.displayName = 'VoucherCountdown';

export function getVoucherCornerTag(voucher: PromoCodeRecord): {
  label: string;
  className: string;
} {
  const expired = isPromoExpired(voucher);
  const exhausted = isPromoExhausted(voucher);
  if (expired) {
    return { label: 'Hết hạn', className: 'bg-slate-600 text-white' };
  }
  if (exhausted) {
    return { label: 'Hết lượt', className: 'bg-slate-600 text-white' };
  }
  if (voucher.maxUsesTotal > 0) {
    const remainingRatio = (voucher.maxUsesTotal - voucher.usedCount) / voucher.maxUsesTotal;
    if (remainingRatio <= 0.25) {
      return { label: 'Số lượng có hạn', className: 'bg-[#DC2626] text-white' };
    }
  }
  if (voucher.rewardCoins >= 500 || voucher.type === 'gift') {
    return { label: 'Nóng', className: 'bg-[#EA580C] text-white' };
  }
  if (voucher.maxUsesTotal === 0 && voucher.expiresAtMs === 0) {
    return { label: 'Dành riêng cho bạn', className: 'bg-[#24104F] text-white' };
  }
  return { label: 'Dành riêng cho bạn', className: 'bg-[#0E7B73] text-white' };
}

export function getVoucherHeroValue(voucher: PromoCodeRecord): {
  big: string;
  unit: string;
} {
  if (voucher.type === 'gift') {
    return { big: 'QUÀ', unit: 'TRANG TRÍ' };
  }
  if (voucher.rewardCoins >= 1000 && voucher.rewardCoins % 100 === 0) {
    const k = voucher.rewardCoins / 1000;
    return { big: `+${Number.isInteger(k) ? k : k.toFixed(1)}K`, unit: 'XU THƯỞNG' };
  }
  if (voucher.rewardCoins > 0) {
    return { big: `+${voucher.rewardCoins}`, unit: 'XU THƯỞNG' };
  }
  if (voucher.rewardTruck > 0) {
    return { big: `+${voucher.rewardTruck}`, unit: 'XE TẢI VN' };
  }
  if (voucher.rewardBanhTrang > 0) {
    return { big: `+${voucher.rewardBanhTrang}`, unit: 'BÁNH TRÁNG' };
  }
  return { big: 'ƯU ĐÃI', unit: 'MIỄN PHÍ' };
}

interface VoucherTicketCardProps {
  voucher: PromoCodeRecord;
  isCopied?: boolean;
  isSaved?: boolean;
  compact?: boolean;
  darkSurface?: boolean;
  preview?: boolean;
  onCopy?: (code: string) => void;
  onUse?: (code: string) => void;
  useLabel?: string;
}

export const VoucherTicketCard: React.FC<VoucherTicketCardProps> = React.memo(({
  voucher,
  isCopied = false,
  isSaved = false,
  compact = false,
  darkSurface = false,
  preview = false,
  onCopy,
  onUse,
  useLabel,
}) => {
  const isGift = voucher.type === 'gift';
  const expired = !preview && isPromoExpired(voucher);
  const exhausted = !preview && isPromoExhausted(voucher);
  const disabled = expired || exhausted;
  const isUnlimitedUses = voucher.maxUsesTotal === 0;
  const isHot = !disabled && (voucher.rewardCoins >= 500 || isGift);

  const pct = isUnlimitedUses
    ? 100
    : Math.min(100, Math.round((voucher.usedCount / Math.max(1, voucher.maxUsesTotal)) * 100));
  const remaining = isUnlimitedUses ? -1 : Math.max(0, voucher.maxUsesTotal - voucher.usedCount);

  const cornerTag = getVoucherCornerTag(voucher);
  const heroVal = getVoucherHeroValue(voucher);

  const stubBg = disabled
    ? 'bg-slate-500'
    : isGift
      ? 'bg-gradient-to-br from-[#6D28D9] via-[#8952E8] to-[#5B21B6]'
      : isHot
        ? 'bg-gradient-to-br from-[#DC2626] via-[#EA580C] to-[#B91C1C]'
        : 'bg-gradient-to-br from-[#0B665F] via-[#0E7B73] to-[#084C47]';

  const dashedColor = disabled
    ? 'border-slate-400/70'
    : isGift
      ? 'border-[#8952E8]/65'
      : isHot
        ? 'border-[#EA580C]/70'
        : 'border-[#0E7B73]/65';

  const notchColor = darkSurface ? 'bg-[#1B112E]' : 'bg-[#F8F7F4]';
  const barColor = disabled
    ? 'bg-slate-400'
    : isGift
      ? 'bg-[#8952E8]'
      : isHot
        ? 'bg-gradient-to-r from-[#EA580C] to-[#DC2626]'
        : 'bg-[#0E7B73]';

  const actionBtnBg = isGift
    ? 'bg-[#7C3AED] hover:bg-[#6D28D9]'
    : isHot
      ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
      : 'bg-[#0E7B73] hover:bg-[#095952]';

  return (
    <article
      className={`voucher-ticket-dashed relative rounded-2xl bg-[#FFFFFF] border-2 border-dashed ${dashedColor} overflow-visible flex transition-transform duration-150 ${
        disabled ? 'opacity-75 grayscale-[0.65]' : 'hover:-translate-y-0.5'
      } ${compact ? 'min-h-[118px]' : 'min-h-[156px]'}`}
    >
      {/* Corner Mini Tag */}
      <span
        className={`absolute -top-2.5 right-3 z-20 px-2.5 py-0.5 rounded-sm text-[10px] font-extrabold uppercase tracking-[0.06em] shadow-sm whitespace-nowrap ${cornerTag.className}`}
      >
        {cornerTag.label}
      </span>

      {/* Left Perforated Stub with oversized value callout */}
      <div
        className={`relative ${compact ? 'w-[96px] sm:w-[106px]' : 'w-[108px] sm:w-[126px]'} shrink-0 rounded-l-[14px] flex flex-col items-center justify-center gap-1 px-2 py-3 text-center text-[#FFFFFF] border-r-2 border-dashed border-white/60 ${stubBg}`}
      >
        {/* Inner clipped shimmer sheen so outer notches/tags never clip */}
        {!disabled && !compact && (
          <span
            aria-hidden="true"
            className="voucher-shimmer pointer-events-none absolute inset-0 rounded-l-[14px]"
          />
        )}
        {/* Top & Bottom Punch-out Semi-Circle Notches on the perforation line */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -right-[9px] -top-[9px] w-4 h-4 rounded-full ${notchColor} border-b-2 border-dashed ${dashedColor} z-10`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -right-[9px] -bottom-[9px] w-4 h-4 rounded-full ${notchColor} border-t-2 border-dashed ${dashedColor} z-10`}
        />

        {isGift && voucher.giftImage ? (
          <img
            src={voucher.giftImage}
            alt={voucher.giftName || voucher.title}
            className="w-11 h-11 rounded-xl object-cover bg-white/20 border border-white/50 shadow-sm"
          />
        ) : isGift && voucher.giftIcon ? (
          isIconUrl(voucher.giftIcon) ? (
            <img
              src={voucher.giftIcon}
              alt={voucher.giftName || voucher.title}
              className="w-10 h-10 rounded-lg object-contain bg-white/15 p-0.5"
            />
          ) : (
            <span className="text-[28px] leading-none drop-shadow">{voucher.giftIcon}</span>
          )
        ) : (
          <div className="space-y-0.5">
            <div
              className={`font-display font-black leading-none tracking-[-0.03em] tabular-nums drop-shadow-sm ${
                compact ? 'text-[22px] sm:text-[25px]' : 'text-[26px] sm:text-[31px]'
              }`}
            >
              {heroVal.big}
            </div>
            <div className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-white/95 leading-tight">
              {heroVal.unit}
            </div>
          </div>
        )}

        {isGift && (
          <span className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-white/95">
            Quà tặng
          </span>
        )}

        <div className="mt-0.5 px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-bold text-white/95">
          {expired ? (
            <span>Hết hạn</span>
          ) : (
            <VoucherCountdown expiresAtMs={voucher.expiresAtMs} />
          )}
        </div>
      </div>

      {/* Right Ticket Body */}
      <div
        className={`relative flex-1 ${compact ? 'p-3' : 'p-3.5 sm:p-4'} flex flex-col justify-between gap-2 min-w-0 bg-[#FFFFFF] rounded-r-[14px]`}
      >
        {/* Diagonal Expired / Exhausted Stamp */}
        {disabled && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 -rotate-12 z-20 px-3 py-1 rounded border-2 border-rose-700 bg-rose-50/92 text-rose-700 font-black text-[12px] tracking-[0.14em] uppercase shadow-sm"
          >
            {expired ? 'HẾT HẠN' : 'HẾT LƯỢT'}
          </span>
        )}

        <div className="space-y-1 min-w-0 pr-1">
          <div className="flex items-start gap-1.5">
            {isGift ? (
              <Gift className="w-3.5 h-3.5 text-[#7C3AED] shrink-0 mt-0.5" aria-hidden="true" />
            ) : isHot ? (
              <Sparkles className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Tag className="w-3.5 h-3.5 text-[#0E7B73] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <h3
              className={`font-bold text-[#111111] leading-snug line-clamp-1 ${
                compact ? 'text-[13px]' : 'site-body'
              }`}
            >
              {voucher.title || 'Mã ưu đãi DSPHU'}
            </h3>
          </div>
          <p className="text-[12px] text-[#524F5A] truncate font-medium">
            {isGift
              ? voucher.giftName || 'Vật phẩm trang trí hồ sơ'
              : `${voucher.rewardCoins.toLocaleString('vi-VN')} Xu${
                  voucher.rewardTruck > 0 ? ` + ${voucher.rewardTruck} Xe tải` : ''
                }${
                  voucher.rewardBanhTrang > 0
                    ? ` + ${voucher.rewardBanhTrang} Bánh tráng`
                    : ''
                }`}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="w-full h-2 rounded-full bg-[#EAE8ED] overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${barColor}`}
              style={{ width: `${Math.max(isUnlimitedUses ? 100 : 4, pct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#524F5A] tabular-nums gap-2">
            {isUnlimitedUses ? (
              <>
                <span className="inline-flex items-center gap-1 font-semibold text-[#0E7B73]">
                  <InfinityIcon className="w-3 h-3" aria-hidden="true" />
                  <span>Không giới hạn lượt</span>
                </span>
                <span className="text-[#6E687B] shrink-0">Đã dùng {voucher.usedCount}</span>
              </>
            ) : (
              <>
                <span>
                  Đã nhận {voucher.usedCount}/{voucher.maxUsesTotal}
                </span>
                <span className={`font-bold shrink-0 ${disabled ? 'text-rose-600' : 'text-[#111111]'}`}>
                  {expired ? 'Đã hết hạn' : exhausted ? 'Hết lượt' : `Còn ${remaining}`}
                </span>
              </>
            )}
          </div>
        </div>

        {/* One-tap Copy/Save + Use Buttons */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onCopy?.(voucher.code)}
            aria-label={`Sao chép và lưu mã ${voucher.code}`}
            className={`min-h-[36px] px-2.5 rounded-lg border border-dashed text-[11.5px] font-bold inline-flex items-center gap-1 transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap ${
              isCopied || isSaved
                ? 'border-[#0E7B73] bg-[#E8F6F4] text-[#0A615A] scale-[1.02]'
                : 'border-[#24104F]/35 hover:border-[#24104F] bg-[#F8F7F4] text-[#24104F]'
            }`}
          >
            {isCopied || isSaved ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#0E7B73] shrink-0" aria-hidden="true" />
                <span>{isCopied ? 'Đã lưu' : 'Đã lưu'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
                <span className="font-mono">{voucher.code || 'CODE2026'}</span>
              </>
            )}
          </button>

          {onUse && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onUse(voucher.code)}
              className={`flex-1 min-h-[36px] px-3 rounded-lg text-[12px] font-extrabold text-[#FFFFFF] transition-colors cursor-pointer whitespace-nowrap disabled:bg-slate-400 disabled:cursor-not-allowed ${actionBtnBg}`}
            >
              {expired ? 'Hết hạn' : exhausted ? 'Hết lượt' : useLabel || 'Dùng ngay'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
VoucherTicketCard.displayName = 'VoucherTicketCard';

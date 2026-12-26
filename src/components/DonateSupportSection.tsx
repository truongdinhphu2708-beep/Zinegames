import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Heart, QrCode, Sparkles, Wallet } from 'lucide-react';

export interface BankBinOption {
  bin: string;
  shortName: string;
  fullName: string;
}

export const VIETNAM_BANK_BINS: BankBinOption[] = [
  { bin: '', shortName: 'Chưa chọn ngân hàng (QR thông tin STK)', fullName: 'Mã QR chứa STK & Tên chủ tài khoản' },
  { bin: '970422', shortName: 'MB Bank', fullName: 'Ngân hàng TMCP Quân Đội (MB)' },
  { bin: '970436', shortName: 'Vietcombank', fullName: 'Ngân hàng TMCP Ngoại Thương (VCB)' },
  { bin: '970407', shortName: 'Techcombank', fullName: 'Ngân hàng TMCP Kỹ Thương (TCB)' },
  { bin: '970415', shortName: 'VietinBank', fullName: 'Ngân hàng TMCP Công Thương (CTG)' },
  { bin: '970418', shortName: 'BIDV', fullName: 'Ngân hàng TMCP Đầu Tư & Phát Triển' },
  { bin: '970405', shortName: 'Agribank', fullName: 'Ngân hàng Nông Nghiệp & PTNT' },
  { bin: '970416', shortName: 'ACB', fullName: 'Ngân hàng TMCP Á Châu' },
  { bin: '970432', shortName: 'VPBank', fullName: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  { bin: '970423', shortName: 'TPBank', fullName: 'Ngân hàng TMCP Tiên Phong' },
  { bin: '970403', shortName: 'Sacombank', fullName: 'Ngân hàng TMCP Sài Gòn Thương Tín' },
  { bin: '970441', shortName: 'VIB', fullName: 'Ngân hàng TMCP Quốc Tế' },
  { bin: '970437', shortName: 'HDBank', fullName: 'Ngân hàng TMCP Phát Triển TP.HCM' },
  { bin: '970448', shortName: 'OCB', fullName: 'Ngân hàng TMCP Phương Đông' },
  { bin: '970454', shortName: 'BVBank (Timo)', fullName: 'Ngân hàng TMCP Bản Việt' },
];

function tlv(tag: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${tag}${len}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildDonateQrPayload(params: {
  accountNumber: string;
  accountName: string;
  bankBin?: string;
  bankName?: string;
}): { payload: string; isVietQr: boolean } {
  const cleanStk = params.accountNumber.replace(/\s+/g, '').trim() || '0865893937';
  const cleanName = params.accountName.trim().toUpperCase() || 'NGUYEN NGOC SUONG';
  const cleanBin = (params.bankBin ?? '').replace(/\D+/g, '').trim();

  if (cleanBin.length >= 6) {
    const beneficiary = tlv('00', cleanBin) + tlv('01', cleanStk);
    const merchantAccount =
      tlv('00', 'A000000727') +
      tlv('01', beneficiary) +
      tlv('02', 'QRIBFTTA');
    const additional = tlv('08', 'UNG HO ZI NE GAMES');
    const body =
      tlv('00', '01') +
      tlv('01', '11') +
      tlv('38', merchantAccount) +
      tlv('53', '704') +
      tlv('58', 'VN') +
      tlv('62', additional) +
      '6304';
    return {
      payload: body + crc16Ccitt(body),
      isVietQr: true,
    };
  }

  const parts = [
    `STK: ${cleanStk}`,
    `CHU TK: ${cleanName}`,
    params.bankName?.trim() ? `NGAN HANG: ${params.bankName.trim()}` : null,
    'NOI DUNG: UNG HO ZI NE GAMES',
  ].filter(Boolean);

  return {
    payload: parts.join(' | '),
    isVietQr: false,
  };
}

interface DonateSupportSectionProps {
  isDark: boolean;
  accountNumber?: string;
  accountName?: string;
  bankBin?: string;
  bankName?: string;
  message?: string;
  compact?: boolean;
  sectionId?: string;
}

export const DonateSupportSection: React.FC<DonateSupportSectionProps> = ({
  isDark,
  accountNumber = '0865893937',
  accountName = 'NGUYEN NGOC SUONG',
  bankBin = '',
  bankName = '',
  message = 'Ủng hộ Zì Nè Games phát triển thêm nhiều tựa game Việt chất lượng!',
  compact = false,
  sectionId = 'donate-support-section',
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedStk, setCopiedStk] = useState(false);

  const cleanStk = accountNumber.trim() || '0865893937';
  const cleanName = accountName.trim().toUpperCase() || 'NGUYEN NGOC SUONG';
  const resolvedBankLabel = useMemo(() => {
    if (bankName.trim()) return bankName.trim();
    const found = VIETNAM_BANK_BINS.find((b) => b.bin && b.bin === bankBin.trim());
    return found ? found.shortName : '';
  }, [bankBin, bankName]);

  const qrSpec = useMemo(
    () =>
      buildDonateQrPayload({
        accountNumber: cleanStk,
        accountName: cleanName,
        bankBin,
        bankName: resolvedBankLabel,
      }),
    [cleanStk, cleanName, bankBin, resolvedBankLabel]
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrSpec.payload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#140808',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrSpec.payload]);

  const handleCopyStk = async () => {
    try {
      await navigator.clipboard.writeText(cleanStk);
      setCopiedStk(true);
      window.setTimeout(() => setCopiedStk(false), 2000);
    } catch {
      // Fallback copy
      const el = document.createElement('textarea');
      el.value = cleanStk;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedStk(true);
      window.setTimeout(() => setCopiedStk(false), 2000);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `qr-ung-ho-${cleanStk}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <section
      id={sectionId}
      className={`rounded-3xl border overflow-hidden transition-colors ${
        isDark
          ? 'bg-gradient-to-br from-[#230B0B] via-[#1B0909] to-[#2C1009] border-[#F6E27F]/25'
          : 'bg-gradient-to-br from-[#FFF9EC] via-white to-[#FFF3D6] border-[#B80D0D]/20 shadow-sm'
      }`}
    >
      <div className={compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'}>
        <div className="flex flex-col md:flex-row items-center gap-6">
          {/* Left: Donate info */}
          <div className="flex-1 min-w-0 w-full space-y-3.5 text-center md:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#B80D0D] text-[#FFFDF5] text-[11px] font-black uppercase tracking-wider shadow-sm">
              <Heart className="w-3.5 h-3.5 text-[#F6E27F] fill-[#F6E27F] badge-pulse-live" />
              <span>Ủng hộ Zì Nè Games</span>
            </div>

            <div>
              <h3
                className={`text-xl sm:text-2xl font-black tracking-tight ${
                  isDark ? 'text-[#F6E27F]' : 'text-[#8C0606]'
                }`}
              >
                Tiếp Lửa Đam Mê Game Việt
              </h3>
              <p
                className={`mt-1 text-xs sm:text-sm leading-relaxed ${
                  isDark ? 'text-amber-100/80' : 'text-slate-600'
                }`}
              >
                {message}
              </p>
            </div>

            {/* Bank account card */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 text-left ${
                isDark
                  ? 'bg-black/35 border-white/12'
                  : 'bg-white border-amber-200/80 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                    isDark ? 'text-amber-200/75' : 'text-slate-500'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5 text-[#F6E27F]" />
                  Số tài khoản (STK)
                </span>
                {resolvedBankLabel && (
                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                      isDark
                        ? 'bg-[#F6E27F]/15 text-[#F6E27F]'
                        : 'bg-red-50 text-[#B80D0D] border border-red-200'
                    }`}
                  >
                    {resolvedBankLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p
                  className={`font-mono text-2xl sm:text-3xl font-black tracking-wider tabular-nums select-all ${
                    isDark ? 'text-white' : 'text-[#B80D0D]'
                  }`}
                >
                  {cleanStk}
                </p>
                <button
                  type="button"
                  onClick={handleCopyStk}
                  className={`btn-portal btn-sheen btn-icon-nudge inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer ${
                    copiedStk
                      ? 'bg-emerald-600 text-white'
                      : isDark
                      ? 'bg-[#F6E27F] text-[#330808]'
                      : 'bg-[#B80D0D] text-white'
                  }`}
                >
                  {copiedStk ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 btn-icon" />
                      <span>Sao chép STK</span>
                    </>
                  )}
                </button>
              </div>

              <div
                className={`pt-2 border-t flex items-center justify-between gap-2 flex-wrap text-xs ${
                  isDark ? 'border-white/10 text-amber-100/85' : 'border-slate-100 text-slate-700'
                }`}
              >
                <span className="opacity-75">Chủ tài khoản:</span>
                <span className="font-black tracking-wide uppercase">{cleanName}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrDataUrl}
                className={`btn-portal btn-icon-nudge inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-40 ${
                  isDark
                    ? 'bg-white/8 hover:bg-white/15 border-white/15 text-amber-50'
                    : 'bg-white hover:bg-amber-50 border-slate-200 text-slate-800'
                }`}
              >
                <Download className="w-3.5 h-3.5 btn-icon" />
                <span>Tải mã QR (PNG)</span>
              </button>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                  isDark ? 'text-amber-200/70' : 'text-slate-500'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                {qrSpec.isVietQr ? 'Chuẩn VietQR ngân hàng' : 'Quét QR để xem & lưu STK'}
              </span>
            </div>
          </div>

          {/* Right: Crisp QR Card */}
          <div className="shrink-0 flex flex-col items-center">
            <div className="p-3 rounded-2xl bg-white border-2 border-[#F6E27F] shadow-xl">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Mã QR ủng hộ ${cleanName} - ${cleanStk}`}
                  className="w-40 h-40 sm:w-44 sm:h-44 object-contain block rounded-lg"
                />
              ) : (
                <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-lg bg-slate-100 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <QrCode className="w-8 h-8 animate-pulse" />
                  <span className="text-[11px] font-bold">Đang tạo QR...</span>
                </div>
              )}
              <div className="mt-2 pt-1.5 border-t border-slate-100 text-center">
                <p className="text-[10px] font-black tracking-wider text-[#B80D0D] uppercase truncate max-w-[176px]">
                  {cleanName}
                </p>
                <p className="text-[11px] font-mono font-bold text-slate-700 tabular-nums">
                  {cleanStk}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

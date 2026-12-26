import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck } from 'lucide-react';
import { getCookieConsent, saveCookieConsent } from '../utils/cookies';
import { useLanguage } from '../i18n/translations';

interface CookieConsentBannerProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  forceOpen = false,
  onClose,
}) => {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(forceOpen);

  useEffect(() => {
    if (forceOpen) {
      setVisible(true);
      return;
    }
    const choice = getCookieConsent();
    if (choice === 'pending') {
      const timer = window.setTimeout(() => setVisible(true), 600);
      return () => window.clearTimeout(timer);
    }
  }, [forceOpen]);

  if (!visible) return null;

  const handleChoose = (choice: 'all' | 'necessary') => {
    saveCookieConsent(choice);
    setVisible(false);
    onClose?.();
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={t.cookie.title}
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-[440px] z-[80] rounded-2xl bg-white/95 dark:bg-[#141720]/95 backdrop-blur-xl border border-[#CBD5E1] dark:border-white/15 shadow-[0_18px_48px_rgba(11,99,246,0.16)] p-5 space-y-3.5"
    >
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-[#0B63F6]/10 text-[#0B63F6] inline-flex items-center justify-center shrink-0">
          <Cookie className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="space-y-1 min-w-0">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-white leading-snug">
            {t.cookie.title}
          </h2>
          <p className="text-[13px] text-[#475569] dark:text-slate-300 leading-relaxed">
            {t.cookie.desc}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => handleChoose('all')}
          className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.cookie.acceptAll}</span>
        </button>
        <button
          type="button"
          onClick={() => handleChoose('necessary')}
          className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] dark:border-white/15 bg-white dark:bg-white/5 hover:bg-[#F1F5F9] dark:hover:bg-white/10 text-[#0F172A] dark:text-white text-[13px] font-semibold cursor-pointer transition-colors"
        >
          {t.cookie.necessaryOnly}
        </button>
      </div>
    </div>
  );
};

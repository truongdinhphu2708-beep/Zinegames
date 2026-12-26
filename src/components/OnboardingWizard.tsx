import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Gamepad2,
  Gift,
  Keyboard,
  Smartphone,
  Sparkles,
  TicketPercent,
  Trophy,
  X,
} from 'lucide-react';
import {
  OnboardingPreferences,
  OnboardingUserGroup,
  WEB_VERSION,
} from '../types';
import { VIETNAM_FLAG_ICON_SRC } from './VietnameseQuizModal';

interface OnboardingWizardProps {
  open: boolean;
  displayName: string;
  currentTheme?: 'light' | 'dark';
  initialPreferences?: OnboardingPreferences;
  isReplay?: boolean;
  vietnamVerified?: boolean;
  onPreviewTheme?: (theme: 'light' | 'dark') => void;
  onOpenPromoModal?: () => void;
  onOpenVietnamQuiz?: () => void;
  onComplete: (prefs: OnboardingPreferences) => void;
  onSkip: (prefs: OnboardingPreferences) => void;
  onClose?: () => void;
}

const TOTAL_STEPS = 4;

const GROUP_OPTIONS: {
  id: OnboardingUserGroup;
  title: string;
  desc: string;
}[] = [
  {
    id: 'casual_gamer',
    title: 'Người chơi giải trí',
    desc: 'Vào nhanh 5 phút mỗi ngày để thư giãn cùng 3 tựa game.',
  },
  {
    id: 'tet_lover',
    title: 'Yêu thích Tết Việt',
    desc: 'Mê không khí mùa xuân, nhạc Tết và bối cảnh Việt Nam.',
  },
  {
    id: 'speedrunner',
    title: 'Săn điểm kỷ lục',
    desc: 'Thích thử thách combo, né chướng ngại và leo bảng xếp hạng.',
  },
  {
    id: 'explorer',
    title: 'Khám phá & sưu tầm',
    desc: 'Săn mã quà tặng, gắn phụ kiện hồ sơ và đọc bách khoa DSPHU.',
  },
];

const GAME_GUIDES = [
  {
    title: 'Hứng Tết Việt',
    tag: 'Arcade · Phản xạ',
    goal: 'Di chuyển rổ hứng sao, lì xì và vật phẩm Tết để nối combo, né vật cản bất ngờ.',
    desktop: 'Phím ← / → hoặc A / D, hoặc kéo chuột.',
    mobile: 'Chạm và kéo trực tiếp trên màn hình cảm ứng.',
  },
  {
    title: 'Thuyền Xuyên Việt',
    tag: 'Đua thuyền · Vượt sông',
    goal: 'Điều khiển thuyền vượt chướng ngại vật dọc sông nước Việt Nam, ăn vật phẩm để đi xa hơn.',
    desktop: 'Kéo chuột trái/phải mượt mà trên màn hình.',
    mobile: 'Chạm và kéo ngang trực tiếp trên màn hình.',
  },
  {
    title: 'Vòng Quay Lì Xì',
    tag: 'Mini Game · Tết Việt',
    goal: 'Quay miễn phí mỗi ngày để nhận Xu, sưu tầm bao lì xì và danh hiệu Tết may mắn.',
    desktop: 'Nhấn nút Quay ngay và hoàn thành nhiệm vụ hằng ngày.',
    mobile: 'Chạm một lần để quay và nhận thưởng trực tiếp.',
  },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  open,
  displayName,
  initialPreferences,
  isReplay = false,
  vietnamVerified = false,
  onOpenPromoModal,
  onOpenVietnamQuiz,
  onComplete,
  onSkip,
  onClose,
}) => {
  const [step, setStep] = useState(0);
  const [userGroup, setUserGroup] = useState<OnboardingUserGroup>(
    initialPreferences?.userGroup ?? 'casual_gamer'
  );

  useEffect(() => {
    if (!open) return;
    setStep(0);
    if (initialPreferences?.userGroup) {
      setUserGroup(initialPreferences.userGroup);
    }
  }, [open, initialPreferences]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isReplay && onClose) {
          onClose();
        } else {
          handleSkip();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const buildPrefs = (skipped: boolean): OnboardingPreferences => ({
    completed: true,
    skipped,
    completedAtMs: Date.now(),
    referralSources: initialPreferences?.referralSources ?? [],
    purposes: initialPreferences?.purposes ?? [],
    interestedFeatures: initialPreferences?.interestedFeatures ?? ['3 trò chơi', 'Voucher quà'],
    preferredTheme: 'light',
    userGroup,
  });

  const handleFinish = () => {
    onComplete(buildPrefs(false));
  };

  const handleSkip = () => {
    onSkip(buildPrefs(true));
  };

  const greetingName = displayName && displayName !== '@khach' ? displayName : 'bạn mới';

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-guide-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[65] bg-[#14082E]/72 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-[860px] max-h-[92vh] rounded-[28px] bg-[#F8F7F4] border border-[#111111]/12 shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Top Editorial Header (Matches Zì Nè homepage) */}
              <div className="px-5 sm:px-8 py-4 bg-[#FFFFFF] border-b border-[#EAE8ED] flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[10px] bg-[#24104F] text-[#FFFFFF] inline-flex items-center justify-center font-bold shrink-0">
                    Z
                  </span>
                  <div className="min-w-0">
                    <div className="site-display text-[17px] font-bold text-[#111111] truncate">
                      Chào mừng tới Zì Nè Games
                    </div>
                    <div className="site-sm text-[#524F5A] tabular-nums">
                      Bảng hướng dẫn tài khoản mới · Bước {step + 1}/{TOTAL_STEPS} · {WEB_VERSION}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Đóng hướng dẫn"
                  onClick={isReplay && onClose ? onClose : handleSkip}
                  className="w-10 h-10 rounded-full border border-[#EAE8ED] bg-[#F8F7F4] hover:border-[#8952E8] text-[#111111] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Thin Step Progress Strip */}
              <div className="h-1 bg-[#EAE8ED] shrink-0">
                <motion.div
                  className="h-full bg-[#8952E8]"
                  animate={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>

              {/* Step Body */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6">
                <AnimatePresence mode="wait" initial={false}>
                  {step === 0 && (
                    <motion.div
                      key="guide-welcome"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.18 }}
                      className="editorial-grid-light rounded-2xl border border-[#111111]/10 p-5 sm:p-8 space-y-6"
                    >
                      <div className="space-y-3 max-w-[60ch]">
                        <div className="site-sm font-semibold uppercase tracking-[0.12em] text-[#8952E8]">
                          Xin chào, {greetingName}
                        </div>
                        <h2
                          id="welcome-guide-title"
                          className="site-display font-medium tracking-[-0.025em] leading-[1.06] text-[#111111] text-[clamp(1.85rem,4.5vw,3.1rem)]"
                        >
                          Chào mừng bạn gia nhập{' '}
                          <em className="italic text-[#8952E8]">Zì Nè Games.</em>
                        </h2>
                        <p className="site-body text-[#524F5A]">
                          Tài khoản của bạn đã sẵn sàng với 30 ngày dùng thử ZÌ NÈ PLUS miễn phí. Xem nhanh 3 bước dưới đây để chơi game mượt trên máy tính &amp; điện thoại, điểm danh nhận Xu và săn Voucher.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          {
                            icon: <Gamepad2 className="w-5 h-5 text-[#8952E8]" />,
                            title: '3 tựa game chính thức',
                            desc: 'Hứng Tết Việt, Thuyền Xuyên Việt và Vòng Quay Lì Xì.',
                          },
                          {
                            icon: <TicketPercent className="w-5 h-5 text-[#0E7B73]" />,
                            title: 'Mã quà & ưu đãi Xu',
                            desc: 'Điểm danh 7 ngày, làm nhiệm vụ hoặc nhập code nhận Xu và phụ kiện.',
                          },
                          {
                            icon: (
                              <img
                                src={VIETNAM_FLAG_ICON_SRC}
                                alt="Huy hiệu người Việt"
                                className="w-6 h-4 rounded-[3px] object-cover border border-[#DA251D]/30"
                              />
                            ),
                            title: 'Hồ sơ & Cộng đồng',
                            desc: 'Đổi tên + @user 7 ngày/lần, đăng bài chia sẻ và gắn cờ Việt Nam.',
                          },
                        ].map((card) => (
                          <div
                            key={card.title}
                            className="rounded-xl bg-[#FFFFFF] border border-[#EAE8ED] p-4 space-y-2"
                          >
                            <div className="h-6 flex items-center">{card.icon}</div>
                            <h3 className="site-sm font-bold text-[#111111]">{card.title}</h3>
                            <p className="site-sm text-[#524F5A] leading-relaxed">{card.desc}</p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {step === 1 && (
                    <motion.div
                      key="guide-controls"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-5"
                    >
                      <div className="space-y-1.5">
                        <div className="site-sm font-semibold uppercase tracking-[0.1em] text-[#8952E8]">
                          Cách chơi chi tiết
                        </div>
                        <h2
                          id="welcome-guide-title"
                          className="site-display text-[26px] sm:text-[32px] font-semibold text-[#111111] leading-tight"
                        >
                          Điều khiển 3 trò chơi trên máy tính &amp; di động
                        </h2>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {GAME_GUIDES.map((game) => (
                          <article
                            key={game.title}
                            className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-4 flex flex-col justify-between gap-4"
                          >
                            <div className="space-y-2">
                              <span className="site-sm font-medium text-[#8952E8]">{game.tag}</span>
                              <h3 className="site-display text-[20px] font-semibold text-[#111111]">
                                {game.title}
                              </h3>
                              <p className="site-sm text-[#524F5A] leading-relaxed">{game.goal}</p>
                            </div>
                            <div className="pt-3 border-t border-[#EAE8ED] space-y-2 site-sm">
                              <div className="flex items-start gap-2 text-[#111111]">
                                <Keyboard className="w-4 h-4 text-[#24104F] shrink-0 mt-0.5" />
                                <span>{game.desktop}</span>
                              </div>
                              <div className="flex items-start gap-2 text-[#524F5A]">
                                <Smartphone className="w-4 h-4 text-[#0E7B73] shrink-0 mt-0.5" />
                                <span>{game.mobile}</span>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>

                      <div className="rounded-xl bg-[#24104F] text-[#FFFFFF] px-4 py-3.5 flex items-start gap-3">
                        <Sparkles className="w-5 h-5 text-[#C6A6FF] shrink-0 mt-0.5" />
                        <p className="site-sm text-[#EAE8ED] leading-relaxed">
                          <strong className="text-[#FFFFFF]">Mẹo cho điện thoại Android:</strong> Các trò chơi tối ưu sẵn cho cảm ứng và tự động điều chỉnh chất lượng phù hợp để chạy mượt, tiết kiệm pin trên cả 4G.
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {step === 2 && (
                    <motion.div
                      key="guide-perks"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-5"
                    >
                      <div className="space-y-1.5">
                        <div className="site-sm font-semibold uppercase tracking-[0.1em] text-[#0E7B73]">
                          Quà tặng &amp; Huy hiệu
                        </div>
                        <h2
                          id="welcome-guide-title"
                          className="site-display text-[26px] sm:text-[32px] font-semibold text-[#111111] leading-tight"
                        >
                          Săn mã ưu đãi &amp; Xác minh người Việt Nam
                        </h2>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-2xl bg-[#FFFFFF] border border-[#0E7B73]/25 p-5 space-y-4 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <span className="w-11 h-11 rounded-xl bg-[#E8F6F4] text-[#0E7B73] inline-flex items-center justify-center">
                              <Gift className="w-5 h-5" />
                            </span>
                            <h3 className="site-body text-[18px] font-bold text-[#111111]">
                              Mã quà tặng &amp; Mã ưu đãi Xu
                            </h3>
                            <ul className="space-y-1.5 site-sm text-[#524F5A]">
                              <li>• Đăng nhập Google để nhận Xu, vật phẩm hỗ trợ và lưu quà.</li>
                              <li>• Code tặng quà có ảnh/icon riêng, gắn được lên hồ sơ và trang chủ.</li>
                              <li>• Mã công khai hiển thị ngay dưới trang chủ để bạn sao chép nhanh.</li>
                            </ul>
                          </div>
                          {onOpenPromoModal && (
                            <button
                              type="button"
                              onClick={() => {
                                onOpenPromoModal();
                              }}
                              className="min-h-[42px] px-4 rounded-xl bg-[#0E7B73] hover:bg-[#0B665F] text-[#FFFFFF] site-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                              <TicketPercent className="w-4 h-4" />
                              <span>Mở ô nhập mã ngay</span>
                            </button>
                          )}
                        </div>

                        <div className="rounded-2xl bg-[#FFFFFF] border border-[#DA251D]/25 p-5 space-y-4 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="w-14 h-10 rounded-lg overflow-hidden border border-[#DA251D]/30 shadow-sm">
                              <img
                                src={VIETNAM_FLAG_ICON_SRC}
                                alt="Huy hiệu người Việt Nam"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <h3 className="site-body text-[18px] font-bold text-[#111111]">
                              Xác minh người Việt Nam (vui nhộn)
                            </h3>
                            <ul className="space-y-1.5 site-sm text-[#524F5A]">
                              <li>• Trả lời các câu hỏi hài hước về đời sống và Tết Việt.</li>
                              <li>• Đúng 3 câu là nhận ngay huy hiệu lá cờ Việt Nam.</li>
                              <li>• Cờ hiển thị cạnh tên bạn trên trang chủ, menu và cài đặt.</li>
                            </ul>
                          </div>
                          {onOpenVietnamQuiz && (
                            <button
                              type="button"
                              onClick={() => onOpenVietnamQuiz()}
                              className={`min-h-[42px] px-4 rounded-xl site-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                                vietnamVerified
                                  ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#DA251D]/30 hover:bg-[#FEE2E2]'
                                  : 'bg-[#DA251D] hover:bg-[#B91C1C] text-[#FFFFFF]'
                              }`}
                            >
                              <Check className={`w-4 h-4 ${vietnamVerified ? 'block' : 'hidden'}`} />
                              <span>
                                {vietnamVerified ? 'Đã xác minh · Chơi lại cho vui' : 'Làm thử thách xác minh VN'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 3 && (
                    <motion.div
                      key="guide-group"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-5"
                    >
                      <div className="space-y-1.5">
                        <div className="site-sm font-semibold uppercase tracking-[0.1em] text-[#8952E8]">
                          Sẵn sàng bắt đầu
                        </div>
                        <h2
                          id="welcome-guide-title"
                          className="site-display text-[26px] sm:text-[32px] font-semibold text-[#111111] leading-tight"
                        >
                          Phong cách chơi nào hợp với bạn nhất?
                        </h2>
                        <p className="site-sm text-[#524F5A]">
                          Bạn luôn có thể mở lại hướng dẫn này bất cứ lúc nào từ menu, chân trang hoặc mục Cài đặt.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {GROUP_OPTIONS.map((opt) => {
                          const selected = userGroup === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setUserGroup(opt.id)}
                              className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
                                selected
                                  ? 'border-[#8952E8] bg-[#FFFFFF] ring-2 ring-[#8952E8]/20'
                                  : 'border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#8952E8]/45'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="site-body font-bold text-[#111111] flex items-center gap-2">
                                  {opt.id === 'speedrunner' ? (
                                    <Trophy className="w-4 h-4 text-[#8952E8]" />
                                  ) : (
                                    <Compass className="w-4 h-4 text-[#0E7B73]" />
                                  )}
                                  {opt.title}
                                </span>
                                {selected && (
                                  <span className="w-6 h-6 rounded-full bg-[#8952E8] text-[#FFFFFF] inline-flex items-center justify-center shrink-0">
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                )}
                              </div>
                              <p className="site-sm text-[#524F5A] leading-relaxed">{opt.desc}</p>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Sticky Footer Controls */}
              <div className="px-5 sm:px-8 py-4 bg-[#FFFFFF] border-t border-[#EAE8ED] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  {step > 0 ? (
                    <button
                      type="button"
                      onClick={() => setStep((s) => Math.max(0, s - 1))}
                      className="min-h-[44px] px-4 rounded-full border border-[#EAE8ED] hover:border-[#111111]/30 site-sm font-semibold text-[#111111] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Quay lại</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={isReplay && onClose ? onClose : handleSkip}
                      className="min-h-[44px] px-4 rounded-full site-sm font-medium text-[#524F5A] hover:text-[#111111] cursor-pointer transition-colors"
                    >
                      {isReplay ? 'Đóng' : 'Vào trang chủ ngay'}
                    </button>
                  )}
                </div>

                {/* Step Dots */}
                <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
                  {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      tabIndex={-1}
                      onClick={() => setStep(i)}
                      className={`h-2 rounded-full transition-[width,background-color] duration-200 cursor-pointer ${
                        i === step ? 'w-6 bg-[#8952E8]' : 'w-2 bg-[#D6D2DE]'
                      }`}
                    />
                  ))}
                </div>

                <div>
                  {step < TOTAL_STEPS - 1 ? (
                    <button
                      type="button"
                      onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
                      className="min-h-[44px] px-6 rounded-full bg-[#111111] hover:bg-[#24104F] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{step === 0 ? 'Xem hướng dẫn chi tiết' : 'Tiếp theo'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleFinish}
                      className="min-h-[44px] px-6 rounded-full bg-[#8952E8] hover:bg-[#7039D4] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Bắt đầu khám phá</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};

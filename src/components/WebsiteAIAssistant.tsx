import React, {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  Compass,
  Gamepad2,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { CatalogGame } from '../data/gameCatalog';
import { OnboardingPreferences, OnboardingUserGroup } from '../types';
import { useAdaptiveMotion } from '../utils/motionSystem';
import { playUiSound } from '../utils/soundEffects';
import { PortalGameId, PortalTab } from '../types';

type AssistantSuggestedTab = 'discover' | 'top' | 'profile' | 'settings';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedGameIds?: string[];
  suggestedTab?: AssistantSuggestedTab;
  isError?: boolean;
  retryPrompt?: string;
}

interface WebsiteAIAssistantProps {
  hidden?: boolean;
  catalogGames: CatalogGame[];
  onboarding?: OnboardingPreferences;
  playerStats: {
    displayName: string;
    gamesPlayed: number;
    bestScore: number;
    coins: number;
  };
  onLaunchGame: (playableId: PortalGameId) => void;
  onOpenGameDetail: (gameId: string) => void;
  onNavigateTab: (tab: PortalTab) => void;
  onOpenSettings: () => void;
}

const TAB_LABELS: Record<AssistantSuggestedTab, { label: string; icon: React.ReactNode }> = {
  discover: { label: 'Mở Khám Phá', icon: <Compass className="w-3.5 h-3.5" /> },
  top: { label: 'Xem Top Games', icon: <Trophy className="w-3.5 h-3.5" /> },
  profile: { label: 'Mở Hồ Sơ', icon: <User className="w-3.5 h-3.5" /> },
  settings: { label: 'Mở Cài Đặt', icon: <Settings className="w-3.5 h-3.5" /> },
};

const GROUP_GREETING_HINTS: Record<OnboardingUserGroup, string> = {
  casual_gamer: 'Mình có thể gợi ý vài tựa game nhẹ nhàng, dễ làm quen ngay trên web.',
  tet_lover: 'Mình sẵn sàng giới thiệu các game đậm chất Tết Việt và lễ hội truyền thống.',
  speedrunner: 'Sẵn sàng tư vấn mẹo giữ combo, tăng điểm cao và đua top bảng xếp hạng!',
  explorer: 'Cùng mình khám phá các tựa game cốt truyện và bối cảnh Việt Nam đặc sắc nhé.',
  creator: 'Cần tìm hiểu tính năng tuỳ biến hay các game sáng tạo, cứ hỏi mình nhé!',
};

export const WebsiteAIAssistant: React.FC<WebsiteAIAssistantProps> = ({
  hidden = false,
  catalogGames,
  onboarding,
  playerStats,
  onLaunchGame,
  onOpenGameDetail,
  onNavigateTab,
  onOpenSettings,
}) => {
  const motionProfile = useAdaptiveMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const visibleCatalog = useMemo(
    () => catalogGames.filter((g) => !g.hidden),
    [catalogGames]
  );

  const gameById = useMemo(() => {
    const map = new Map<string, CatalogGame>();
    visibleCatalog.forEach((g) => map.set(g.id, g));
    return map;
  }, [visibleCatalog]);

  const welcomeMessage = useMemo<ChatMessage>(() => {
    const greetingName = playerStats.displayName || 'bạn';
    const hint = onboarding?.userGroup
      ? GROUP_GREETING_HINTS[onboarding.userGroup]
      : 'Mình có thể gợi ý game hợp gu, dẫn bạn tới game chơi ngay trên trình duyệt hoặc mở nhanh các mục trên web.';
    return {
      id: 'welcome',
      role: 'assistant',
      text: `Chào ${greetingName}! Mình là trợ lý của Zì Nè Games. ${hint}`,
    };
  }, [onboarding?.userGroup, playerStats.displayName]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [welcomeMessage];
      }
      return prev;
    });
  }, [welcomeMessage]);

  const quickPrompts = useMemo(() => {
    const prompts: string[] = [];
    if (onboarding?.userGroup === 'tet_lover') {
      prompts.push('Gợi ý game không khí Tết hay nhất');
    } else if (onboarding?.userGroup === 'speedrunner') {
      prompts.push('Game nào phù hợp để cày điểm cao?');
    } else if (onboarding?.userGroup === 'explorer') {
      prompts.push('Game nào có cốt truyện khám phá Việt Nam?');
    } else {
      prompts.push('Gợi ý cho mình 1 game chơi ngay trên web');
    }
    prompts.push('Có những game nào đang nổi bật?');
    prompts.push('Hướng dẫn mở bảng xếp hạng và cài đặt');
    return prompts;
  }, [onboarding?.userGroup]);

  useEffect(() => {
    if (!isOpen) return;
    const raf = window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen, messages.length, sending]);

  useEffect(() => {
    if (hidden && isOpen) {
      setIsOpen(false);
    }
  }, [hidden, isOpen]);

  const toggleOpen = useCallback(() => {
    playUiSound(isOpen ? 'tap' : 'select');
    startTransition(() => {
      setIsOpen((prev) => !prev);
    });
  }, [isOpen]);

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || sending) return;

      playUiSound('tap');
      setInput('');

      const userMsg: ChatMessage = {
        id: `user_${Date.now()}`,
        role: 'user',
        text,
      };

      const compactHistory = messages
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg]);
      setSending(true);

      try {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: compactHistory,
            catalog: visibleCatalog.map((g) => ({
              id: g.id,
              title: g.title,
              genre: g.genre,
              playableId: g.playableId,
              shortDescription: g.shortDescription,
            })),
            playerContext: {
              displayName: playerStats.displayName,
              gamesPlayed: playerStats.gamesPlayed,
              bestScore: playerStats.bestScore,
              coins: playerStats.coins,
              onboarding: onboarding
                ? {
                    userGroup: onboarding.userGroup,
                    purposes: onboarding.purposes,
                    interestedFeatures: onboarding.interestedFeatures,
                  }
                : undefined,
            },
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          suggestedGameIds?: string[];
          suggestedTab?: AssistantSuggestedTab;
          error?: string;
        };

        if (!res.ok || !data.reply) {
          throw new Error(data.error || 'Không nhận được phản hồi từ trợ lý AI.');
        }

        const assistantMsg: ChatMessage = {
          id: `ai_${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          suggestedGameIds: Array.isArray(data.suggestedGameIds)
            ? data.suggestedGameIds.filter((id) => gameById.has(id))
            : [],
          suggestedTab: data.suggestedTab,
        };

        setMessages((prev) => [...prev, assistantMsg]);
        playUiSound('remember');
      } catch (error) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : 'Kết nối trợ lý AI thất bại. Vui lòng thử lại.';
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            text: message,
            isError: true,
            retryPrompt: text,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [gameById, messages, onboarding, playerStats, sending, visibleCatalog]
  );

  const handleTabAction = (tab: AssistantSuggestedTab) => {
    playUiSound('select');
    if (tab === 'settings') {
      onOpenSettings();
    } else {
      onNavigateTab(tab);
    }
    if (window.innerWidth < 768) {
      setIsOpen(false);
    }
  };

  if (hidden) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[68] pointer-events-none">
      {/* Floating Chat Window: fullscreen on mobile, floating card on desktop */}
      <AnimatePresence>
        {isOpen && (
          <motion.section
            key="assistant-panel"
            aria-label="Trợ lý AI Website Zì Nè Games"
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
            transition={motionProfile.assistantWindowTransition}
            className="pointer-events-auto fixed inset-0 md:inset-auto md:bottom-20 md:right-5 md:w-[395px] md:h-[545px] md:rounded-3xl bg-white/95 dark:bg-[#19102A]/95 backdrop-blur-xl border border-slate-200/80 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header synced with website palette & adaptive orb */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#FF3B30] via-[#FF5E3A] to-[#FF9500] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 shadow-sm ${
                    motionProfile.orbAnimationEnabled ? 'animate-assistant-orb' : ''
                  }`}
                >
                  <Bot className="w-5 h-5 text-white" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-sm sm:text-base font-extrabold truncate">
                      Trợ lý Zì Nè AI
                    </h2>
                    <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="text-[11px] text-white/90 truncate">
                    Gợi ý game & hỗ trợ điều hướng nhanh
                  </p>
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={motionProfile.buttonTap}
                whileHover={motionProfile.buttonHover}
                onClick={toggleOpen}
                aria-label="Đóng trợ lý AI"
                className="btn-tactile w-9 h-9 rounded-xl bg-black/20 hover:bg-black/30 flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>

            {/* Messages Area */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/70 dark:bg-[#120A20]/70"
            >
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const suggestedGames = (msg.suggestedGameIds ?? [])
                  .map((id) => gameById.get(id))
                  .filter((g): g is CatalogGame => Boolean(g));

                return (
                  <motion.div
                    key={msg.id}
                    initial={motionProfile.reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={motionProfile.cardTransition}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed shadow-sm ${
                        isUser
                          ? 'bg-gradient-to-br from-[#FF3B30] to-[#FF6B2B] text-white rounded-br-sm'
                          : msg.isError
                          ? 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-200 rounded-bl-sm'
                          : 'bg-white dark:bg-[#25183D] border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                      {msg.isError && msg.retryPrompt && (
                        <button
                          type="button"
                          onClick={() => sendPrompt(msg.retryPrompt!)}
                          className="btn-tactile mt-2 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Thử lại</span>
                        </button>
                      )}
                    </div>

                    {/* Interactive Game Suggestion Cards */}
                    {suggestedGames.length > 0 && (
                      <div className="mt-2 w-[92%] space-y-1.5">
                        {suggestedGames.map((game) => (
                          <div
                            key={game.id}
                            className="rounded-xl bg-white dark:bg-[#25183D] border border-slate-200 dark:border-white/10 p-2.5 flex items-center gap-2.5 shadow-sm"
                          >
                            <img
                              src={game.iconSrc || game.coverSrc}
                              alt={game.title}
                              className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-white/10"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {game.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {game.genre}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {game.playableId && (
                                <motion.button
                                  type="button"
                                  whileTap={motionProfile.buttonTap}
                                  onClick={() => {
                                    playUiSound('select');
                                    onLaunchGame(game.playableId!);
                                    if (window.innerWidth < 768) setIsOpen(false);
                                  }}
                                  className="btn-tactile px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#FF3B30] to-[#FF9500] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Chơi</span>
                                </motion.button>
                              )}
                              <motion.button
                                type="button"
                                whileTap={motionProfile.buttonTap}
                                onClick={() => {
                                  playUiSound('tap');
                                  onOpenGameDetail(game.id);
                                  if (window.innerWidth < 768) setIsOpen(false);
                                }}
                                className="btn-tactile px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-800 dark:text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Gamepad2 className="w-3 h-3" />
                                <span>Chi tiết</span>
                              </motion.button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Optional Navigation Action */}
                    {msg.suggestedTab && TAB_LABELS[msg.suggestedTab] && (
                      <motion.button
                        type="button"
                        whileTap={motionProfile.buttonTap}
                        onClick={() => handleTabAction(msg.suggestedTab!)}
                        className="btn-tactile mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-400/15 border border-amber-300/70 dark:border-amber-400/30 text-amber-800 dark:text-amber-300 text-[11px] font-bold cursor-pointer"
                      >
                        {TAB_LABELS[msg.suggestedTab].icon}
                        <span>{TAB_LABELS[msg.suggestedTab].label}</span>
                      </motion.button>
                    )}
                  </motion.div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1 py-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF3B30]" />
                  <span>Trợ lý đang suy nghĩ...</span>
                </div>
              )}
            </div>

            {/* Quick Suggested Prompts */}
            <div className="px-3.5 py-2 border-t border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1D1231] flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {quickPrompts.map((prompt) => (
                <motion.button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  whileTap={motionProfile.buttonTap}
                  onClick={() => sendPrompt(prompt)}
                  className="btn-tactile shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-amber-50 dark:hover:bg-amber-400/15 text-[11px] font-semibold text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </motion.button>
              ))}
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt(input);
              }}
              className="p-3 bg-white dark:bg-[#19102A] border-t border-slate-200 dark:border-white/10 flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                maxLength={800}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Hỏi gợi ý game, cách chơi..."
                className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-slate-100 dark:bg-[#120A20] border border-slate-200 dark:border-white/15 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FF3B30] dark:focus:ring-amber-400"
              />
              <motion.button
                type="submit"
                disabled={sending || !input.trim()}
                whileTap={motionProfile.buttonTap}
                aria-label="Gửi tin nhắn"
                className="btn-tactile w-10 h-10 rounded-xl bg-gradient-to-r from-[#FF3B30] to-[#FF9500] text-white flex items-center justify-center shrink-0 shadow-md cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
              </motion.button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Mascot Orb Launcher */}
      <AnimatePresence>
        {!isOpen && (
          <motion.div
            key="assistant-launcher"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={motionProfile.assistantWindowTransition}
            className="pointer-events-auto relative"
          >
            {motionProfile.orbAnimationEnabled && (
              <span
                aria-hidden="true"
                className="animate-assistant-glow absolute -inset-1.5 rounded-2xl bg-gradient-to-r from-[#FF3B30] to-[#FF9500] blur-md pointer-events-none"
              />
            )}
            <motion.button
              type="button"
              onClick={toggleOpen}
              whileTap={motionProfile.buttonTap}
              whileHover={motionProfile.buttonHover}
              aria-label="Mở Trợ lý AI Zì Nè"
              className={`btn-tactile relative flex items-center gap-2.5 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-gradient-to-r from-[#FF3B30] via-[#FF5E3A] to-[#FF9500] text-white shadow-xl border border-white/25 cursor-pointer ${
                motionProfile.orbAnimationEnabled ? 'animate-assistant-orb' : ''
              }`}
            >
              <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" aria-hidden="true" />
              </span>
              <span className="hidden sm:inline text-xs font-extrabold tracking-tight">
                Trợ lý AI
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

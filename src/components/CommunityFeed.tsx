import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Heart,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { CommunityPost, MemberBadge } from '../types';
import {
  createCommunityPost,
  deleteCommunityPost,
  fetchCommunityPosts,
  fetchMyLikedPostIds,
  toggleCommunityPostLike,
} from '../services/communityService';
import { compressImageFileToDataUrl } from '../utils/mediaLibrary';
import { isBadgePlusActive } from '../services/hubService';
import { formatAtHandle } from '../utils/handleUtils';
import { BlackTickBadge, PlusBadge } from './MembershipBadges';
import { GoogleGIcon } from './GoogleGIcon';
import { useLanguage } from '../i18n/translations';

interface CommunityFeedProps {
  firebaseUser: User | null;
  authorName: string;
  authorHandle: string;
  authorPhotoUrl?: string | null;
  isAdmin: boolean;
  authBusy?: boolean;
  publicMemberBadges?: MemberBadge[];
  onGoogleSignIn: () => void;
}

function formatRelativeTime(ms: number, lang: 'vi' | 'en'): string {
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return lang === 'en' ? 'Just now' : 'Vừa xong';
  if (mins < 60) return lang === 'en' ? `${mins}m ago` : `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'en' ? `${hrs}h ago` : `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return lang === 'en' ? `${days}d ago` : `${days} ngày trước`;
  return new Date(ms).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN');
}

export const CommunityFeed: React.FC<CommunityFeedProps> = ({
  firebaseUser,
  authorName,
  authorHandle,
  authorPhotoUrl,
  isAdmin,
  authBusy = false,
  publicMemberBadges = [],
  onGoogleSignIn,
}) => {
  const { lang } = useLanguage();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewLightboxSrc, setPreviewLightboxSrc] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const badgeByUid = useMemo(() => {
    const map: Record<string, MemberBadge> = {};
    publicMemberBadges.forEach((b) => {
      map[b.ownerId] = b;
    });
    return map;
  }, [publicMemberBadges]);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchCommunityPosts(30);
      setPosts(list);
      if (firebaseUser?.uid) {
        const likes = await fetchMyLikedPostIds(list, firebaseUser.uid);
        setLikedMap(likes);
      } else {
        setLikedMap({});
      }
    } catch {
      // Keep UI graceful if offline
    } finally {
      setLoading(false);
    }
  }, [firebaseUser?.uid]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDimension: 1200,
        maxDataUrlChars: 240_000,
      });
      setImageDataUrl(compressed.dataUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể xử lý ảnh. Vui lòng chọn ảnh PNG/JPG/WebP nhẹ hơn.'
      );
    } finally {
      setCompressing(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!content.trim() && !imageDataUrl) {
      setErrorMsg(
        lang === 'en'
          ? 'Please write something or attach an image.'
          : 'Hãy viết nội dung hoặc chọn ảnh để đăng bài.'
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await createCommunityPost({
        user: firebaseUser,
        authorName,
        authorHandle,
        authorPhotoUrl,
        content,
        imageDataUrl,
      });
      setPosts((prev) => [created, ...prev]);
      setContent('');
      setImageDataUrl('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể đăng bài lúc này. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (post: CommunityPost) => {
    if (!firebaseUser) {
      onGoogleSignIn();
      return;
    }
    if (busyPostId === post.id) return;
    const prevLiked = Boolean(likedMap[post.id]);
    const delta = prevLiked ? -1 : 1;

    setBusyPostId(post.id);
    setLikedMap((m) => ({ ...m, [post.id]: !prevLiked }));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id ? { ...p, likesCount: Math.max(0, p.likesCount + delta) } : p
      )
    );
    try {
      await toggleCommunityPostLike(post.id, firebaseUser.uid, prevLiked);
    } catch {
      // Revert on failure
      setLikedMap((m) => ({ ...m, [post.id]: prevLiked }));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, likesCount: Math.max(0, p.likesCount - delta) } : p
        )
      );
    } finally {
      setBusyPostId(null);
    }
  };

  const handleDelete = async (post: CommunityPost) => {
    if (!firebaseUser) return;
    const canDelete = isAdmin || post.ownerId === firebaseUser.uid;
    if (!canDelete || busyPostId === post.id) return;
    setBusyPostId(post.id);
    try {
      await deleteCommunityPost(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xoá bài viết.');
    } finally {
      setBusyPostId(null);
    }
  };

  const displaySelfName = authorName.trim() || formatAtHandle(authorHandle).replace(/^@+/, '');
  const displaySelfHandle = formatAtHandle(authorHandle, firebaseUser?.email);

  return (
    <section
      id="community"
      className="scroll-mt-[68px] py-9 sm:py-11 px-5 sm:px-8 bg-[#F8F7F4] dark:bg-[#121319] border-t border-[#111111]/10 dark:border-white/10"
    >
      <div className="max-w-[920px] mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 site-sm font-semibold uppercase tracking-[0.08em] text-[#0B63F6] dark:text-sky-400">
              <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'en' ? 'Community Feed' : 'Bảng tin cộng đồng'}</span>
            </div>
            <h2 className="site-display font-semibold tracking-[-0.02em] leading-[1.1] text-[#111111] dark:text-[#F5F5F7] text-[clamp(1.65rem,3vw,2.2rem)]">
              {lang === 'en' ? 'Share moments & screenshots' : 'Đăng bài viết & hình ảnh'}
            </h2>
          </div>
          <span className="text-xs font-medium text-[#524F5A] dark:text-[#B4B6C2]">
            {posts.length} {lang === 'en' ? 'posts' : 'bài viết'}
          </span>
        </div>

        {/* Facebook-style Post Composer */}
        <div className="rounded-3xl bg-[#FFFFFF] dark:bg-[#181A21] border border-[#111111]/12 dark:border-white/12 p-4 sm:p-5 shadow-sm">
          {firebaseUser ? (
            <form onSubmit={handlePublish} className="space-y-3.5">
              <div className="flex items-start gap-3">
                {authorPhotoUrl ? (
                  <img
                    src={authorPhotoUrl}
                    alt={displaySelfName}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-[#111111]/10 dark:border-white/15 shrink-0"
                  />
                ) : (
                  <span className="w-10 h-10 rounded-full bg-[#24104F] text-white font-bold text-sm inline-flex items-center justify-center shrink-0">
                    {displaySelfName.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-bold text-[#111111] dark:text-white">
                      {displaySelfName}
                    </span>
                    <span className="text-[#524F5A] dark:text-[#B4B6C2] font-mono">
                      {displaySelfHandle}
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={
                      lang === 'en'
                        ? `What's on your mind, ${displaySelfName}? Share your high scores or thoughts...`
                        : `${displaySelfName} ơi, bạn đang nghĩ gì thế? Chia sẻ thành tích hoặc khoảnh khắc chơi game...`
                    }
                    className="w-full rounded-2xl bg-[#F8F7F4] dark:bg-[#111319] border border-[#111111]/10 dark:border-white/10 focus:border-[#0B63F6] px-4 py-3 text-sm text-[#111111] dark:text-[#F5F5F7] placeholder:text-[#6E687B] focus:outline-none resize-y"
                  />
                </div>
              </div>

              {imageDataUrl && (
                <div className="relative rounded-2xl overflow-hidden border border-[#111111]/12 dark:border-white/15 bg-black/5">
                  <img
                    src={imageDataUrl}
                    alt="Ảnh đính kèm bài viết"
                    className="w-full max-h-[360px] object-contain mx-auto"
                  />
                  <button
                    type="button"
                    aria-label="Gỡ ảnh đã chọn"
                    onClick={() => setImageDataUrl('')}
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs font-medium text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#111111]/8 dark:border-white/10">
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handlePickImage(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={compressing || submitting}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#111111]/14 dark:border-white/15 bg-[#F8F7F4] dark:bg-[#1E2029] hover:border-[#0B63F6] text-xs font-semibold text-[#111111] dark:text-[#F5F5F7] inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {compressing ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#0B63F6]" />
                    ) : (
                      <ImagePlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span>
                      {compressing
                        ? 'Đang nén ảnh...'
                        : imageDataUrl
                          ? 'Đổi ảnh'
                          : lang === 'en'
                            ? 'Add Photo'
                            : 'Thêm ảnh'}
                    </span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting || compressing || (!content.trim() && !imageDataUrl)}
                  className="min-h-[42px] px-5 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {submitting
                      ? 'Đang đăng...'
                      : lang === 'en'
                        ? 'Post'
                        : 'Đăng bài'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-1">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#111111] dark:text-white">
                  {lang === 'en'
                    ? 'Sign in with Google to post status updates & photos'
                    : 'Đăng nhập Google để viết bài kèm ảnh lên cộng đồng'}
                </p>
                <p className="text-xs text-[#524F5A] dark:text-[#B4B6C2]">
                  {lang === 'en'
                    ? 'Share scores, memories, and react to other players.'
                    : 'Chia sẻ điểm cao, hình ảnh chơi game và thả tim cùng mọi người.'}
                </p>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={onGoogleSignIn}
                className="min-h-[42px] px-4 rounded-full bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/18 dark:border-white/18 hover:border-[#0B63F6] text-xs sm:text-sm font-semibold text-[#111111] dark:text-white inline-flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <GoogleGIcon className="w-4 h-4" />
                <span>{lang === 'en' ? 'Sign in with Google' : 'Đăng nhập Google'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Feed Stream */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="rounded-3xl bg-[#FFFFFF] dark:bg-[#181A21] border border-[#111111]/10 dark:border-white/10 p-5 space-y-3 animate-pulse"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
                  </div>
                </div>
                <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-3xl bg-[#FFFFFF] dark:bg-[#181A21] border border-dashed border-[#111111]/15 dark:border-white/15 p-8 text-center space-y-1.5">
            <p className="text-sm font-bold text-[#111111] dark:text-white">
              {lang === 'en' ? 'No posts yet' : 'Chưa có bài viết nào'}
            </p>
            <p className="text-xs text-[#524F5A] dark:text-[#B4B6C2]">
              {lang === 'en'
                ? 'Be the first to share a status or photo!'
                : 'Hãy là người đầu tiên chia sẻ bài viết hoặc ảnh khoảnh khắc chơi game!'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => {
              const memberBadge = badgeByUid[post.ownerId];
              const isLiked = Boolean(likedMap[post.id]);
              const isMine = Boolean(firebaseUser && post.ownerId === firebaseUser.uid);
              const canDelete = Boolean(firebaseUser && (isAdmin || isMine));
              const displayAuthorName = isMine && authorName ? authorName : post.authorName;
              const displayAuthorHandle =
                isMine && authorHandle ? formatAtHandle(authorHandle) : post.authorHandle;

              return (
                <article
                  key={post.id}
                  className="rounded-3xl bg-[#FFFFFF] dark:bg-[#181A21] border border-[#111111]/12 dark:border-white/12 overflow-hidden shadow-xs"
                >
                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {post.authorPhotoUrl ? (
                          <img
                            src={post.authorPhotoUrl}
                            alt={displayAuthorName}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover border border-[#111111]/10 dark:border-white/15 shrink-0"
                          />
                        ) : (
                          <span className="w-10 h-10 rounded-full bg-[#24104F] text-white font-bold text-sm inline-flex items-center justify-center shrink-0">
                            {displayAuthorName.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-[#111111] dark:text-white truncate">
                              {displayAuthorName}
                            </span>
                            {memberBadge?.blackTick && <BlackTickBadge size="xs" />}
                            {memberBadge && isBadgePlusActive(memberBadge) && (
                              <PlusBadge size="xs" />
                            )}
                            <span className="text-xs font-mono text-[#524F5A] dark:text-[#B4B6C2] truncate">
                              {displayAuthorHandle}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6E687B] dark:text-[#9CA3AF]">
                            {formatRelativeTime(post.createdAtMs, lang)}
                          </p>
                        </div>
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          disabled={busyPostId === post.id}
                          onClick={() => void handleDelete(post)}
                          aria-label="Xoá bài viết"
                          className="w-8 h-8 rounded-full text-[#6E687B] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center cursor-pointer transition-colors shrink-0 disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {post.content && (
                      <p className="text-sm leading-relaxed text-[#111111] dark:text-[#F5F5F7] whitespace-pre-line break-words">
                        {post.content}
                      </p>
                    )}
                  </div>

                  {post.imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewLightboxSrc(post.imageDataUrl)}
                      className="block w-full bg-black/5 dark:bg-black/30 border-y border-[#111111]/8 dark:border-white/10 cursor-zoom-in"
                    >
                      <img
                        src={post.imageDataUrl}
                        alt={`Ảnh từ ${post.authorName}`}
                        className="w-full max-h-[480px] object-contain mx-auto"
                      />
                    </button>
                  )}

                  <div className="px-4 sm:px-5 py-2.5 flex items-center justify-between border-t border-[#111111]/8 dark:border-white/8">
                    <button
                      type="button"
                      disabled={busyPostId === post.id}
                      onClick={() => void handleToggleLike(post)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        isLiked
                          ? 'bg-rose-50 dark:bg-rose-950/35 text-rose-600 dark:text-rose-400'
                          : 'text-[#524F5A] dark:text-[#B4B6C2] hover:bg-[#F8F7F4] dark:hover:bg-white/5'
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">
                        {post.likesCount > 0 ? post.likesCount : ''}{' '}
                        {lang === 'en' ? 'Like' : 'Thích'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox for attached post images */}
      {previewLightboxSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewLightboxSrc(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Đóng ảnh"
            onClick={() => setPreviewLightboxSrc(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewLightboxSrc}
            alt="Ảnh bài viết phóng to"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90dvh] rounded-xl object-contain"
          />
        </div>
      )}
    </section>
  );
};

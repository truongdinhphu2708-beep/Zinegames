import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CommunityPost } from '../types';
import { formatAtHandle, sanitizeHandleForFirestore, sanitizeSafeUrl } from '../utils/handleUtils';

const VALID_IMAGE_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function sanitizePostId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned.length >= 1 ? cleaned : `post_${Date.now()}`;
}

export async function fetchCommunityPosts(maxPosts = 30): Promise<CommunityPost[]> {
  const path = 'communityPosts';
  try {
    const q = query(
      collection(db, path),
      where('createdAtMs', '>=', 0),
      orderBy('createdAtMs', 'desc'),
      limit(Math.max(1, Math.min(50, maxPosts)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const imageDataUrl =
        typeof raw.imageDataUrl === 'string' &&
        raw.imageDataUrl.length <= 280_000 &&
        VALID_IMAGE_DATA_URL_REGEX.test(raw.imageDataUrl)
          ? raw.imageDataUrl
          : '';
      return {
        id: d.id,
        ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
        authorName:
          typeof raw.authorName === 'string' && raw.authorName.trim()
            ? raw.authorName.trim().slice(0, 60)
            : 'Người chơi',
        authorHandle:
          typeof raw.authorHandle === 'string' && raw.authorHandle.trim()
            ? formatAtHandle(raw.authorHandle)
            : '@nguoichoi',
        authorPhotoUrl: sanitizeSafeUrl(
          typeof raw.authorPhotoUrl === 'string' ? raw.authorPhotoUrl : '',
          ''
        ),
        content: typeof raw.content === 'string' ? raw.content.slice(0, 2000) : '',
        imageDataUrl,
        likesCount:
          typeof raw.likesCount === 'number' && Number.isFinite(raw.likesCount)
            ? Math.max(0, Math.floor(raw.likesCount))
            : 0,
        createdAtMs:
          typeof raw.createdAtMs === 'number' && Number.isFinite(raw.createdAtMs)
            ? Math.max(0, Math.floor(raw.createdAtMs))
            : Date.now(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchMyLikedPostIds(
  posts: CommunityPost[],
  userId: string
): Promise<Record<string, boolean>> {
  if (!userId || posts.length === 0) return {};
  const result: Record<string, boolean> = {};
  await Promise.all(
    posts.slice(0, 30).map(async (p) => {
      try {
        const snap = await getDoc(doc(db, 'communityPosts', p.id, 'likes', userId));
        if (snap.exists()) {
          result[p.id] = true;
        }
      } catch {
        // Non-blocking per-post like lookup
      }
    })
  );
  return result;
}

export async function createCommunityPost(input: {
  user: User;
  authorName: string;
  authorHandle: string;
  authorPhotoUrl?: string | null;
  content: string;
  imageDataUrl?: string;
}): Promise<CommunityPost> {
  const { user } = input;
  const cleanContent = input.content.trim().slice(0, 2000);
  const cleanImage =
    input.imageDataUrl &&
    input.imageDataUrl.length <= 280_000 &&
    VALID_IMAGE_DATA_URL_REGEX.test(input.imageDataUrl)
      ? input.imageDataUrl
      : '';

  if (cleanContent.length === 0 && cleanImage.length === 0) {
    throw new Error('Vui lòng nhập nội dung bài viết hoặc đính kèm hình ảnh.');
  }

  const safeHandle = sanitizeHandleForFirestore(input.authorHandle, user.email);
  const safeName =
    (input.authorName || user.displayName || safeHandle.replace(/^@+/, ''))
      .trim()
      .slice(0, 60) || 'Người chơi';
  const safePhotoUrl = sanitizeSafeUrl(input.authorPhotoUrl ?? user.photoURL ?? '', '');
  const id = sanitizePostId(`post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const createdAtMs = Date.now();
  const path = `communityPosts/${id}`;

  const payload = {
    id,
    ownerId: user.uid,
    authorName: safeName,
    authorHandle: safeHandle,
    authorPhotoUrl: safePhotoUrl,
    content: cleanContent,
    imageDataUrl: cleanImage,
    likesCount: 0,
    createdAtMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'communityPosts', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    id,
    ownerId: user.uid,
    authorName: safeName,
    authorHandle: safeHandle,
    authorPhotoUrl: safePhotoUrl,
    content: cleanContent,
    imageDataUrl: cleanImage,
    likesCount: 0,
    createdAtMs,
  };
}

export async function toggleCommunityPostLike(
  postId: string,
  userId: string,
  currentlyLiked: boolean
): Promise<boolean> {
  const safePostId = sanitizePostId(postId);
  const path = `communityPosts/${safePostId}/likes/${userId}`;
  const postRef = doc(db, 'communityPosts', safePostId);
  const likeRef = doc(db, 'communityPosts', safePostId, 'likes', userId);
  const batch = writeBatch(db);

  try {
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, {
        ownerId: userId,
        postId: safePostId,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const safePostId = sanitizePostId(postId);
  const path = `communityPosts/${safePostId}`;
  try {
    await deleteDoc(doc(db, 'communityPosts', safePostId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

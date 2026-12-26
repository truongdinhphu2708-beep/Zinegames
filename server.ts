import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FIREBASE_PROJECT_ID = 'gen-lang-client-0724222203';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const SPIN_SECRET =
  (process.env.SPIN_SECRET ?? '').trim() || crypto.randomBytes(32).toString('hex');
const EXTRA_SPIN_COST = 100;

export interface ServerWheelSlice {
  id: string;
  label: string;
  shortLabel: string;
  coins: number;
  weight: number;
  probabilityPct: number;
  color: string;
  textColor: string;
  tier: 'common' | 'uncommon' | 'rare' | 'jackpot';
}

const WHEEL_SLICES: readonly ServerWheelSlice[] = [
  {
    id: 'lixi_50',
    label: 'Lì xì 50 Xu',
    shortLabel: '50 Xu',
    coins: 50,
    weight: 240,
    probabilityPct: 24.0,
    color: '#991B1B',
    textColor: '#FEF3C7',
    tier: 'common',
  },
  {
    id: 'lixi_200',
    label: 'Lì xì 200 Xu',
    shortLabel: '200 Xu',
    coins: 200,
    weight: 200,
    probabilityPct: 20.0,
    color: '#FFFBEB',
    textColor: '#991B1B',
    tier: 'common',
  },
  {
    id: 'lixi_100',
    label: 'Lì xì 100 Xu',
    shortLabel: '100 Xu',
    coins: 100,
    weight: 260,
    probabilityPct: 26.0,
    color: '#DC2626',
    textColor: '#FEF9C3',
    tier: 'common',
  },
  {
    id: 'lixi_500',
    label: 'Phát Tài 500 Xu',
    shortLabel: '500 Xu',
    coins: 500,
    weight: 95,
    probabilityPct: 9.5,
    color: '#F59E0B',
    textColor: '#450A0A',
    tier: 'rare',
  },
  {
    id: 'lixi_300',
    label: 'Lì xì 300 Xu',
    shortLabel: '300 Xu',
    coins: 300,
    weight: 140,
    probabilityPct: 14.0,
    color: '#B91C1C',
    textColor: '#FEF3C7',
    tier: 'uncommon',
  },
  {
    id: 'lixi_800',
    label: 'Vạn Sự 800 Xu',
    shortLabel: '800 Xu',
    coins: 800,
    weight: 40,
    probabilityPct: 4.0,
    color: '#FEF3C7',
    textColor: '#991B1B',
    tier: 'rare',
  },
  {
    id: 'lixi_1200',
    label: 'Kim Bảo 1.200 Xu',
    shortLabel: '1.200 Xu',
    coins: 1200,
    weight: 20,
    probabilityPct: 2.0,
    color: '#7F1D1D',
    textColor: '#FDE047',
    tier: 'rare',
  },
  {
    id: 'lixi_2500',
    label: 'Đại Cát 2.500 Xu',
    shortLabel: '2.500 Xu',
    coins: 2500,
    weight: 5,
    probabilityPct: 0.5,
    color: '#FACC15',
    textColor: '#7F1D1D',
    tier: 'jackpot',
  },
];

const ENVELOPE_POOL_STANDARD: readonly { id: string; weight: number }[] = [
  { id: 'env_phuc', weight: 32 },
  { id: 'env_mai', weight: 28 },
  { id: 'env_dao', weight: 22 },
  { id: 'env_tai', weight: 11 },
  { id: 'env_rong', weight: 5 },
  { id: 'env_sen', weight: 2 },
];

const ENVELOPE_POOL_RARE: readonly { id: string; weight: number }[] = [
  { id: 'env_tai', weight: 45 },
  { id: 'env_rong', weight: 35 },
  { id: 'env_sen', weight: 20 },
];

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    return cachedCerts;
  }
  const json = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Math.min(21600, Math.max(300, Number(match[1]))) : 3600;
  cachedCerts = json;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlToBuffer(str: string): Buffer {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

async function verifyOptionalFirebaseUid(authHeader: string | undefined): Promise<string | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(base64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(base64UrlToBuffer(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
    };
    if (
      header.alg !== 'RS256' ||
      !header.kid ||
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp * 1000 <= Date.now()
    ) {
      return null;
    }
    const certs = await getGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const valid = verifier.verify(certPem, base64UrlToBuffer(parts[2]));
    return valid ? payload.sub : null;
  } catch {
    return null;
  }
}

function getVietnamTodayKey(): string {
  const vnTime = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = vnTime.getUTCFullYear();
  const m = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnTime.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function pickWeightedIndex(weights: readonly number[]): number {
  const total = weights.reduce((acc, w) => acc + w, 0);
  const roll = crypto.randomInt(0, total);
  let cursor = 0;
  for (let i = 0; i < weights.length; i += 1) {
    cursor += weights[i];
    if (roll < cursor) return i;
  }
  return 0;
}

function getClientIpHash(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  const ipRaw = Array.isArray(xff)
    ? xff[0]
    : typeof xff === 'string'
      ? xff.split(',')[0].trim()
      : req.socket.remoteAddress || 'unknown';
  return crypto.createHash('sha256').update(ipRaw).digest('hex').slice(0, 16);
}

const dailyFreeSpinByActor = new Map<string, string>();
const spinBurstTimestamps = new Map<string, number[]>();
const accountCreateTimestampsByIp = new Map<string, number[]>();

type SuggestedTab = 'discover' | 'top' | 'profile' | 'settings';

interface CatalogSummary {
  id: string;
  title: string;
  genre: string;
  playableId?: string;
  shortDescription: string;
}

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface PlayerContextSummary {
  displayName?: string;
  gamesPlayed?: number;
  bestScore?: number;
  coins?: number;
  onboarding?: {
    userGroup?: string;
    purposes?: string[];
    interestedFeatures?: string[];
  };
}

interface AssistantRequestBody {
  message?: unknown;
  history?: unknown;
  catalog?: unknown;
  playerContext?: unknown;
}

const VALID_TABS: readonly SuggestedTab[] = ['discover', 'top', 'profile', 'settings'];

function sanitizeCatalog(raw: unknown): CatalogSummary[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 30)
    .map((item): CatalogSummary | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 80) : '';
      const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
      if (!id || !title) return null;
      return {
        id,
        title,
        genre: typeof obj.genre === 'string' ? obj.genre.trim().slice(0, 40) : 'Game',
        playableId:
          typeof obj.playableId === 'string' && obj.playableId.trim()
            ? obj.playableId.trim().slice(0, 32)
            : undefined,
        shortDescription:
          typeof obj.shortDescription === 'string'
            ? obj.shortDescription.trim().slice(0, 200)
            : '',
      };
    })
    .filter((entry): entry is CatalogSummary => entry !== null);
}

function sanitizeHistory(raw: unknown): ChatHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-12)
    .map((item): ChatHistoryItem | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const role = obj.role === 'assistant' ? 'assistant' : obj.role === 'user' ? 'user' : null;
      const text = typeof obj.text === 'string' ? obj.text.trim().slice(0, 500) : '';
      if (!role || !text) return null;
      return { role, text };
    })
    .filter((entry): entry is ChatHistoryItem => entry !== null);
}

function sanitizePlayerContext(raw: unknown): PlayerContextSummary {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const onboardingRaw =
    obj.onboarding && typeof obj.onboarding === 'object'
      ? (obj.onboarding as Record<string, unknown>)
      : undefined;

  return {
    displayName:
      typeof obj.displayName === 'string' ? obj.displayName.trim().slice(0, 60) : undefined,
    gamesPlayed:
      typeof obj.gamesPlayed === 'number' && Number.isFinite(obj.gamesPlayed)
        ? Math.max(0, Math.floor(obj.gamesPlayed))
        : 0,
    bestScore:
      typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore)
        ? Math.max(0, Math.floor(obj.bestScore))
        : 0,
    coins:
      typeof obj.coins === 'number' && Number.isFinite(obj.coins)
        ? Math.max(0, Math.floor(obj.coins))
        : 0,
    onboarding: onboardingRaw
      ? {
          userGroup:
            typeof onboardingRaw.userGroup === 'string'
              ? onboardingRaw.userGroup.slice(0, 40)
              : undefined,
          purposes: Array.isArray(onboardingRaw.purposes)
            ? onboardingRaw.purposes
                .filter((x): x is string => typeof x === 'string')
                .slice(0, 6)
                .map((x) => x.slice(0, 60))
            : undefined,
          interestedFeatures: Array.isArray(onboardingRaw.interestedFeatures)
            ? onboardingRaw.interestedFeatures
                .filter((x): x is string => typeof x === 'string')
                .slice(0, 6)
                .map((x) => x.slice(0, 60))
            : undefined,
        }
      : undefined,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/lucky-wheel/config', (_req: Request, res: Response) => {
    res.json({
      extraSpinCost: EXTRA_SPIN_COST,
      todayKey: getVietnamTodayKey(),
      slices: WHEEL_SLICES,
      zeroLossGuarantee: true,
    });
  });

  app.post('/api/lucky-wheel/spin', async (req: Request, res: Response) => {
    const uid = await verifyOptionalFirebaseUid(req.headers.authorization);
    const ipHash = getClientIpHash(req);
    const actorKey = uid ? `uid:${uid}` : `ip:${ipHash}`;
    const todayKey = getVietnamTodayKey();
    const now = Date.now();

    const recentSpins = (spinBurstTimestamps.get(actorKey) ?? []).filter((ts) => now - ts < 30_000);
    recentSpins.push(now);
    spinBurstTimestamps.set(actorKey, recentSpins);

    if (recentSpins.length >= 18) {
      res.status(429).json({
        error: 'Thao tác quay quá nhanh. Vui lòng chờ 30 giây rồi thử lại.',
        spamFlagged: true,
      });
      return;
    }

    const body = (req.body ?? {}) as {
      clientCoins?: unknown;
      clientLastFreeDay?: unknown;
    };
    const clientCoins =
      typeof body.clientCoins === 'number' && Number.isFinite(body.clientCoins)
        ? Math.max(0, Math.floor(body.clientCoins))
        : 0;
    const clientLastFreeDay =
      typeof body.clientLastFreeDay === 'string' ? body.clientLastFreeDay.slice(0, 16) : '';

    const serverUsedFreeToday = dailyFreeSpinByActor.get(actorKey) === todayKey;
    const freeSpinAvailable = !serverUsedFreeToday && clientLastFreeDay !== todayKey;

    if (!freeSpinAvailable && clientCoins < EXTRA_SPIN_COST) {
      res.status(400).json({
        error: `Bạn cần tối thiểu ${EXTRA_SPIN_COST} Xu để quay thêm lượt hôm nay.`,
      });
      return;
    }

    const winnerIndex = pickWeightedIndex(WHEEL_SLICES.map((s) => s.weight));
    const slice = WHEEL_SLICES[winnerIndex];
    const coinsSpent = freeSpinAvailable ? 0 : EXTRA_SPIN_COST;
    const coinsWon = slice.coins;
    const coinsDelta = coinsWon - coinsSpent;

    if (freeSpinAvailable) {
      dailyFreeSpinByActor.set(actorKey, todayKey);
    }

    const envelopePool = coinsWon >= 500 ? ENVELOPE_POOL_RARE : ENVELOPE_POOL_STANDARD;
    const envIdx = pickWeightedIndex(envelopePool.map((e) => e.weight));
    const envelopeId = envelopePool[envIdx].id;

    const spinId = `spin_${now}_${crypto.randomBytes(4).toString('hex')}`;
    const signature = crypto
      .createHmac('sha256', SPIN_SECRET)
      .update(`${spinId}:${actorKey}:${slice.id}:${coinsWon}:${coinsSpent}:${todayKey}`)
      .digest('hex')
      .slice(0, 24);

    res.json({
      spinId,
      winnerIndex,
      sliceId: slice.id,
      sliceLabel: slice.label,
      tier: slice.tier,
      coinsWon,
      coinsSpent,
      coinsDelta,
      usedFreeSpin: freeSpinAvailable,
      todayKey,
      envelopeId,
      oddsTable: WHEEL_SLICES.map((s) => ({
        id: s.id,
        label: s.shortLabel,
        probabilityPct: s.probabilityPct,
      })),
      spamFlagged: recentSpins.length >= 12,
      verifiedUid: uid,
      spinSignature: signature,
    });
  });

  app.post('/api/security/report', async (req: Request, res: Response) => {
    const uid = await verifyOptionalFirebaseUid(req.headers.authorization);
    const ipHash = getClientIpHash(req);
    const now = Date.now();
    const body = (req.body ?? {}) as { eventType?: unknown };
    const eventType =
      body.eventType === 'spam_account' ||
      body.eventType === 'spam_code' ||
      body.eventType === 'spam_spin'
        ? body.eventType
        : 'spam_account';

    if (eventType === 'spam_account') {
      const timestamps = (accountCreateTimestampsByIp.get(ipHash) ?? []).filter(
        (ts) => now - ts < 10 * 60 * 1000
      );
      timestamps.push(now);
      accountCreateTimestampsByIp.set(ipHash, timestamps);
      const count = timestamps.length;
      res.json({
        spamDetected: count >= 3,
        recentCount: count,
        ipHash,
        verifiedUid: uid,
      });
      return;
    }

    res.json({
      spamDetected: true,
      ipHash,
      verifiedUid: uid,
    });
  });

  app.post('/api/assistant', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as AssistantRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message || message.length > 800) {
      res.status(400).json({
        error: 'Nội dung câu hỏi cần từ 1 đến 800 ký tự.',
      });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Trợ lý AI tạm thời chưa khả dụng do thiếu khóa dịch vụ.',
      });
      return;
    }

    const catalog = sanitizeCatalog(body.catalog);
    const history = sanitizeHistory(body.history);
    const playerContext = sanitizePlayerContext(body.playerContext);

    const catalogLines = catalog
      .map(
        (g) =>
          `- id="${g.id}" | tên="${g.title}" | thể loại="${g.genre}" | ${
            g.playableId ? `chơi ngay trên web (playableId=${g.playableId})` : 'xem chi tiết & tải'
          } | mô tả="${g.shortDescription}"`
      )
      .join('\n');

    const systemInstruction = [
      'Bạn là Trợ lý AI chính thức của cổng game Zì Nè Games (Việt Nam).',
      'Luôn trả lời bằng tiếng Việt tự nhiên, thân thiện, ngắn gọn (tối đa 3-4 câu), rõ ràng.',
      'CHỈ sử dụng danh sách game và dữ liệu người chơi được cung cấp bên dưới. Không bịa đặt số lượt chơi, điểm đánh giá, hay spoiler kết thúc game.',
      'Nếu người chơi hỏi gợi ý game, chọn 1 đến 3 game phù hợp nhất từ danh sách và điền chính xác id vào suggestedGameIds.',
      'Nếu người chơi muốn mở mục Top Games, Hồ sơ hoặc Cài đặt, điền suggestedTab tương ứng ("discover" | "top" | "profile" | "settings"). Nếu không cần chuyển tab thì bỏ trống.',
      '',
      'Danh sách game hiện có trên website:',
      catalogLines || '(Hiện chưa có game trong danh sách)',
      '',
      `Thông tin người chơi hiện tại: Tên=${playerContext.displayName || 'Khách'}, Số game đã chơi=${playerContext.gamesPlayed ?? 0}, Điểm cao nhất=${playerContext.bestScore ?? 0}, Xu=${playerContext.coins ?? 0}${
        playerContext.onboarding?.userGroup
          ? `, Nhóm người chơi=${playerContext.onboarding.userGroup}`
          : ''
      }${
        playerContext.onboarding?.interestedFeatures?.length
          ? `, Sở thích=${playerContext.onboarding.interestedFeatures.join(', ')}`
          : ''
      }.`,
    ].join('\n');

    const contents = [
      ...history.map((item) => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.text }],
      })),
      {
        role: 'user',
        parts: [{ text: message }],
      },
    ];

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Câu trả lời tiếng Việt ngắn gọn, thân thiện cho người chơi.',
              },
              suggestedGameIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Danh sách tối đa 3 id game có thật trong catalog được gợi ý.',
              },
              suggestedTab: {
                type: Type.STRING,
                description: 'Tab gợi ý điều hướng nếu phù hợp: discover, top, profile, hoặc settings.',
              },
            },
            required: ['reply', 'suggestedGameIds'],
          },
        },
      });

      const rawText = response.text?.trim() || '';
      const validIds = new Set(catalog.map((g) => g.id));

      let reply = 'Mình đã sẵn sàng hỗ trợ bạn khám phá các tựa game trên Zì Nè Games!';
      let suggestedGameIds: string[] = [];
      let suggestedTab: SuggestedTab | undefined;

      if (rawText) {
        try {
          const parsed = JSON.parse(rawText) as {
            reply?: unknown;
            suggestedGameIds?: unknown;
            suggestedTab?: unknown;
          };
          if (typeof parsed.reply === 'string' && parsed.reply.trim()) {
            reply = parsed.reply.trim();
          }
          if (Array.isArray(parsed.suggestedGameIds)) {
            suggestedGameIds = parsed.suggestedGameIds
              .filter((id): id is string => typeof id === 'string' && validIds.has(id))
              .slice(0, 3);
          }
          if (
            typeof parsed.suggestedTab === 'string' &&
            VALID_TABS.includes(parsed.suggestedTab as SuggestedTab)
          ) {
            suggestedTab = parsed.suggestedTab as SuggestedTab;
          }
        } catch {
          reply = rawText;
        }
      }

      res.json({
        reply,
        suggestedGameIds,
        suggestedTab,
      });
    } catch (error) {
      console.error('Assistant API error:', error);
      res.status(502).json({
        error: 'Trợ lý AI đang bận hoặc kết nối gián đoạn. Vui lòng thử lại sau.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Ứng dụng chưa được build.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Zì Nè Games server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

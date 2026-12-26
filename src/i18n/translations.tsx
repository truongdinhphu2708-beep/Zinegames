import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { LanguageCode } from '../types';
import { COOKIE_NAMES, getPreferenceValue, setPreferenceCookie } from '../utils/cookies';

export interface Translations {
  common: {
    home: string;
    playNow: string;
    back: string;
    backHome: string;
    close: string;
    save: string;
    saved: string;
    cancel: string;
    loading: string;
    search: string;
    all: string;
    copy: string;
    copied: string;
    signInGoogle: string;
    signOut: string;
    settings: string;
    admin: string;
    free: string;
    plus: string;
    locked: string;
    unlocked: string;
    unlockFor: string;
    notEnoughCoins: string;
    coins: string;
    liveActive: string;
    liveQuiet: string;
    dsphuInfo: string;
    language: string;
    vietnamese: string;
    english: string;
  };
  nav: {
    hub: string;
    games: string;
    plus: string;
    dsphu: string;
    vouchers: string;
    missions: string;
    newsBulletin: string;
    community: string;
    profile: string;
    guide: string;
  };
  hero: {
    voucherBannerTitle: string;
    voucherBannerSub: string;
    voucherCta: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    exploreHub: string;
    joinPlus: string;
  };
  bulletin: {
    heading: string;
    subheading: string;
    pinned: string;
    empty: string;
    categories: {
      news: string;
      event: string;
      update: string;
      plus_preview: string;
    };
  };
  checkIn: {
    title: string;
    subtitle: string;
    streakLabel: string;
    days: string;
    dayPrefix: string;
    claimToday: string;
    claimedToday: string;
    voucherHint: string;
    missionsTitle: string;
    missionsSubtitle: string;
    claimReward: string;
    claimed: string;
    inProgress: string;
  };
  hub: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    emptyCategory: string;
    emptyHint: string;
    playsLabel: string;
    developerLabel: string;
    unlockTitle: string;
    unlockConfirm: string;
    unlockDesc: string;
    unlockFreeNote: string;
    favorites: string;
  };
  plus: {
    title: string;
    subtitle: string;
    priceTag: string;
    activeBadge: string;
    freeBadge: string;
    pendingBadge: string;
    expiresLabel: string;
    benefitsTitle: string;
    benefits: {
      badgeTitle: string;
      badgeDesc: string;
      homeTitle: string;
      homeDesc: string;
      featureTitle: string;
      featureDesc: string;
      mediaTitle: string;
      mediaDesc: string;
    };
    compareTitle: string;
    freeCol: string;
    plusCol: string;
    paymentTitle: string;
    paymentNote: string;
    paymentStep1: string;
    paymentStep2: string;
    paymentStep3: string;
    contactLabel: string;
    contactPlaceholder: string;
    submitRequest: string;
    submitting: string;
    requestSubmitted: string;
    signInRequired: string;
    previewsTitle: string;
    previewsLocked: string;
    previewsEmpty: string;
    spotlightTitle: string;
    spotlightSub: string;
  };
  dsphu: {
    title: string;
    role: string;
    publisher: string;
    introHeading: string;
    introBody: string;
    projectsHeading: string;
    gamesHeading: string;
    videosHeading: string;
    changelogHeading: string;
    creditsHeading: string;
    contactHeading: string;
  };
  cookie: {
    title: string;
    desc: string;
    acceptAll: string;
    necessaryOnly: string;
    manage: string;
    savedNote: string;
  };
  luckyWheel: {
    title: string;
    subtitle: string;
    freeSpinToday: string;
    spinCost: string;
    spinBtn: string;
    spinning: string;
    wonTitle: string;
    tryAgain: string;
    historyTitle: string;
    emptyHistory: string;
    soundOn: string;
    soundOff: string;
    exit: string;
    needCoins: string;
    claimHint: string;
  };
}

const VI: Translations = {
  common: {
    home: 'Trang chủ',
    playNow: 'Chơi ngay',
    back: 'Quay lại',
    backHome: 'Về trang chủ',
    close: 'Đóng',
    save: 'Lưu',
    saved: 'Đã lưu',
    cancel: 'Huỷ',
    loading: 'Đang tải...',
    search: 'Tìm kiếm',
    all: 'Tất cả',
    copy: 'Sao chép',
    copied: 'Đã lưu',
    signInGoogle: 'Đăng nhập Google',
    signOut: 'Đăng xuất',
    settings: 'Hồ sơ & Cài đặt',
    admin: 'Quản trị',
    free: 'Miễn phí',
    plus: 'PLUS',
    locked: 'Đã khoá',
    unlocked: 'Đã mở khoá',
    unlockFor: 'Mở khoá với',
    notEnoughCoins: 'Cần thêm Xu để mở khoá',
    coins: 'Xu',
    liveActive: 'Trực tiếp · Đang hoạt động',
    liveQuiet: 'Trực tiếp · Sẵn sàng đón khách',
    dsphuInfo: 'Thông Tin DSPHU',
    language: 'Ngôn ngữ',
    vietnamese: 'Tiếng Việt',
    english: 'English (100%)',
  },
  nav: {
    hub: 'Game Hub',
    games: 'Trò chơi',
    plus: 'ZÌ NÈ PLUS',
    dsphu: 'Thông Tin DSPHU',
    vouchers: 'Voucher',
    missions: 'Điểm danh & Nhiệm vụ',
    newsBulletin: 'Điểm danh & Bản tin',
    community: 'Cộng đồng',
    profile: 'Hồ sơ',
    guide: 'Hướng dẫn',
  },
  hero: {
    voucherBannerTitle: 'Kho Voucher & Mã Quà Tặng Đang Mở',
    voucherBannerSub: 'Nhận ngay Xu miễn phí, vật phẩm hỗ trợ và quà trang trí hồ sơ.',
    voucherCta: 'Nhận Voucher ngay',
    eyebrow: 'ZÌ NÈ GAMES · CỔNG GAME EDITORIAL',
    title: 'Cập Nhật Thông Tin Về DSPHU và Games',
    subtitle: 'Trải nghiệm các tựa game Việt tối ưu tốc độ trên máy tính và điện thoại.',
    exploreHub: 'Khám phá Game Hub',
    joinPlus: 'Tìm hiểu ZÌ NÈ PLUS',
  },
  bulletin: {
    heading: 'Bản tin từ Quản trị viên',
    subheading: 'Thông báo sự kiện, bản cập nhật và tin mới nhất từ DSPHU.',
    pinned: 'Ghim',
    empty: 'Chưa có thông báo mới nào từ quản trị viên.',
    categories: {
      news: 'Tin tức',
      event: 'Sự kiện',
      update: 'Cập nhật',
      plus_preview: 'Xem trước PLUS',
    },
  },
  checkIn: {
    title: 'Đăng nhập 7 ngày nhận quà & Voucher',
    subtitle: 'Điểm danh mỗi ngày để nhận Xu cày đồ, mở khoá game và gợi ý mã ưu đãi.',
    streakLabel: 'Chuỗi điểm danh',
    days: 'ngày',
    dayPrefix: 'Ngày',
    claimToday: 'Nhận quà hôm nay',
    claimedToday: 'Đã điểm danh hôm nay',
    voucherHint: 'Gợi ý mở khoá Voucher tại mục ưu đãi khi đạt mốc Ngày 7!',
    missionsTitle: 'Nhiệm vụ & Cày Xu',
    missionsSubtitle: 'Hoàn thành nhiệm vụ thật từ lượt chơi để nhận Xu mở khoá game (10.000 Xu/game).',
    claimReward: 'Nhận Xu',
    claimed: 'Đã nhận',
    inProgress: 'Đang làm',
  },
  hub: {
    title: 'Zì Nè Game Hub',
    subtitle: 'Chọn nhanh theo danh mục, lưu game yêu thích và mở khoá trọn bộ bằng Xu cày được.',
    searchPlaceholder: 'Tìm tên trò chơi, nhà phát triển...',
    emptyCategory: 'Chưa có trò chơi trong danh mục này.',
    emptyHint: 'Thử chuyển sang "Tất cả" hoặc tìm kiếm từ khoá khác.',
    playsLabel: 'lượt chơi',
    developerLabel: 'Phát triển:',
    unlockTitle: 'Mở khoá trò chơi',
    unlockConfirm: 'Xác nhận mở khoá',
    unlockDesc: 'Mở khoá vĩnh viễn trò chơi này trên tài khoản của bạn bằng Xu cày từ nhiệm vụ & mini-game.',
    unlockFreeNote: 'Quản trị viên hoặc tài khoản đã mở khoá có thể chơi không giới hạn.',
    favorites: 'Yêu thích',
  },
  plus: {
    title: 'ZÌ NÈ GAMES PLUS',
    subtitle: 'Gói thành viên ủng hộ dự án game Việt độc lập — minh bạch và xác thực thủ công bởi @dsphu.',
    priceTag: '5.000đ / 3 tháng',
    activeBadge: 'Đang kích hoạt PLUS',
    freeBadge: 'Tài khoản Free',
    pendingBadge: 'Đang chờ @dsphu xác nhận',
    expiresLabel: 'Hiệu lực đến:',
    benefitsTitle: 'Đặc quyền thành viên PLUS',
    benefits: {
      badgeTitle: 'Huy hiệu PLUS riêng biệt',
      badgeDesc: 'Hiển thị nổi bật cạnh tên trên hồ sơ cá nhân và bảng xếp hạng toàn cầu.',
      homeTitle: 'Xuất hiện trên trang chủ',
      homeDesc: 'Ghi danh trong khu vực Thành viên PLUS nổi bật tại trang chủ Zì Nè Games.',
      featureTitle: 'Xem trước tính năng mới',
      featureDesc: 'Truy cập sớm ghi chú bản dựng thử nghiệm và tính năng sắp ra mắt.',
      mediaTitle: 'Xem trước video & live mới',
      mediaDesc: 'Nhận link hậu trường, video demo và lịch phát sóng mới nhất từ DSPHU.',
    },
    compareTitle: 'So sánh gói thành viên',
    freeCol: 'Free',
    plusCol: 'PLUS (5k/3 tháng)',
    paymentTitle: 'Kích hoạt chính thức qua @dsphu',
    paymentNote: 'Hệ thống KHÔNG tự ý mô phỏng thanh toán thành công. Quyền lợi PLUS chỉ được mở sau khi quản trị viên @dsphu xác nhận giao dịch thực tế.',
    paymentStep1: 'Đăng nhập Google để định danh tài khoản cần kích hoạt.',
    paymentStep2: 'Liên hệ hoặc gửi ủng hộ 5.000đ / 3 tháng trực tiếp cho @dsphu kèm mã @handle của bạn.',
    paymentStep3: 'Gửi yêu cầu xác nhận bên dưới. Sau khi @dsphu duyệt, huy hiệu & đặc quyền sẽ tự mở.',
    contactLabel: 'Nội dung đối chiếu / @handle liên hệ với @dsphu',
    contactPlaceholder: 'VD: Đã nhắn Zalo/FB lúc 19:30 hoặc nội dung chuyển khoản...',
    submitRequest: 'Gửi yêu cầu xác nhận PLUS',
    submitting: 'Đang gửi yêu cầu...',
    requestSubmitted: 'Đã gửi yêu cầu chờ @dsphu kiểm tra và kích hoạt thủ công.',
    signInRequired: 'Vui lòng đăng nhập Google trước khi gửi yêu cầu kích hoạt PLUS.',
    previewsTitle: 'Khu vực xem trước dành riêng cho PLUS',
    previewsLocked: 'Chỉ tài khoản đã được @dsphu xác thực PLUS mới mở được nội dung xem trước.',
    previewsEmpty: 'Chưa có bản xem trước nào được đăng. Quản trị viên sẽ cập nhật sớm!',
    spotlightTitle: 'Thành viên PLUS nổi bật',
    spotlightSub: 'Cảm ơn những người bạn đã đồng hành cùng Zì Nè Games.',
  },
  dsphu: {
    title: 'DSPHU',
    role: 'Developer: Trương Đình Phú (DSPHU)',
    publisher: 'Publisher: DSPHU, ZI NÉ GAMES',
    introHeading: 'Giới thiệu thương hiệu',
    introBody: 'DSPHU là xưởng phát triển trò chơi độc lập do Trương Đình Phú sáng lập, tập trung vào trải nghiệm web nhẹ nhàng, giàu bản sắc Việt Nam và mượt mà trên cả điện thoại lẫn máy tính.',
    projectsHeading: 'Dự án tiêu biểu',
    gamesHeading: 'Danh sách trò chơi chính thức',
    videosHeading: 'Video & Kênh YouTube',
    changelogHeading: 'Nhật ký cập nhật',
    creditsHeading: 'Credits & Thực hiện',
    contactHeading: 'Thông tin liên hệ',
  },
  cookie: {
    title: 'Cài đặt Cookies & Quyền riêng tư',
    desc: 'Zì Nè Games sử dụng cookies thật để ghi nhớ ngôn ngữ, giao diện sáng/tối và tuỳ chọn trải nghiệm của bạn. Chúng tôi không tự xoá tài khoản người dùng.',
    acceptAll: 'Chấp nhận tất cả',
    necessaryOnly: 'Chỉ cookies cần thiết',
    manage: 'Đã hiểu',
    savedNote: 'Bạn có thể thay đổi bất cứ lúc nào trong Hồ sơ & Cài đặt.',
  },
  luckyWheel: {
    title: 'Vòng Quay Lì Xì',
    subtitle: 'Quay may mắn chủ đề Tết Việt Nam — mỗi ngày 1 lượt miễn phí!',
    freeSpinToday: 'Lượt miễn phí hôm nay: 1',
    spinCost: 'Phí quay thêm: 100 Xu / lượt',
    spinBtn: 'QUAY NGAY',
    spinning: 'Đang quay...',
    wonTitle: 'Chúc mừng bạn nhận được',
    tryAgain: 'Chúc bạn may mắn lần sau!',
    historyTitle: 'Lịch sử quay gần đây',
    emptyHistory: 'Chưa có lượt quay nào trong phiên này.',
    soundOn: 'Âm thanh: Bật',
    soundOff: 'Âm thanh: Tắt',
    exit: 'Thoát',
    needCoins: 'Bạn cần ít nhất 100 Xu để quay thêm.',
    claimHint: 'Xu thưởng đã được cộng trực tiếp vào ví của bạn.',
  },
};

const EN: Translations = {
  common: {
    home: 'Home',
    playNow: 'Play Now',
    back: 'Back',
    backHome: 'Back to Home',
    close: 'Close',
    save: 'Save',
    saved: 'Saved',
    cancel: 'Cancel',
    loading: 'Loading...',
    search: 'Search',
    all: 'All',
    copy: 'Copy',
    copied: 'Saved',
    signInGoogle: 'Sign in with Google',
    signOut: 'Sign Out',
    settings: 'Profile & Settings',
    admin: 'Admin',
    free: 'Free',
    plus: 'PLUS',
    locked: 'Locked',
    unlocked: 'Unlocked',
    unlockFor: 'Unlock for',
    notEnoughCoins: 'Need more coins to unlock',
    coins: 'Coins',
    liveActive: 'Live · Active Now',
    liveQuiet: 'Live · Ready for Visitors',
    dsphuInfo: 'DSPHU Info',
    language: 'Language',
    vietnamese: 'Tiếng Việt',
    english: 'English (100%)',
  },
  nav: {
    hub: 'Game Hub',
    games: 'Games',
    plus: 'ZÌ NÈ PLUS',
    dsphu: 'DSPHU Info',
    vouchers: 'Vouchers',
    missions: 'Check-in & Quests',
    newsBulletin: 'Check-in & News',
    community: 'Community',
    profile: 'Profile',
    guide: 'Guide',
  },
  hero: {
    voucherBannerTitle: 'Active Vouchers & Gift Codes Are Live',
    voucherBannerSub: 'Claim free coins, in-game boosts, and exclusive profile badges right now.',
    voucherCta: 'Claim Vouchers',
    eyebrow: 'ZÌ NÈ GAMES · EDITORIAL GAME HUB',
    title: 'Latest Updates About DSPHU and Games',
    subtitle: 'Play fast, Vietnamese-inspired indie browser games seamlessly on desktop and mobile.',
    exploreHub: 'Explore Game Hub',
    joinPlus: 'Explore ZÌ NÈ PLUS',
  },
  bulletin: {
    heading: 'Admin Bulletins',
    subheading: 'Official events, patch notes, and announcements from DSPHU.',
    pinned: 'Pinned',
    empty: 'No announcements posted yet.',
    categories: {
      news: 'News',
      event: 'Event',
      update: 'Update',
      plus_preview: 'PLUS Preview',
    },
  },
  checkIn: {
    title: '7-Day Login Rewards & Vouchers',
    subtitle: 'Check in daily for bonus coins, support items, and voucher hints.',
    streakLabel: 'Login streak',
    days: 'days',
    dayPrefix: 'Day',
    claimToday: 'Claim Today',
    claimedToday: 'Checked in Today',
    voucherHint: 'Reach Day 7 to unlock a bonus voucher reminder!',
    missionsTitle: 'Missions & Coin Quests',
    missionsSubtitle: 'Complete real gameplay quests to earn coins and unlock games (10,000 coins each).',
    claimReward: 'Claim',
    claimed: 'Claimed',
    inProgress: 'In progress',
  },
  hub: {
    title: 'Zì Nè Game Hub',
    subtitle: 'Browse by category, save favorites, and unlock extra games with earned coins.',
    searchPlaceholder: 'Search games or developer...',
    emptyCategory: 'No games in this category yet.',
    emptyHint: 'Switch to "All" or try a different search keyword.',
    playsLabel: 'plays',
    developerLabel: 'Developer:',
    unlockTitle: 'Unlock Game',
    unlockConfirm: 'Confirm Unlock',
    unlockDesc: 'Permanently unlock this game on your account using coins earned from quests & games.',
    unlockFreeNote: 'Admins and unlocked accounts can play anytime without limits.',
    favorites: 'Favorites',
  },
  plus: {
    title: 'ZÌ NÈ GAMES PLUS',
    subtitle: 'Support independent Vietnamese web games — transparent and manually verified by @dsphu.',
    priceTag: '5,000đ / 3 months',
    activeBadge: 'PLUS Active',
    freeBadge: 'Free Account',
    pendingBadge: 'Pending @dsphu Verification',
    expiresLabel: 'Valid until:',
    benefitsTitle: 'PLUS Member Benefits',
    benefits: {
      badgeTitle: 'Exclusive PLUS Badge',
      badgeDesc: 'Displayed next to your handle on your profile and the global leaderboard.',
      homeTitle: 'Home Page Spotlight',
      homeDesc: 'Featured in the official PLUS Members showcase on the home page.',
      featureTitle: 'Early Feature Previews',
      featureDesc: 'Get early access to test build notes and upcoming features.',
      mediaTitle: 'Early Video & Live Previews',
      mediaDesc: 'Receive behind-the-scenes clips, demos, and stream schedules from DSPHU.',
    },
    compareTitle: 'Membership Comparison',
    freeCol: 'Free',
    plusCol: 'PLUS (5k/3 mo)',
    paymentTitle: 'Verified Activation via @dsphu',
    paymentNote: 'This app NEVER fakes a successful payment. PLUS is activated only after @dsphu verifies a real membership transaction.',
    paymentStep1: 'Sign in with Google to link your account.',
    paymentStep2: 'Send 5,000đ / 3 months directly to @dsphu with your @handle reference.',
    paymentStep3: 'Submit a verification request below. Once @dsphu approves, your badge unlocks automatically.',
    contactLabel: 'Verification note / @handle used with @dsphu',
    contactPlaceholder: 'e.g. Sent message at 7:30 PM or transfer note...',
    submitRequest: 'Submit PLUS Verification Request',
    submitting: 'Submitting...',
    requestSubmitted: 'Request submitted! Waiting for manual verification by @dsphu.',
    signInRequired: 'Please sign in with Google before requesting PLUS activation.',
    previewsTitle: 'Exclusive PLUS Previews',
    previewsLocked: 'Only verified PLUS accounts approved by @dsphu can access these previews.',
    previewsEmpty: 'No preview drops published yet. Stay tuned!',
    spotlightTitle: 'Featured PLUS Members',
    spotlightSub: 'Thank you for supporting Zì Nè Games.',
  },
  dsphu: {
    title: 'DSPHU',
    role: 'Developer: Trương Đình Phú (DSPHU)',
    publisher: 'Publisher: DSPHU, ZI NÉ GAMES',
    introHeading: 'About the Brand',
    introBody: 'DSPHU is an indie web game studio founded by Trương Đình Phú, crafting lightweight, culturally rooted Vietnamese browser games built for both desktop and mobile.',
    projectsHeading: 'Featured Projects',
    gamesHeading: 'Official Games',
    videosHeading: 'Videos & YouTube',
    changelogHeading: 'Update Changelog',
    creditsHeading: 'Credits',
    contactHeading: 'Contact',
  },
  cookie: {
    title: 'Cookies & Privacy Preferences',
    desc: 'Zì Nè Games uses real browser cookies to remember your language, theme, and session preferences. User accounts are never automatically deleted.',
    acceptAll: 'Accept All',
    necessaryOnly: 'Essential Only',
    manage: 'Got it',
    savedNote: 'You can update your preference anytime in Profile & Settings.',
  },
  luckyWheel: {
    title: 'Lucky Envelope Wheel',
    subtitle: 'Vietnamese Tết-themed prize wheel — 1 free spin every day!',
    freeSpinToday: 'Free spin today: 1',
    spinCost: 'Extra spin: 100 Coins / spin',
    spinBtn: 'SPIN NOW',
    spinning: 'Spinning...',
    wonTitle: 'Congratulations! You won',
    tryAgain: 'Better luck next spin!',
    historyTitle: 'Recent Spins',
    emptyHistory: 'No spins yet this session.',
    soundOn: 'Sound: On',
    soundOff: 'Sound: Off',
    exit: 'Exit',
    needCoins: 'You need at least 100 Coins for another spin.',
    claimHint: 'Reward coins have been added directly to your wallet.',
  },
};

interface LanguageContextValue {
  lang: LanguageCode;
  t: Translations;
  setLang: (next: LanguageCode) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'vi',
  t: VI,
  setLang: () => {},
  toggleLang: () => {},
});

export const LanguageProvider: React.FC<{
  children: React.ReactNode;
  onLanguageChange?: (next: LanguageCode) => void;
}> = ({ children, onLanguageChange }) => {
  const [lang, setLangState] = useState<LanguageCode>(() => {
    const saved = getPreferenceValue(COOKIE_NAMES.language, 'vi');
    return saved === 'en' ? 'en' : 'vi';
  });

  const setLang = useCallback(
    (next: LanguageCode) => {
      setLangState(next);
      setPreferenceCookie(COOKIE_NAMES.language, next);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
      }
      onLanguageChange?.(next);
    },
    [onLanguageChange]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === 'vi' ? 'en' : 'vi');
  }, [lang, setLang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      t: lang === 'en' ? EN : VI,
      setLang,
      toggleLang,
    }),
    [lang, setLang, toggleLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

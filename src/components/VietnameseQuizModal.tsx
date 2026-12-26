import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronRight,
  PartyPopper,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';

export const VIETNAM_FLAG_ICON_SRC = '/assets/aistudio/images__2__9cf670ef.png';

const QUIZ_PASS_REQUIRED = 3;

interface VietnamQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  funFact: string;
}

const QUESTION_POOL: VietnamQuestion[] = [
  {
    id: 'xe-om-mu',
    question: 'Khi đi ngoài đường Việt Nam nghe tiếng "Gọi 113 hông?", câu trước đó thường là gì?',
    options: [
      'Đứng lại coi đá banh chung',
      'Tranh nhau trả tiền ly trà đá 5 ngàn',
      'Nẹt pô hoặc va chạm giao thông nhẹ',
      'Chúc nhau năm mới vạn sự như ý',
    ],
    correctIndex: 2,
    funFact: 'Một câu nói quen thuộc mỗi khi đường đông mà hai bên hơi nóng tính.',
  },
  {
    id: 'pho-khong-hanh',
    question: 'Người Việt gọi "Phở không hành, nhiều nước béo, quẩy giòn" thì quán phở hiểu là:',
    options: [
      'Khách nước ngoài đi lạc',
      'Khách sành ăn đúng chuẩn Việt Nam',
      'Khách đang ăn kiêng tuyệt đối',
      'Khách muốn mua mang về làm quà',
    ],
    correctIndex: 1,
    funFact: 'Gọi đúng khẩu vị từng chút một là đặc sản rất riêng của dân mê phở.',
  },
  {
    id: 'tet-li-xi',
    question: 'Mỗi dịp Tết, câu "Để mẹ giữ hộ tiền lì xì, lớn mẹ trả" thực chất nghĩa là gì?',
    options: [
      'Lãi suất ngân hàng tăng gấp đôi',
      'Gửi tiết kiệm dài hạn vô thời hạn',
      'Chiều mùng 3 sẽ nhận lại đủ 100%',
      'Mẹ đổi sang tiền xu để sưu tập',
    ],
    correctIndex: 1,
    funFact: 'Truyền thuyết tuổi thơ mà hầu như đứa trẻ Việt nào cũng từng trải qua.',
  },
  {
    id: 'banh-mi',
    question: 'Sáng ở Việt Nam mà thấy người cầm ổ bánh mì đầy ắp đứng cạnh xe cà phê sữa đá, đó gọi là:',
    options: [
      'Bữa tiệc cung đình',
      'Combo nạp năng lượng quốc dân',
      'Món tráng miệng trước giờ ngủ',
      'Thực đơn ăn tối muộn',
    ],
    correctIndex: 1,
    funFact: 'Nhanh, gọn, ngon và có mặt ở gần như mọi góc phố Việt Nam.',
  },
  {
    id: 'hoi-gia',
    question: 'Khi mẹ Việt đi chợ và nói "Bớt chút đi chị ơi, chỗ quen mà!", bước tiếp theo thường là:',
    options: [
      'Quay xe đi thẳng không mua gì',
      'Hai bên cười vui rồi bớt 5 ngàn',
      'Mẹ mua thêm gấp 3 lần định mua',
      'Gọi công an khu vực làm chứng',
    ],
    correctIndex: 1,
    funFact: 'Trả giá vui vẻ ở chợ truyền thống là nét văn hoá giao tiếp rất dễ thương.',
  },
  {
    id: 'den-do',
    question: 'Ở Việt Nam, đèn giao thông còn đúng 3 giây đèn xanh thì đa số người đi đường sẽ:',
    options: [
      'Dừng lại đọc báo chờ lượt sau',
      'Nhanh nhẹn vặn nhẹ ga hoặc chủ động chậm lại an toàn',
      'Tắt máy xuống dắt bộ qua ngã tư',
      'Quay đầu đi đường vòng 5 km',
    ],
    correctIndex: 1,
    funFact: 'Nhớ giữ an toàn khi qua ngã tư nhé, nhanh vài giây không bằng về nhà bình an.',
  },
  {
    id: 'mang-wifi',
    question: 'Mỗi lần cá mập hay đứt cáp quang, câu nói đùa quen thuộc của cư dân mạng Việt là gì?',
    options: [
      'Cá mập lại đi học lập trình',
      'Cá mập lại gặm cáp nữa rồi',
      'Cá mập chuyển sang dùng 5G',
      'Cá mập mở quán trà chanh',
    ],
    correctIndex: 1,
    funFact: 'Cứ mạng hơi lag một chút là cả cộng đồng lại nhớ tới chú cá mập nổi tiếng.',
  },
  {
    id: 'an-com',
    question: 'Ở Việt Nam, "Ăn cơm chưa?" ngoài nghĩa hỏi bữa ăn còn dùng để làm gì?',
    options: [
      'Khảo sát giá gạo thị trường',
      'Lời chào hỏi thân mật thay cho xin chào',
      'Bắt đầu cuộc thi nấu ăn',
      'Thông báo mất điện khu phố',
    ],
    correctIndex: 1,
    funFact: 'Một câu hỏi giản dị nhưng luôn chứa đựng sự quan tâm của người Việt.',
  },
  {
    id: 'tra-da',
    question: 'Tối hè ngồi ghế nhựa lùn, uống trà chanh hay trà đá vỉa hè gọi là hoạt động gì?',
    options: [
      'Chém gió hội nghị thượng đỉnh vỉa hè',
      'Tập thể dục buổi sáng sớm',
      'Đua thuyền rồng xuyên Việt',
      'Làm bánh chưng đêm giao thừa',
    ],
    correctIndex: 0,
    funFact: 'Ghế nhựa nhỏ, câu chuyện lớn, rôm rả từ chuyện bóng đá tới chuyện học hành.',
  },
  {
    id: 'mam-ngu-qua',
    question: 'Trong miền Nam, 5 loại trái cây nổi tiếng chưng Tết gắn câu "Cầu dừa đủ xài" gồm có:',
    options: [
      'Táo, lê, nho, cam, bưởi',
      'Mãng cầu, dừa, đu đủ, xoài (và sung)',
      'Dưa hấu, thanh long, mít, sầu riêng, nhãn',
      'Chanh, ớt, cà chua, dưa leo, bắp',
    ],
    correctIndex: 1,
    funFact: 'Cách chơi chữ dân gian cầu mong năm mới no đủ, sung túc và trọn vẹn.',
  },
  {
    id: 'dep-to-ong',
    question: 'Món "vũ khí huyền thoại" tuổi thơ 8x, 9x, 10x Việt Nam đi mưa không sợ trượt là gì?',
    options: [
      'Giày trượt băng chuyên nghiệp',
      'Dép tổ ong huyền thoại nhiều lỗ',
      'Ủng cao su phi hành gia',
      'Guốc gỗ hoàng gia',
    ],
    correctIndex: 1,
    funFact: 'Bền bỉ, thoáng khí, đi nắng đi mưa đều hợp và là ký ức khó quên của bao thế hệ.',
  },
  {
    id: 'di-ngu-tet',
    question: 'Từ "Mai mốt" trong lời hứa của người Việt thường có khoảng thời gian là:',
    options: [
      'Đúng 7 giờ sáng ngày mai',
      'Khi nào rảnh hoặc... không hẹn ngày cụ thể',
      'Ngay sau khi đếm ngược 10 giây',
      'Đúng 12 giờ trưa chủ nhật tuần này',
    ],
    correctIndex: 1,
    funFact: '"Để mai mốt tính nha" luôn là câu nói duyên dáng giữ bầu không khí nhẹ nhàng.',
  },
];

function shuffleQuestions(items: VietnamQuestion[]): VietnamQuestion[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export const VietnamVerifiedBadge: React.FC<{
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}> = ({ size = 'sm', showLabel = false, className = '' }) => {
  const imgSize =
    size === 'xs'
      ? 'w-4 h-3 rounded-[2px]'
      : size === 'md'
        ? 'w-6 h-4 rounded-[3px]'
        : 'w-5 h-3.5 rounded-[2px]';

  return (
    <span
      title="Đã xác minh người Việt Nam"
      aria-label="Đã xác minh người Việt Nam"
      className={`inline-flex items-center gap-1.5 shrink-0 align-middle ${className}`}
    >
      <img
        src={VIETNAM_FLAG_ICON_SRC}
        alt="Đã xác minh người Việt Nam"
        className={`${imgSize} object-cover border border-[#DA251D]/35 shadow-sm shrink-0`}
      />
      {showLabel && (
        <span className="site-sm font-semibold text-[#B91C1C] whitespace-nowrap">
          Đã xác minh VN
        </span>
      )}
    </span>
  );
};

interface VietnameseQuizModalProps {
  open: boolean;
  alreadyVerified?: boolean;
  onClose: () => void;
  onVerified: () => void;
}

export const VietnameseQuizModal: React.FC<VietnameseQuizModalProps> = ({
  open,
  alreadyVerified = false,
  onClose,
  onVerified,
}) => {
  const [deck, setDeck] = useState<VietnamQuestion[]>(() => shuffleQuestions(QUESTION_POOL));
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [passedJustNow, setPassedJustNow] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDeck(shuffleQuestions(QUESTION_POOL));
    setIndex(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setSelectedOption(null);
    setPassedJustNow(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const currentQuestion = useMemo(() => deck[index % deck.length], [deck, index]);

  const handleChooseOption = (optIdx: number) => {
    if (selectedOption !== null || passedJustNow) return;
    setSelectedOption(optIdx);
    const isRight = optIdx === currentQuestion.correctIndex;
    setAnsweredCount((n) => n + 1);
    if (isRight) {
      const nextCorrect = correctCount + 1;
      setCorrectCount(nextCorrect);
      if (nextCorrect >= QUIZ_PASS_REQUIRED) {
        setPassedJustNow(true);
        onVerified();
      }
    }
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    setIndex((i) => i + 1);
  };

  const handleRestart = () => {
    setDeck(shuffleQuestions(QUESTION_POOL));
    setIndex(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setSelectedOption(null);
    setPassedJustNow(false);
  };

  const isSelectedCorrect =
    selectedOption !== null && selectedOption === currentQuestion.correctIndex;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vn-quiz-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] bg-[#14082E]/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[600px] rounded-[26px] bg-[#F8F7F4] border border-[#111111]/12 shadow-2xl overflow-hidden my-auto"
          >
            {/* Editorial Top Header */}
            <div className="bg-[#24104F] text-[#FFFFFF] px-5 sm:px-7 py-5 flex items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="inline-flex items-center gap-2 site-sm font-medium text-[#E5D7FF]">
                  <img
                    src={VIETNAM_FLAG_ICON_SRC}
                    alt="Cờ Việt Nam"
                    className="w-6 h-4 rounded-[3px] object-cover border border-white/40 shrink-0"
                  />
                  <span>Xác minh người Việt Nam</span>
                </div>
                <h2
                  id="vn-quiz-title"
                  className="site-display text-[24px] sm:text-[28px] font-semibold leading-tight"
                >
                  Thử thách vui 3 câu hỏi
                </h2>
              </div>
              <button
                type="button"
                aria-label="Đóng bảng xác minh"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-white/12 hover:bg-white/22 text-[#FFFFFF] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Progress Bar */}
            <div className="bg-[#FFFFFF] px-5 sm:px-7 py-3.5 border-b border-[#EAE8ED] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {Array.from({ length: QUIZ_PASS_REQUIRED }).map((_, i) => {
                  const filled = i < correctCount || (alreadyVerified && passedJustNow);
                  return (
                    <span
                      key={i}
                      className={`h-2.5 w-10 sm:w-14 rounded-full transition-colors duration-200 ${
                        filled ? 'bg-[#DA251D]' : 'bg-[#EAE8ED]'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="site-sm font-semibold text-[#24104F] tabular-nums whitespace-nowrap">
                Đúng {Math.min(correctCount, QUIZ_PASS_REQUIRED)}/{QUIZ_PASS_REQUIRED} câu
              </span>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-7 space-y-5">
              {passedJustNow ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-2xl bg-[#FFFFFF] border border-[#DA251D]/25 p-6 text-center space-y-4"
                >
                  <div className="flex items-center justify-center gap-3">
                    <img
                      src={VIETNAM_FLAG_ICON_SRC}
                      alt="Biểu tượng đã xác minh người Việt Nam"
                      className="w-20 h-14 rounded-lg object-cover border-2 border-[#DA251D]/30 shadow-md"
                    />
                  </div>
                  <div className="inline-flex items-center gap-1.5 site-sm font-semibold text-[#0E7B73]">
                    <PartyPopper className="w-4 h-4" />
                    <span>Chúc mừng bạn đã vượt qua thử thách</span>
                  </div>
                  <h3 className="site-display text-[26px] font-semibold text-[#111111] leading-tight">
                    Đã nhận huy hiệu{' '}
                    <em className="italic text-[#DA251D]">Người Việt Nam!</em>
                  </h3>
                  <p className="site-sm text-[#524F5A] max-w-[44ch] mx-auto">
                    Biểu tượng lá cờ đỏ sao vàng sẽ xuất hiện ngay bên cạnh tên bạn trên trang chủ, menu điều hướng và hồ sơ cá nhân.
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[46px] px-6 rounded-full bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold transition-colors cursor-pointer"
                    >
                      Quay lại trang chủ
                    </button>
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="min-h-[46px] px-5 rounded-full border border-[#111111]/15 bg-[#FFFFFF] hover:border-[#8952E8] text-[#111111] site-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Chơi thêm cho vui</span>
                    </button>
                  </div>
                </motion.div>
              ) : (
                <>
                  {alreadyVerified && answeredCount === 0 && (
                    <div className="rounded-xl bg-[#FEF2F2] border border-[#DA251D]/25 px-4 py-3 flex items-center gap-3">
                      <img
                        src={VIETNAM_FLAG_ICON_SRC}
                        alt="Đã xác minh người Việt"
                        className="w-7 h-5 rounded-[3px] object-cover border border-[#DA251D]/30 shrink-0"
                      />
                      <p className="site-sm text-[#7F1D1D]">
                        Bạn đã nhận huy hiệu người Việt Nam rồi. Bạn vẫn có thể trả lời tiếp để giải trí nhé.
                      </p>
                    </div>
                  )}

                  <div className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2 site-sm text-[#524F5A]">
                      <span>Câu hỏi vui #{answeredCount + (selectedOption === null ? 1 : 0)}</span>
                      <span className="inline-flex items-center gap-1 text-[#24104F] font-medium">
                        <ShieldCheck className="w-4 h-4 text-[#8952E8]" />
                        Đúng 3 câu là nhận cờ
                      </span>
                    </div>

                    <h3 className="site-body text-[17px] sm:text-[18px] font-bold text-[#111111] leading-snug">
                      {currentQuestion.question}
                    </h3>

                    <div className="space-y-2.5">
                      {currentQuestion.options.map((opt, optIdx) => {
                        const isPicked = selectedOption === optIdx;
                        const isCorrectOpt = optIdx === currentQuestion.correctIndex;
                        let styleClass =
                          'border-[#EAE8ED] bg-[#F8F7F4] hover:border-[#8952E8] hover:bg-[#FFFFFF] text-[#111111]';

                        if (selectedOption !== null) {
                          if (isCorrectOpt) {
                            styleClass =
                              'border-[#0E7B73] bg-[#E8F6F4] text-[#0B4F4A] font-semibold';
                          } else if (isPicked && !isCorrectOpt) {
                            styleClass =
                              'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] font-semibold';
                          } else {
                            styleClass =
                              'border-[#EAE8ED] bg-[#F8F7F4] text-[#6E6A78] opacity-70';
                          }
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={selectedOption !== null}
                            onClick={() => handleChooseOption(optIdx)}
                            className={`w-full min-h-[50px] px-4 py-3 rounded-xl border text-left site-sm transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${styleClass}`}
                          >
                            <span className="flex items-start gap-2.5 min-w-0">
                              <span className="font-bold uppercase opacity-70 shrink-0">
                                {String.fromCharCode(65 + optIdx)}.
                              </span>
                              <span className="leading-snug">{opt}</span>
                            </span>
                            {selectedOption !== null && isCorrectOpt && (
                              <CheckCircle2 className="w-5 h-5 text-[#0E7B73] shrink-0" />
                            )}
                            {selectedOption !== null && isPicked && !isCorrectOpt && (
                              <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedOption !== null && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isSelectedCorrect
                          ? 'bg-[#E8F6F4] border-[#0E7B73]/30 text-[#0B4F4A]'
                          : 'bg-[#FEF2F2] border-[#B91C1C]/25 text-[#7F1D1D]'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="site-sm font-bold">
                          {isSelectedCorrect
                            ? 'Chuẩn quá luôn! Đúng chất người Việt Nam.'
                            : 'Suýt đúng rồi! Thử sang câu tiếp theo nhé.'}
                        </p>
                        <p className="site-sm opacity-90">{currentQuestion.funFact}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="min-h-[42px] px-5 rounded-full bg-[#111111] hover:bg-[#24104F] text-[#FFFFFF] site-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                      >
                        <span>Câu tiếp theo</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

import React from 'react';
import { CheckCircle2, FileText, ShieldAlert, XCircle } from 'lucide-react';
import { TERMS_VERSION } from '../types';

interface TermsOfServiceModalProps {
  open: boolean;
  declined: boolean;
  canClose?: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onReviewAgain: () => void;
  onClose?: () => void;
}

export const TermsOfServiceModal: React.FC<TermsOfServiceModalProps> = ({
  open,
  declined,
  canClose = false,
  onAccept,
  onDecline,
  onReviewAgain,
  onClose,
}) => {
  if (!open && !declined) return null;

  if (declined) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="terms-declined-title"
        className="fixed inset-0 z-[95] bg-[#0F1014]/85 backdrop-blur-md flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161822] border border-rose-200 dark:border-rose-500/30 p-6 space-y-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2
                id="terms-declined-title"
                className="text-lg font-bold text-[#0F172A] dark:text-white"
              >
                Bạn đã từ chối Điều khoản sử dụng
              </h2>
              <p className="text-[13.5px] text-[#475569] dark:text-slate-300 leading-relaxed">
                Để đảm bảo an toàn cộng đồng và quyền lợi minh bạch trên Zì Nè Games, bạn cần đọc và
                nhấn <strong className="text-[#0F172A] dark:text-white">Đồng ý</strong> trước khi
                tiếp tục chơi game hoặc sử dụng các tính năng trên trang. Tài khoản và dữ liệu của bạn
                vẫn được giữ nguyên, không bị xoá.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onReviewAgain}
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Xem lại &amp; Đồng ý Điều khoản</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-modal-title"
      className="fixed inset-0 z-[95] bg-[#0F1014]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#161822] border border-[#CBD5E1] dark:border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-white/10 bg-[#FFFDF8] dark:bg-[#1B1E2A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#DC2626]/10 text-[#DC2626] dark:text-amber-400 inline-flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="terms-modal-title"
                className="text-[16px] sm:text-[18px] font-extrabold text-[#0F172A] dark:text-white truncate"
              >
                ĐIỀU KHOẢN SỬ DỤNG – ZÌ NÈ GAMES
              </h2>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                Cập nhật lần cuối: 26/12/2026 · Phiên bản {TERMS_VERSION}
              </p>
            </div>
          </div>
          {canClose && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-white/15 text-[12px] font-semibold text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              Đóng
            </button>
          )}
        </div>

        {/* Scrollable 10 Clauses */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-[13.5px] leading-relaxed text-[#334155] dark:text-slate-200">
          <p className="font-medium text-[#0F172A] dark:text-white">
            Chào mừng bạn đến với Zì Nè Games. Khi truy cập và sử dụng website trò chơi trực tuyến
            này, bạn đồng ý tuân thủ các điều khoản sử dụng dưới đây. Nếu bạn không đồng ý với bất kỳ
            nội dung nào, vui lòng ngừng sử dụng trang web.
          </p>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">1. Giới thiệu dịch vụ</h3>
            <p>
              Zì Nè Games là nền tảng trò chơi giải trí trực tuyến miễn phí trên trình duyệt, cung
              cấp các mini game, hệ thống xu thưởng, nhiệm vụ và tính năng hồ sơ người dùng. Chúng
              tôi có quyền cập nhật, chỉnh sửa hoặc ngừng cung cấp bất kỳ tính năng nào mà không cần
              thông báo trước.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">2. Quy định độ tuổi</h3>
            <p>
              Người dùng phải từ đủ 10 tuổi trở lên hoặc có sự đồng ý và giám sát của phụ huynh hoặc
              người giám hộ hợp pháp khi sử dụng website.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">3. Tài khoản người dùng</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>Khi đăng ký hoặc đăng nhập, bạn cam kết cung cấp thông tin chính xác.</li>
              <li>Bạn tự chịu trách nhiệm bảo mật tài khoản và mọi hoạt động phát sinh từ tài khoản của mình.</li>
              <li>Không sử dụng tài khoản giả mạo hoặc tạo nhiều tài khoản nhằm trục lợi từ hệ thống.</li>
              <li>Quản trị viên có quyền tạm khóa hoặc thu hồi quyền lợi nếu phát hiện hành vi gian lận, spam hoặc vi phạm điều khoản.</li>
            </ul>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">4. Xu thưởng, quà tặng và vật phẩm ảo</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>Xu, vật phẩm, danh hiệu, huy hiệu và gói thành viên trên Zì Nè Games chỉ có giá trị sử dụng trong phạm vi website.</li>
              <li>Xu và phần thưởng trong game không có giá trị quy đổi thành tiền mặt hoặc tài sản ngoài đời thực.</li>
              <li>Mọi hành vi lợi dụng lỗi hệ thống, hack, cheat hoặc can thiệp trái phép để nhận thưởng sẽ bị thu hồi kết quả.</li>
            </ul>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">5. Hành vi bị nghiêm cấm</h3>
            <p>Người dùng không được phép thực hiện các hành vi sau:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Sử dụng bot, tool auto click, script hoặc phần mềm thứ ba can thiệp vào trò chơi.</li>
              <li>Tấn công máy chủ, khai thác lỗ hổng bảo mật hoặc gây quá tải hệ thống.</li>
              <li>Spam bình luận, đăng nội dung phản cảm, lừa đảo, vi phạm pháp luật hoặc xúc phạm người khác.</li>
              <li>Sao chép, chỉnh sửa, phân phối lại mã nguồn, hình ảnh hoặc nội dung của website khi chưa được cho phép.</li>
            </ul>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">6. Gói thành viên và thanh toán (nếu có)</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>Một số tính năng nâng cao như huy hiệu hoặc đặc quyền thành viên có thể yêu cầu kích hoạt thủ công hoặc xác thực từ quản trị viên.</li>
              <li>Người dùng cần kiểm tra kỹ thông tin trước khi thực hiện bất kỳ giao dịch ủng hộ hoặc nâng cấp nào.</li>
              <li>Hệ thống không chịu trách nhiệm đối với các giao dịch sai thông tin do người dùng cung cấp nhầm.</li>
            </ul>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">7. Quyền sở hữu trí tuệ</h3>
            <p>
              Toàn bộ giao diện, logo, tên thương hiệu Zì Nè Games, DSPHU, nội dung trò chơi, văn
              bản và tài nguyên hiển thị trên website thuộc quyền sở hữu của đơn vị phát triển hoặc
              bên cấp phép hợp pháp. Mọi hành vi sử dụng trái phép đều bị nghiêm cấm.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">8. Giới hạn trách nhiệm</h3>
            <p>
              Chúng tôi luôn nỗ lực duy trì hệ thống ổn định, tuy nhiên không đảm bảo website hoạt
              động liên tục không gián đoạn hoặc không có lỗi kỹ thuật. Chúng tôi không chịu trách
              nhiệm cho các tổn thất gián tiếp phát sinh trong quá trình sử dụng dịch vụ.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">9. Quyền riêng tư và dữ liệu</h3>
            <p>
              Website có thể lưu trữ dữ liệu cần thiết như tài khoản đăng nhập, tiến độ trò chơi,
              điểm số và cài đặt cookies để cải thiện trải nghiệm người dùng. Thông tin cá nhân sẽ
              không được chia sẻ cho bên thứ ba nếu không có sự đồng ý của bạn, trừ trường hợp theo
              yêu cầu pháp luật.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-[#0F172A] dark:text-white">10. Thay đổi điều khoản</h3>
            <p>
              Zì Nè Games có quyền cập nhật điều khoản sử dụng bất kỳ lúc nào. Phiên bản mới nhất sẽ
              được công bố trực tiếp trên website và có hiệu lực ngay khi đăng tải. Việc bạn tiếp tục
              sử dụng website sau khi điều khoản được cập nhật đồng nghĩa với việc bạn chấp nhận các
              thay đổi đó.
            </p>
          </section>

          <p className="pt-2 text-[12px] font-semibold text-[#64748B] dark:text-slate-400 border-t border-[#E2E8F0] dark:border-white/10">
            © 2026 Zì Nè Games. All rights reserved.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#1B1E2A] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onDecline}
            className="min-h-[44px] px-5 rounded-xl border border-[#CBD5E1] dark:border-white/20 bg-white dark:bg-white/5 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300 text-[#475569] dark:text-slate-200 text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Từ chối</span>
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="min-h-[44px] px-6 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[14px] font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Đồng ý điều khoản</span>
          </button>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { ArrowRight, Box, Car, Compass, MapPin, Shield, Shirt, Sun, Volume2, VolumeX } from 'lucide-react';
import heroCityImage from '../../assets/images/lowpoly_city_hero_1797735610617.jpg';
import { DISTRICTS, formatVnd, MISSIONS } from '../data/cityConfig';
import { OpenWorldSaveData } from '../types';

interface WebHomepageProps {
  hasSave: boolean;
  saveData: OpenWorldSaveData;
  muted: boolean;
  onToggleMute: () => void;
  onPlay: () => void;
  onOpenViewer: () => void;
}

export const WebHomepage: React.FC<WebHomepageProps> = ({
  hasSave,
  saveData,
  muted,
  onToggleMute,
  onPlay,
  onOpenViewer,
}) => {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0c1118] font-sans text-slate-100">
      {/* Clean Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0c1118]/92">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/CM_20261205_144053_0000_299418b0.png"
              alt="Zì Nè"
              className="h-8 w-8 rounded object-cover"
            />
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              Zì Nè
            </span>
          </div>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
            <a href="#features" className="transition-colors hover:text-white">
              Tính năng
            </a>
            <a href="#districts" className="transition-colors hover:text-white">
              Khu vực
            </a>
            <a href="#controls" className="transition-colors hover:text-white">
              Điều khiển
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="flex h-10 w-10 items-center justify-center border border-white/15 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onPlay}
              className="flex min-h-[40px] items-center gap-2 bg-amber-400 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
            >
              {hasSave ? 'Chơi tiếp' : 'Chơi ngay'}
            </button>
          </div>
        </div>
      </header>

      {/* Full-Bleed Golden-Hour City Hero */}
      <section className="relative flex min-h-[80vh] w-full items-end overflow-hidden sm:min-h-[84vh]">
        <img
          src={heroCityImage}
          alt="Thành phố low-poly 3D đầy màu sắc dưới ánh nắng ban ngày"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(15,23,42,0.08) 0%, rgba(15,23,42,0.34) 48%, rgba(12,17,24,0.92) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pb-20">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
            Low-Poly 3D • Thế giới mở đầy màu sắc
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-6xl">
            Đại Lộ Tự Do
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-100 sm:text-lg">
            Khám phá thành phố mở 3D 500m × 500m tối ưu mượt cho điện thoại & PC với xe cộ chân thực,
            đường phố chi tiết, nhiệm vụ đa dạng và hệ thống cảnh sát tuần tra.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onPlay}
              className="group flex min-h-[52px] items-center gap-3 bg-amber-400 px-8 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-300"
            >
              <span>{hasSave ? 'Vào game tiếp tục' : 'Bắt đầu chơi'}</span>
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={onOpenViewer}
              className="flex min-h-[52px] items-center gap-2.5 border border-white/30 bg-[#101722]/90 px-6 text-sm font-bold text-white transition-colors hover:border-amber-400 hover:bg-[#192334]"
            >
              <Box className="h-4 w-4 text-amber-400" />
              <span>Xem 3D / Garage</span>
            </button>

            {hasSave && (
              <div className="border-l-2 border-emerald-400 pl-4 text-sm text-slate-200">
                <div className="font-mono font-bold text-emerald-400">{formatVnd(saveData.cash)}</div>
                <div className="text-xs text-slate-400">
                  {saveData.completedMissions.length}/{MISSIONS.length} nhiệm vụ hoàn thành
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Thành phố sống động theo từng khoảnh khắc
        </h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Car,
              title: 'Phương tiện đa dạng',
              desc: 'Lên xuống tự do các dòng sedan, taxi, xe máy Honda Wave, xe tải và xe buýt thành phố.',
              accent: 'text-amber-400',
            },
            {
              icon: Shield,
              title: 'Cảnh sát & Truy nã',
              desc: 'Hệ thống 5 sao truy nã khi vi phạm giao thông, va chạm hoặc chạy quá tốc độ qua trạm.',
              accent: 'text-sky-400',
            },
            {
              icon: Sun,
              title: 'Ngày đêm & Thời tiết',
              desc: 'Chu kỳ nắng sớm, hoàng hôn, đêm đèn phố cùng thời tiết thay đổi nắng, mây và mưa rào.',
              accent: 'text-emerald-400',
            },
            {
              icon: Shirt,
              title: 'Tủ đồ & Tài sản',
              desc: 'Kiếm tiền từ nhiệm vụ để mua trang phục mới, cửa hàng, căn hộ và triệu hồi xe riêng.',
              accent: 'text-orange-400',
            },
          ].map((item) => (
            <div key={item.title} className="border-t border-white/15 pt-5">
              <item.icon className={`h-6 w-6 ${item.accent}`} />
              <h3 className="mt-3 text-base font-bold text-white">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Districts Directory */}
      <section id="districts" className="border-t border-white/10 bg-[#111824] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Các khu vực trọng điểm
            </h2>
            <Compass className="hidden h-6 w-6 text-amber-400 sm:block" />
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DISTRICTS.map((d) => (
              <div
                key={d.id}
                className="flex items-start gap-3 border border-white/10 bg-[#0c1118] p-4"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: d.accentHex }} />
                <div>
                  <h3 className="text-sm font-bold text-white">{d.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">{d.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Controls Quick Reference */}
      <section id="controls" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-2xl font-bold tracking-tight text-white">Điều khiển nhanh</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: 'WASD / ↑↓←→', action: 'Di chuyển hoặc lái xe' },
            { key: 'Shift', action: 'Chạy nhanh' },
            { key: 'Space', action: 'Nhảy / Phanh tay' },
            { key: 'F / E', action: 'Lên xuống xe & tương tác' },
            { key: 'Chuột kéo', action: 'Xoay góc nhìn 360°' },
            { key: 'I / Tab', action: 'Tủ đồ & tài sản' },
            { key: 'M', action: 'Bảng nhiệm vụ' },
            { key: 'Esc / P', action: 'Tạm dừng & cài đặt' },
          ].map((c) => (
            <div
              key={c.key}
              className="flex items-center justify-between gap-3 border border-white/10 bg-[#111824] px-3.5 py-2.5"
            >
              <span className="font-mono text-xs font-bold text-amber-300">{c.key}</span>
              <span className="text-xs text-slate-300">{c.action}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-white/10 py-8 text-center text-xs text-slate-500">
        Zì Nè — Đại Lộ Tự Do • Trải nghiệm thế giới mở 3D trên trình duyệt
      </footer>
    </div>
  );
};

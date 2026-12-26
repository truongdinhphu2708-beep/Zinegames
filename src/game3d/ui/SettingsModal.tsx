import React from 'react';
import { X } from 'lucide-react';
import { GraphicsQuality, SimProgressState, TimeOfDay, WeatherKind } from '../types';

interface SettingsModalProps {
  settings: SimProgressState['settings'];
  isSoftwareGl: boolean;
  onUpdate: (patch: Partial<SimProgressState['settings']>) => void;
  onClose: () => void;
}

const TIME_OPTIONS: { id: 'auto' | TimeOfDay; label: string }[] = [
  { id: 'auto', label: 'Tự động' },
  { id: 'morning', label: 'Sáng' },
  { id: 'noon', label: 'Trưa' },
  { id: 'afternoon', label: 'Chiều' },
  { id: 'evening', label: 'Hoàng hôn' },
  { id: 'night', label: 'Đêm' },
];

const WEATHER_OPTIONS: { id: 'auto' | WeatherKind; label: string }[] = [
  { id: 'auto', label: 'Tự động' },
  { id: 'sunny', label: 'Nắng' },
  { id: 'cloudy', label: 'Âm u' },
  { id: 'light_rain', label: 'Mưa nhẹ' },
  { id: 'heavy_rain', label: 'Mưa lớn' },
  { id: 'fog', label: 'Sương mù' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  isSoftwareGl,
  onUpdate,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0F172A] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-3">
          <div>
            <h2 className="text-base font-extrabold text-sky-400">
              Cài Đặt Đồ Họa & Mô Phỏng 3D
            </h2>
            <p className="text-xs text-slate-400">
              Tối ưu FPS, thời tiết, khung giờ & góc nhìn thứ ba
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {/* Graphics Quality */}
          <div>
            <div className="mb-1.5 flex items-center justify-between font-bold text-slate-200">
              <span>Chất Lượng Đồ Họa</span>
              {isSoftwareGl && (
                <span className="text-[10px] font-medium text-amber-400">
                  Chế độ tương thích trình duyệt
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'low', label: 'Thấp (60 FPS)' },
                  { id: 'medium', label: 'Trung Bình' },
                  { id: 'high', label: 'Cao (Sắc nét)' },
                ] as { id: GraphicsQuality; label: string }[]
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onUpdate({ graphicsQuality: q.id })}
                  className={`rounded-xl border py-2 font-bold ${
                    settings.graphicsQuality === q.id
                      ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time of Day */}
          <div>
            <div className="mb-1.5 font-bold text-slate-200">Thời Gian Trong Ngày</div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {TIME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdate({ timeMode: t.id })}
                  className={`rounded-xl border py-1.5 font-semibold ${
                    settings.timeMode === t.id
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Weather */}
          <div>
            <div className="mb-1.5 font-bold text-slate-200">Thời Tiết Thành Phố</div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {WEATHER_OPTIONS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onUpdate({ weatherMode: w.id })}
                  className={`rounded-xl border py-1.5 font-semibold ${
                    settings.weatherMode === w.id
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-1 flex justify-between font-bold text-slate-300">
                <span>Độ Nhạy Tay Lái</span>
                <span className="text-sky-300">{settings.touchSensitivity.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={settings.touchSensitivity}
                onChange={(e) =>
                  onUpdate({ touchSensitivity: parseFloat(e.target.value) })
                }
                className="w-full accent-sky-400"
              />
            </label>

            <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-1 flex justify-between font-bold text-slate-300">
                <span>Khoảng Cách Camera</span>
                <span className="text-sky-300">{settings.cameraDistance.toFixed(1)}m</span>
              </div>
              <input
                type="range"
                min={4.5}
                max={9.0}
                step={0.25}
                value={settings.cameraDistance}
                onChange={(e) =>
                  onUpdate({ cameraDistance: parseFloat(e.target.value) })
                }
                className="w-full accent-sky-400"
              />
            </label>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <span className="font-bold text-slate-200">Hiển thị FPS trên màn hình</span>
              <input
                type="checkbox"
                checked={settings.showFps}
                onChange={(e) => onUpdate({ showFps: e.target.checked })}
                className="h-4 w-4 accent-sky-400"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <span className="font-bold text-slate-200">Tự động bật đèn ban đêm</span>
              <input
                type="checkbox"
                checked={settings.autoHeadlight}
                onChange={(e) => onUpdate({ autoHeadlight: e.target.checked })}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

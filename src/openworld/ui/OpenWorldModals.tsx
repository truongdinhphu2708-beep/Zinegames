import React from 'react';
import { Box, Check, Home, Play, RotateCcw, Settings, ShieldAlert, Shirt, Sliders, X } from 'lucide-react';
import { formatVnd, MISSIONS, OUTFITS, PROPERTY_ASSETS } from '../data/cityConfig';
import { OpenWorldSaveData, OpenWorldSettings, WeatherMode } from '../types';

export type ActiveModalType = 'none' | 'pause' | 'wardrobe' | 'missions' | 'settings';

interface OpenWorldModalsProps {
  modal: ActiveModalType;
  saveData: OpenWorldSaveData;
  activeMissionId: string | null;
  onClose: () => void;
  onOpenModal: (modal: ActiveModalType) => void;
  onReturnHome: () => void;
  onEquipOutfit: (outfitId: string) => void;
  onBuyOutfit: (outfitId: string) => void;
  onBuyAsset: (assetId: string) => void;
  onSpawnOwnedVehicle: (vehicleKind: 'taxi' | 'motorbike') => void;
  onStartMission: (missionId: string) => void;
  onCancelMission: () => void;
  onUpdateSettings: (partial: Partial<OpenWorldSettings>) => void;
  onSetWeatherNow: (weather: WeatherMode) => void;
  onSetTimeNow: (hours: number) => void;
  onResetGame: () => void;
  onOpenViewer?: () => void;
}

export const OpenWorldModals: React.FC<OpenWorldModalsProps> = ({
  modal,
  saveData,
  activeMissionId,
  onClose,
  onOpenModal,
  onReturnHome,
  onEquipOutfit,
  onBuyOutfit,
  onBuyAsset,
  onSpawnOwnedVehicle,
  onStartMission,
  onCancelMission,
  onUpdateSettings,
  onSetWeatherNow,
  onSetTimeNow,
  onResetGame,
  onOpenViewer,
}) => {
  if (modal === 'none') return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 font-sans text-white">
      {modal === 'pause' && (
        <div className="w-full max-w-sm border-t-2 border-amber-400 bg-[#101620] p-6 shadow-2xl">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold tracking-tight">Tạm dừng</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tiếp tục"
              className="flex h-9 w-9 items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Tiền mặt: <span className="font-mono font-semibold text-emerald-400">{formatVnd(saveData.cash)}</span> •{' '}
            Nhiệm vụ: <span className="font-mono text-slate-200">{saveData.completedMissions.length}/{MISSIONS.length}</span>
          </p>

          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] items-center justify-center gap-2 bg-amber-400 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
            >
              <Play className="h-4 w-4 fill-current" />
              Tiếp tục chơi
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('wardrobe')}
              className="flex min-h-[44px] items-center justify-center gap-2 bg-[#1c2636] px-4 text-sm font-semibold text-slate-100 transition-colors hover:bg-[#26344a]"
            >
              <Shirt className="h-4 w-4 text-amber-300" />
              Tủ đồ & Tài sản
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('missions')}
              className="flex min-h-[44px] items-center justify-center gap-2 bg-[#1c2636] px-4 text-sm font-semibold text-slate-100 transition-colors hover:bg-[#26344a]"
            >
              <ShieldAlert className="h-4 w-4 text-sky-400" />
              Danh sách nhiệm vụ
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="flex min-h-[44px] items-center justify-center gap-2 bg-[#1c2636] px-4 text-sm font-semibold text-slate-100 transition-colors hover:bg-[#26344a]"
            >
              <Settings className="h-4 w-4 text-slate-300" />
              Cài đặt
            </button>
            {onOpenViewer && (
              <button
                type="button"
                onClick={onOpenViewer}
                className="flex min-h-[44px] items-center justify-center gap-2 bg-[#1c2636] px-4 text-sm font-semibold text-amber-300 transition-colors hover:bg-[#26344a]"
              >
                <Box className="h-4 w-4" />
                Garage 3D (GLB/GLTF)
              </button>
            )}
            <button
              type="button"
              onClick={onReturnHome}
              className="mt-2 flex min-h-[44px] items-center justify-center gap-2 border border-slate-700 px-4 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            >
              <Home className="h-4 w-4" />
              Về trang chủ
            </button>
          </div>
        </div>
      )}

      {modal === 'wardrobe' && (
        <div className="flex max-h-[88vh] w-full max-w-3xl flex-col border-t-2 border-amber-400 bg-[#101620] shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
            <div>
              <h2 className="font-display text-2xl font-bold">Tủ đồ & Tài sản</h2>
              <p className="text-xs text-slate-400">
                Số dư khả dụng:{' '}
                <span className="font-mono font-bold text-emerald-400">{formatVnd(saveData.cash)}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-9 w-9 items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid gap-6 overflow-y-auto p-6 md:grid-cols-2">
            <div>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-300">
                Trang phục nhân vật
              </h3>
              <div className="flex flex-col gap-2.5">
                {OUTFITS.map((outfit) => {
                  const owned = saveData.ownedOutfits.includes(outfit.id);
                  const active = saveData.activeOutfitId === outfit.id;
                  const canAfford = saveData.cash >= outfit.price;
                  return (
                    <div
                      key={outfit.id}
                      className={`flex items-center justify-between gap-3 border px-3.5 py-2.5 ${
                        active ? 'border-amber-400 bg-amber-400/10' : 'border-slate-800 bg-[#151d2b]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 overflow-hidden border border-slate-600">
                          <div className="h-full w-1/2" style={{ backgroundColor: outfit.topHex }} />
                          <div className="h-full w-1/2" style={{ backgroundColor: outfit.bottomHex }} />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white">{outfit.name}</div>
                          <div className="text-[11px] text-slate-400">{outfit.description}</div>
                        </div>
                      </div>
                      {active ? (
                        <span className="flex items-center gap-1 text-xs font-bold text-amber-300">
                          <Check className="h-4 w-4" /> Đang mặc
                        </span>
                      ) : owned ? (
                        <button
                          type="button"
                          onClick={() => onEquipOutfit(outfit.id)}
                          className="shrink-0 bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-white"
                        >
                          Mặc
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyOutfit(outfit.id)}
                          className={`shrink-0 px-3 py-1.5 font-mono text-xs font-bold ${
                            canAfford
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                              : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {formatVnd(outfit.price)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-300">
                Bất động sản & Chìa khóa xe
              </h3>
              <div className="flex flex-col gap-2.5">
                {PROPERTY_ASSETS.map((asset) => {
                  const owned = saveData.ownedAssets.includes(asset.id);
                  const canAfford = saveData.cash >= asset.price;
                  return (
                    <div
                      key={asset.id}
                      className={`flex items-center justify-between gap-3 border px-3.5 py-2.5 ${
                        owned ? 'border-emerald-500/60 bg-emerald-500/10' : 'border-slate-800 bg-[#151d2b]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">{asset.name}</div>
                        <div className="text-[11px] text-slate-400">{asset.description}</div>
                      </div>
                      {owned ? (
                        asset.vehicleKind === 'taxi' || asset.vehicleKind === 'motorbike' ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSpawnOwnedVehicle(asset.vehicleKind as 'taxi' | 'motorbike');
                              onClose();
                            }}
                            className="shrink-0 bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                          >
                            Gọi xe
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-emerald-400">Đã sở hữu</span>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyAsset(asset.id)}
                          className={`shrink-0 px-3 py-1.5 font-mono text-xs font-bold ${
                            canAfford
                              ? 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                              : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {formatVnd(asset.price)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {modal === 'missions' && (
        <div className="flex max-h-[88vh] w-full max-w-2xl flex-col border-t-2 border-sky-400 bg-[#101620] shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
            <div>
              <h2 className="font-display text-2xl font-bold">Bảng nhiệm vụ</h2>
              <p className="text-xs text-slate-400">
                Đã hoàn thành: {saveData.completedMissions.length}/{MISSIONS.length} • XP:{' '}
                <span className="font-mono text-sky-300">{saveData.xp}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-9 w-9 items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-col gap-2.5 overflow-y-auto p-6">
            {MISSIONS.map((m) => {
              const completed = saveData.completedMissions.includes(m.id);
              const isActive = activeMissionId === m.id;
              const typeLabel =
                m.type === 'story'
                  ? 'Cốt truyện'
                  : m.type === 'delivery'
                  ? 'Giao hàng'
                  : m.type === 'race'
                  ? 'Đua xe'
                  : m.type === 'explore'
                  ? 'Khám phá'
                  : 'Nhiệm vụ phụ';
              return (
                <div
                  key={m.id}
                  className={`flex flex-wrap items-center justify-between gap-3 border p-4 ${
                    isActive
                      ? 'border-sky-400 bg-sky-400/10'
                      : completed
                      ? 'border-emerald-700/60 bg-emerald-950/30'
                      : 'border-slate-800 bg-[#151d2b]'
                  }`}
                >
                  <div className="max-w-md">
                    <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <span>{typeLabel}</span>
                      {completed && <span className="text-emerald-400">• Hoàn thành</span>}
                    </div>
                    <h3 className="text-sm font-bold text-white">{m.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-300">{m.description}</p>
                    <p className="mt-1 font-mono text-xs text-emerald-400">
                      +{formatVnd(m.rewardCash)} • +{m.rewardXp} XP
                    </p>
                  </div>
                  {isActive ? (
                    <button
                      type="button"
                      onClick={onCancelMission}
                      className="border border-rose-500/70 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/15"
                    >
                      Hủy bỏ
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onStartMission(m.id);
                        onClose();
                      }}
                      className="bg-sky-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
                    >
                      {completed ? 'Chơi lại' : 'Bắt đầu'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {modal === 'settings' && (
        <div className="w-full max-w-md border-t-2 border-slate-300 bg-[#101620] p-6 shadow-2xl">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
              <Sliders className="h-5 w-5 text-amber-300" />
              Cài đặt
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-9 w-9 items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 flex flex-col gap-4 text-sm">
            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Âm lượng</span>
                <span className="font-mono">{Math.round(saveData.settings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={saveData.settings.volume}
                onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                className="accent-amber-400"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Tốc độ chu kỳ ngày/đêm</span>
                <span className="font-mono">{saveData.settings.daySpeedMultiplier.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                step={0.5}
                value={saveData.settings.daySpeedMultiplier}
                onChange={(e) => onUpdateSettings({ daySpeedMultiplier: Number(e.target.value) })}
                className="accent-amber-400"
              />
            </label>

            <div>
              <div className="mb-1.5 text-xs text-slate-300">Chỉnh nhanh thời điểm trong ngày</div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'Sáng', h: 7.5 },
                  { label: 'Trưa', h: 12.5 },
                  { label: 'Hoàng hôn', h: 17.5 },
                  { label: 'Đêm', h: 21.5 },
                ].map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => onSetTimeNow(t.h)}
                    className="bg-[#1c2636] py-1.5 text-xs font-semibold hover:bg-[#2a3850]"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-slate-300">Thời tiết</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['clear', 'cloudy', 'rain'] as WeatherMode[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ weatherLock: w });
                      onSetWeatherNow(w);
                    }}
                    className={`py-1.5 text-xs font-semibold ${
                      saveData.settings.weatherLock === w
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-[#1c2636] text-slate-200 hover:bg-[#2a3850]'
                    }`}
                  >
                    {w === 'clear' ? 'Nắng đẹp' : w === 'cloudy' ? 'Nhiều mây' : 'Mưa rào'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-slate-300">Chất lượng đồ họa</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdateSettings({ graphicsQuality: q })}
                    className={`py-1.5 text-xs font-semibold ${
                      saveData.settings.graphicsQuality === q
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#1c2636] text-slate-200 hover:bg-[#2a3850]'
                    }`}
                  >
                    {q === 'low' ? 'Thấp' : q === 'medium' ? 'Vừa' : 'Cao'}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {saveData.settings.graphicsQuality === 'low'
                  ? 'Siêu mượt cho máy yếu: tắt bóng đổ & chi tiết nhỏ, tối ưu 60 FPS.'
                  : saveData.settings.graphicsQuality === 'medium'
                  ? 'Cân bằng đẹp & mượt: bóng đổ 1024px, tầm nhìn trung bình, bụi lốp xe.'
                  : 'Đẹp tối đa: độ nét cao, bóng đổ 1536px, tầm nhìn xa đầy đủ.'}
              </p>
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={onResetGame}
                className="flex items-center gap-1.5 text-xs font-semibold text-rose-400 hover:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Đặt lại tiến trình
              </button>
              <button
                type="button"
                onClick={onClose}
                className="bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Xong
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

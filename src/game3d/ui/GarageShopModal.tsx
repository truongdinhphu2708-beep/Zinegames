import React, { useState } from 'react';
import {
  Award,
  Check,
  Fuel,
  Palette,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  BIKE_CATALOG,
  formatVnd,
  PAINT_CATALOG,
  SIM_ACHIEVEMENTS,
  SIM_UPGRADE_TRACKS,
  TRIM_CATALOG,
} from '../storage/simStorage';
import { PlayerBikeId, SimProgressState, TrimStyleId } from '../types';

interface GarageShopModalProps {
  simState: SimProgressState;
  onClose: () => void;
  onSelectOrBuyBike: (id: PlayerBikeId) => void;
  onSelectOrBuyPaint: (id: string) => void;
  onSelectOrBuyTrim: (id: TrimStyleId) => void;
  onUpgrade: (track: 'engine' | 'brakes' | 'fuelTank' | 'cargoBox') => void;
  onQuickService: (service: 'refuel' | 'repair') => void;
}

type GarageTab = 'bikes' | 'upgrades' | 'customize' | 'achievements';

export const GarageShopModal: React.FC<GarageShopModalProps> = ({
  simState,
  onClose,
  onSelectOrBuyBike,
  onSelectOrBuyPaint,
  onSelectOrBuyTrim,
  onUpgrade,
  onQuickService,
}) => {
  const [tab, setTab] = useState<GarageTab>('bikes');

  const getAchProgress = (metric: (typeof SIM_ACHIEVEMENTS)[number]['metric']) => {
    if (metric === 'ordersCompleted') return simState.ordersCompleted;
    if (metric === 'perfectDeliveries') return simState.perfectDeliveries;
    if (metric === 'moneyVnd') return simState.moneyVnd;
    return simState.ownedBikeIds.length;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0F172A] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3">
          <div>
            <h2 className="text-lg font-extrabold text-amber-400">
              Gara & Cửa Hàng Xe Máy 3D
            </h2>
            <p className="text-xs text-slate-400">
              Mua xe phân khối lớn hơn, sơn màu PBR & nâng cấp phụ tùng
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3 py-1.5 text-sm font-black text-emerald-300">
              {formatVnd(simState.moneyVnd)}
            </div>
            <button
              type="button"
              onClick={() => onQuickService('refuel')}
              disabled={simState.fuelPct >= 99 || simState.moneyVnd < 20000}
              className="flex items-center gap-1 rounded-xl border border-rose-500/50 bg-rose-950/60 px-2.5 py-1.5 text-xs font-bold text-rose-200 disabled:opacity-45"
            >
              <Fuel className="h-3.5 w-3.5" />
              <span>Đổ đầy xăng (20k)</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickService('repair')}
              disabled={simState.bikeHealthPct >= 99 || simState.moneyVnd < 35000}
              className="flex items-center gap-1 rounded-xl border border-sky-500/50 bg-sky-950/60 px-2.5 py-1.5 text-xs font-bold text-sky-200 disabled:opacity-45"
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Sửa xe (35k)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-800 bg-slate-900/60 px-4 py-2 overflow-x-auto">
          {[
            { id: 'bikes' as const, label: 'Xe Máy Giao Hàng', icon: Sparkles },
            { id: 'upgrades' as const, label: 'Nâng Cấp Động Cơ', icon: Wrench },
            { id: 'customize' as const, label: 'Sơn & Thùng Xe', icon: Palette },
            { id: 'achievements' as const, label: 'Thành Tựu', icon: Award },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'bikes' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {BIKE_CATALOG.map((bike) => {
                const owned = simState.ownedBikeIds.includes(bike.id);
                const equipped = simState.selectedBikeId === bike.id;
                const canAfford = simState.moneyVnd >= bike.priceVnd;
                return (
                  <div
                    key={bike.id}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                      equipped
                        ? 'border-amber-400 bg-amber-950/25'
                        : 'border-slate-700 bg-slate-900/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-black text-white">{bike.name}</h3>
                          <p className="mt-0.5 text-xs text-slate-400">{bike.subtitle}</p>
                        </div>
                        {equipped && (
                          <span className="rounded-lg bg-amber-500 px-2 py-0.5 text-[10px] font-black text-slate-950">
                            ĐANG LÁI
                          </span>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-950/60 p-2 text-[11px]">
                        <div>
                          <span className="text-slate-400">Tốc độ</span>
                          <div className="font-bold text-sky-300">{bike.topSpeedKmh} km/h</div>
                        </div>
                        <div>
                          <span className="text-slate-400">Thùng hàng</span>
                          <div className="font-bold text-emerald-300">{bike.cargoCapacity} ô</div>
                        </div>
                        <div>
                          <span className="text-slate-400">Thưởng đơn</span>
                          <div className="font-bold text-amber-300">+{bike.payoutBonusPct}%</div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={() => onSelectOrBuyBike(bike.id)}
                      className={`mt-3 w-full rounded-xl py-2 text-xs font-extrabold ${
                        equipped
                          ? 'bg-emerald-600 text-white'
                          : owned
                          ? 'bg-slate-700 text-white hover:bg-slate-600'
                          : canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {equipped
                        ? 'Đang sử dụng'
                        : owned
                        ? 'Chọn xe này'
                        : `Mua · ${formatVnd(bike.priceVnd)}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SIM_UPGRADE_TRACKS.map((track) => {
                const lv = simState.upgrades[track.id];
                const isMax = lv >= 5;
                const nextCost = isMax ? null : track.costsVnd[lv];
                const canAfford = nextCost !== null && simState.moneyVnd >= nextCost;
                return (
                  <div
                    key={track.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-700 bg-slate-900/80 p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-black text-white">{track.name}</h3>
                        <span className="text-xs font-bold text-amber-400">
                          Cấp {lv}/5
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{track.desc}</p>
                      <div className="mt-3 flex gap-1.5">
                        {[1, 2, 3, 4, 5].map((step) => (
                          <div
                            key={step}
                            className={`h-2 flex-1 rounded ${
                              step <= lv ? 'bg-amber-400' : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => onUpgrade(track.id)}
                      className={`mt-3 w-full rounded-xl py-2 text-xs font-extrabold ${
                        isMax
                          ? 'bg-emerald-900/60 text-emerald-300'
                          : canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {isMax
                        ? 'Đã đạt tối đa'
                        : `Nâng Cấp ${lv + 1} · ${formatVnd(nextCost ?? 0)}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'customize' && (
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Màu Sơn Xe (PBR Clearcoat)
                </h3>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {PAINT_CATALOG.map((p) => {
                    const owned = simState.ownedPaintIds.includes(p.id);
                    const active = simState.selectedPaintId === p.id;
                    const canAfford = simState.moneyVnd >= p.priceVnd;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onSelectOrBuyPaint(p.id)}
                        className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left ${
                          active
                            ? 'border-amber-400 bg-amber-950/30'
                            : 'border-slate-700 bg-slate-900/80'
                        }`}
                      >
                        <span
                          className="h-8 w-8 shrink-0 rounded-lg border border-white/25"
                          style={{ backgroundColor: p.cssHex }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-white">{p.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {active ? 'Đang dùng' : owned ? 'Đã sở hữu' : formatVnd(p.priceVnd)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Phụ Kiện & Trang Trí Thùng Hàng
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {TRIM_CATALOG.map((t) => {
                    const owned = simState.ownedTrimIds.includes(t.id);
                    const active = simState.selectedTrimId === t.id;
                    const canAfford = simState.moneyVnd >= t.priceVnd;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onSelectOrBuyTrim(t.id)}
                        className={`flex items-center justify-between rounded-xl border p-3 text-left ${
                          active
                            ? 'border-amber-400 bg-amber-950/30'
                            : 'border-slate-700 bg-slate-900/80'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-white">{t.name}</div>
                          <div className="text-[11px] text-slate-400">{t.desc}</div>
                        </div>
                        <span className="ml-2 shrink-0 text-xs font-extrabold text-amber-300">
                          {active ? (
                            <Check className="h-4 w-4 text-emerald-400" />
                          ) : owned ? (
                            'Chọn'
                          ) : (
                            formatVnd(t.priceVnd)
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SIM_ACHIEVEMENTS.map((ach) => {
                const cur = getAchProgress(ach.metric);
                const done = cur >= ach.target || simState.unlockedAchievements.includes(ach.id);
                const pct = Math.min(100, Math.round((cur / ach.target) * 100));
                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl border p-3 ${
                      done
                        ? 'border-emerald-500/50 bg-emerald-950/25'
                        : 'border-slate-700 bg-slate-900/75'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-white">{ach.title}</span>
                      <span
                        className={`text-[11px] font-bold ${
                          done ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {done ? 'Hoàn thành' : `${pct}%`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{ach.desc}</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full ${done ? 'bg-emerald-400' : 'bg-amber-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

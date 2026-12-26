import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Check,
  ChevronLeft,
  Clock,
  CloudFog,
  CloudRain,
  Coins,
  Flame,
  Lock,
  Magnet,
  Moon,
  PackageCheck,
  Palette,
  Play,
  Shield,
  Sparkles,
  Star,
  Sun,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  SHIPPER_ACHIEVEMENTS,
  SHIPPER_BOOSTERS,
  SHIPPER_MISSIONS,
  SHIPPER_PAINTS,
  SHIPPER_TRIMS,
  SHIPPER_VEHICLES,
  SHIPPER_ZONES,
  ShipperBoosterId,
  ShipperMissionConfig,
  ShipperTrimId,
  ShipperVehicleId,
  ShipperWeather,
  ShipperZoneId,
  UPGRADE_TRACKS,
  WEATHER_CONFIG,
} from '../../data/tetShipperData';
import {
  ShipperProgressionState,
  getAchievementStatValue,
  getEffectiveVehicleStats,
  getTotalStarsEarned,
  getUpgradeCost,
  isMissionUnlocked,
  xpForNextLevel,
} from '../../utils/tetShipperStorage';
import { playUiSound } from '../../utils/soundEffects';
import { VehiclePreviewCanvas } from './VehiclePreviewCanvas';

export function WeatherIcon({
  weather,
  className = 'w-3.5 h-3.5',
}: {
  weather: ShipperWeather;
  className?: string;
}) {
  if (weather === 'rain') return <CloudRain className={`${className} text-sky-300`} aria-hidden="true" />;
  if (weather === 'night') return <Moon className={`${className} text-indigo-300`} aria-hidden="true" />;
  if (weather === 'fog') return <CloudFog className={`${className} text-slate-300`} aria-hidden="true" />;
  return <Sun className={`${className} text-amber-300`} aria-hidden="true" />;
}

interface MissionSelectOverlayProps {
  progression: ShipperProgressionState;
  selectedZoneId: ShipperZoneId;
  onSelectZone: (zoneId: ShipperZoneId) => void;
  onLaunchMission: (mission: ShipperMissionConfig) => void;
  onToggleArmBooster: (id: ShipperBoosterId) => void;
  onBack: () => void;
}

export const MissionSelectOverlay: React.FC<MissionSelectOverlayProps> = ({
  progression,
  selectedZoneId,
  onSelectZone,
  onLaunchMission,
  onToggleArmBooster,
  onBack,
}) => {
  const activeZone = SHIPPER_ZONES.find((z) => z.id === selectedZoneId) ?? SHIPPER_ZONES[0];
  const zoneMissions = SHIPPER_MISSIONS.filter((m) => m.zoneId === activeZone.id);
  const totalStars = getTotalStarsEarned(progression);
  const maxStars = SHIPPER_MISSIONS.length * 3;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="my-auto w-full max-w-4xl mx-auto rounded-2xl bg-[#110822]/94 backdrop-blur-md border border-amber-300/30 p-3 sm:p-4 shadow-2xl max-h-[79dvh] flex flex-col gap-2.5 text-white"
    >
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              onBack();
            }}
            className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Quay lại</span>
          </button>
          <div>
            <h2 className="font-display text-base sm:text-lg font-black text-amber-300 leading-tight">
              Chọn Khu Vực &amp; Nhiệm Vụ Giao Tết
            </h2>
            <p className="text-[11px] text-amber-100/75">
              Tổng sao: <span className="font-mono font-bold text-amber-300">{totalStars}/{maxStars}</span> · Cấp độ{' '}
              <span className="font-mono font-bold text-emerald-300">{progression.level}</span>
            </p>
          </div>
        </div>

        {/* Quick Pre-run Armed Boosters Toggle */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {SHIPPER_BOOSTERS.map((b) => {
            const count = progression.boosters[b.id];
            const armed = progression.armedBoosters[b.id] && count > 0;
            return (
              <button
                key={b.id}
                type="button"
                disabled={count <= 0}
                onClick={() => {
                  playUiSound('select');
                  onToggleArmBooster(b.id);
                }}
                title={b.desc}
                className={`min-h-[36px] px-2.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                  count <= 0
                    ? 'bg-white/5 border-white/10 text-white/35 cursor-not-allowed'
                    : armed
                    ? 'bg-emerald-500 border-emerald-300 text-slate-950 cursor-pointer shadow-md'
                    : 'bg-white/10 hover:bg-white/15 border-white/20 text-white cursor-pointer'
                }`}
              >
                {b.id === 'startShield' ? (
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                ) : b.id === 'startMagnet' ? (
                  <Magnet className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{b.shortName}</span>
                <span className="font-mono opacity-80">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 Map Zone Tabs */}
      <div className="grid grid-cols-5 gap-1.5 shrink-0">
        {SHIPPER_ZONES.map((z) => {
          const isSelected = z.id === activeZone.id;
          const zMissions = SHIPPER_MISSIONS.filter((m) => m.zoneId === z.id);
          const zStars = zMissions.reduce(
            (sum, m) => sum + (progression.missionStars[m.id] ?? 0),
            0
          );
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => {
                playUiSound('tap');
                onSelectZone(z.id);
              }}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg'
                  : 'bg-white/8 hover:bg-white/15 text-white border-white/15'
              }`}
            >
              <span className="text-[11px] font-extrabold truncate block">{z.shortName}</span>
              <span
                className={`text-[10px] font-mono font-bold inline-flex items-center gap-0.5 ${
                  isSelected ? 'text-slate-900' : 'text-amber-300'
                }`}
              >
                <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                {zStars}/{zMissions.length * 3}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Zone Banner + Mission List */}
      <div className="overflow-y-auto pr-1 space-y-2">
        <div className="relative rounded-xl overflow-hidden border border-white/15 bg-black/40 p-2.5 flex items-center justify-between gap-3">
          <img
            src={activeZone.bgSrc}
            alt={activeZone.name}
            referrerPolicy="no-referrer"
            className="w-16 h-11 rounded-lg object-cover shrink-0 border border-white/20"
          />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-sm font-black text-white truncate">
              {activeZone.name}
            </h3>
            <p className="text-[11px] text-amber-100/80 truncate">{activeZone.tagline}</p>
          </div>
          <span className="text-[10px] font-mono text-emerald-300 hidden sm:inline shrink-0">
            {activeZone.dropOffLocations.length} điểm giao đặc trưng
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {zoneMissions.map((m) => {
            const unlocked = isMissionUnlocked(progression, m.orderIndex);
            const starsEarned = progression.missionStars[m.id] ?? 0;
            const bestMissionScore = progression.missionBestScores[m.id] ?? 0;
            const weatherCfg = WEATHER_CONFIG[m.weather];

            return (
              <div
                key={m.id}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                  unlocked
                    ? 'bg-white/8 border-white/15'
                    : 'bg-black/35 border-white/10 opacity-75'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] font-black text-amber-300">
                      MÀN {m.orderIndex}
                    </span>
                    <div className="flex items-center gap-0.5" aria-label={`${starsEarned} sao`}>
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= starsEarned
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-white/20'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>
                  <h4 className="font-display text-sm font-extrabold text-white leading-snug">
                    {m.title}
                  </h4>
                  <p className="text-[11px] text-white/75 leading-snug">{m.subtitle}</p>
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1.5 text-[10px] text-white/85 bg-black/30 rounded-lg p-2">
                    <span className="inline-flex items-center gap-1">
                      <PackageCheck className="w-3 h-3 text-emerald-300 shrink-0" aria-hidden="true" />
                      Giao {m.ordersTarget} đơn
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-sky-300 shrink-0" aria-hidden="true" />
                      {m.durationSec} giây
                    </span>
                    <span className="inline-flex items-center gap-1 col-span-2">
                      <WeatherIcon weather={m.weather} className="w-3 h-3 shrink-0" />
                      {weatherCfg.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-amber-300 font-bold">
                      +{m.rewardCoins} Xu · +{m.rewardXp} XP
                    </span>
                    {bestMissionScore > 0 && (
                      <span className="text-white/60">Kỷ lục: {bestMissionScore}</span>
                    )}
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onLaunchMission(m)}
                      className="w-full min-h-[40px] rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md hover:brightness-105"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>NHẬN ĐƠN CHẠY</span>
                    </button>
                  ) : (
                    <div className="w-full min-h-[40px] rounded-xl bg-white/5 border border-white/10 text-white/55 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Đạt 1★ Màn {m.orderIndex - 1}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};

interface GarageShopOverlayProps {
  progression: ShipperProgressionState;
  onBuyOrEquipVehicle: (vehicleId: ShipperVehicleId) => void;
  onUpgradeStat: (trackId: 'speed' | 'armor' | 'cargo') => void;
  onBuyOrEquipPaint: (paintId: string) => void;
  onBuyOrEquipTrim: (trimId: ShipperTrimId) => void;
  onBuyBooster: (boosterId: ShipperBoosterId) => void;
  onToggleArmBooster: (boosterId: ShipperBoosterId) => void;
  onBack: () => void;
}

export const GarageShopOverlay: React.FC<GarageShopOverlayProps> = ({
  progression,
  onBuyOrEquipVehicle,
  onUpgradeStat,
  onBuyOrEquipPaint,
  onBuyOrEquipTrim,
  onBuyBooster,
  onToggleArmBooster,
  onBack,
}) => {
  const [shopTab, setShopTab] = useState<'vehicles' | 'upgrades' | 'style' | 'boosters'>('vehicles');
  const stats = getEffectiveVehicleStats(progression);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="my-auto w-full max-w-4xl mx-auto rounded-2xl bg-[#110822]/94 backdrop-blur-md border border-amber-300/30 p-3 sm:p-4 shadow-2xl max-h-[79dvh] flex flex-col gap-2.5 text-white"
    >
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              onBack();
            }}
            className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Quay lại</span>
          </button>
          <h2 className="font-display text-base sm:text-lg font-black text-amber-300">
            Cửa Hàng &amp; Gara Độ Xe Tết
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl bg-amber-400/15 border border-amber-300/40 px-3 py-1.5">
          <Coins className="w-4 h-4 text-amber-300" aria-hidden="true" />
          <span className="font-mono text-sm font-black text-amber-300 tabular-nums">
            {progression.shipperCoins} Xu Shipper
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-3 overflow-hidden flex-1 min-h-0">
        {/* Left Live Vehicle Showcase */}
        <div className="rounded-xl bg-black/40 border border-white/15 p-3 flex sm:flex-col items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-col items-center text-center">
            <VehiclePreviewCanvas
              vehicle={stats.vehicle}
              paint={stats.paint}
              trim={stats.trim.id}
              cargoCount={stats.maxCargo}
              className="w-28 h-22 sm:w-36 sm:h-28"
            />
            <p className="font-display text-sm font-black text-white mt-1">{stats.vehicle.name}</p>
            <p className="text-[10px] text-amber-200/80">
              {stats.paint.name} · {stats.trim.name}
            </p>
          </div>

          <div className="w-full space-y-1.5 text-[11px] bg-white/5 rounded-xl p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-white/75">Tốc độ lái</span>
              <span className="font-mono font-bold text-sky-300">
                {Math.round(stats.speedMult * 100)}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/75">Giáp chịu đụng</span>
              <span className="font-mono font-bold text-amber-300">
                +{stats.maxLivesBonus} Mũ
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/75">Khoang hàng</span>
              <span className="font-mono font-bold text-emerald-300">
                {stats.maxCargo} Kiện
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/75">Thưởng Xu</span>
              <span className="font-mono font-bold text-yellow-300">
                +{stats.vehicle.coinBonusPct}%
              </span>
            </div>
          </div>
        </div>

        {/* Right Shop Tabs & Items */}
        <div className="flex flex-col gap-2 min-h-0 overflow-hidden">
          <div className="grid grid-cols-4 gap-1.5 shrink-0">
            {[
              { id: 'vehicles' as const, label: 'Mua Xe', icon: PackageCheck },
              { id: 'upgrades' as const, label: 'Nâng Cấp', icon: Wrench },
              { id: 'style' as const, label: 'Màu & Đèn', icon: Palette },
              { id: 'boosters' as const, label: 'Vật Phẩm', icon: Sparkles },
            ].map((t) => {
              const Icon = t.icon;
              const active = shopTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    setShopTab(t.id);
                  }}
                  className={`min-h-[40px] px-2 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow-md'
                      : 'bg-white/10 hover:bg-white/15 text-white/85'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="overflow-y-auto pr-1 space-y-2 flex-1">
            {shopTab === 'vehicles' &&
              SHIPPER_VEHICLES.map((v) => {
                const owned = progression.ownedVehicleIds.includes(v.id);
                const equipped = progression.selectedVehicleId === v.id;
                const canAfford = progression.shipperCoins >= v.price;

                return (
                  <div
                    key={v.id}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-3 ${
                      equipped
                        ? 'bg-amber-400/15 border-amber-300/60'
                        : 'bg-white/6 border-white/12'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-extrabold text-white truncate">
                          {v.name}
                        </h3>
                        {equipped && (
                          <span className="text-[10px] font-bold text-emerald-300 inline-flex items-center gap-0.5">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Đang dùng
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-white/75">{v.subtitle}</p>
                      <div className="flex items-center gap-2.5 text-[10px] font-mono text-amber-200/90 pt-0.5 flex-wrap">
                        <span>Tốc độ +{Math.round(v.speedBonus * 100)}%</span>
                        <span>Giáp +{v.bonusArmor}</span>
                        <span>Khoang +{v.bonusCargo}</span>
                        <span>Xu +{v.coinBonusPct}%</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={() => onBuyOrEquipVehicle(v.id)}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold shrink-0 whitespace-nowrap transition-colors ${
                        equipped
                          ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 cursor-default'
                          : owned
                          ? 'bg-white/15 hover:bg-white/25 text-white cursor-pointer'
                          : canAfford
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow-md'
                          : 'bg-white/5 text-white/35 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? 'Đang Chọn' : owned ? 'Chọn Xe' : `Mua · ${v.price} Xu`}
                    </button>
                  </div>
                );
              })}

            {shopTab === 'upgrades' &&
              UPGRADE_TRACKS.map((track) => {
                const curLv = progression.upgrades[track.id];
                const nextCost = getUpgradeCost(track.id, curLv);
                const isMax = nextCost === null;
                const canAfford = !isMax && progression.shipperCoins >= nextCost;

                return (
                  <div
                    key={track.id}
                    className="rounded-xl bg-white/6 border border-white/12 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-extrabold text-white">
                          {track.name}{' '}
                          <span className="font-mono text-xs text-amber-300">
                            (Cấp {curLv}/{track.maxLevel})
                          </span>
                        </h3>
                        <p className="text-[11px] text-white/75">{track.desc}</p>
                      </div>

                      <button
                        type="button"
                        disabled={isMax || !canAfford}
                        onClick={() => onUpgradeStat(track.id)}
                        className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold shrink-0 whitespace-nowrap ${
                          isMax
                            ? 'bg-emerald-500/25 text-emerald-300 cursor-default'
                            : canAfford
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow-md'
                            : 'bg-white/5 text-white/35 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'Tối Đa' : `Nâng · ${nextCost} Xu`}
                      </button>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((lv) => (
                        <div
                          key={lv}
                          className={`h-2 rounded-full ${
                            lv <= curLv ? 'bg-amber-400' : 'bg-white/12'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}

            {shopTab === 'style' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-amber-200">Màu Sơn Phiên Bản Tết</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {SHIPPER_PAINTS.map((p) => {
                      const owned = progression.ownedPaintIds.includes(p.id);
                      const equipped = progression.selectedPaintId === p.id;
                      const canAfford = progression.shipperCoins >= p.price;

                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={!owned && !canAfford}
                          onClick={() => onBuyOrEquipPaint(p.id)}
                          className={`min-h-[54px] rounded-xl border p-2 text-left flex items-center gap-2 transition-all ${
                            equipped
                              ? 'bg-amber-400/20 border-amber-300 cursor-pointer'
                              : owned || canAfford
                              ? 'bg-white/8 hover:bg-white/15 border-white/15 cursor-pointer'
                              : 'bg-white/5 border-white/10 opacity-45 cursor-not-allowed'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-full border-2 shrink-0"
                            style={{ backgroundColor: p.primary, borderColor: p.accent }}
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-white truncate">{p.name}</p>
                            <p className="text-[10px] font-mono text-amber-300">
                              {equipped ? 'Đang dùng' : owned ? 'Đã có' : `${p.price} Xu`}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-amber-200">Phụ Kiện Ngoại Hình Xe</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SHIPPER_TRIMS.map((tr) => {
                      const owned = progression.ownedTrimIds.includes(tr.id);
                      const equipped = progression.selectedTrimId === tr.id;
                      const canAfford = progression.shipperCoins >= tr.price;

                      return (
                        <div
                          key={tr.id}
                          className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                            equipped
                              ? 'bg-amber-400/15 border-amber-300/60'
                              : 'bg-white/6 border-white/12'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white">{tr.name}</p>
                            <p className="text-[10px] text-white/70">{tr.desc}</p>
                          </div>
                          <button
                            type="button"
                            disabled={!owned && !canAfford}
                            onClick={() => onBuyOrEquipTrim(tr.id)}
                            className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold shrink-0 whitespace-nowrap ${
                              equipped
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : owned
                                ? 'bg-white/15 hover:bg-white/25 text-white cursor-pointer'
                                : canAfford
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                : 'bg-white/5 text-white/35 cursor-not-allowed'
                            }`}
                          >
                            {equipped ? 'Đang gắn' : owned ? 'Gắn lên' : `${tr.price} Xu`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {shopTab === 'boosters' && (
              <div className="space-y-2">
                {SHIPPER_BOOSTERS.map((b) => {
                  const qty = progression.boosters[b.id];
                  const armed = progression.armedBoosters[b.id] && qty > 0;
                  const canAfford = progression.shipperCoins >= b.price;

                  return (
                    <div
                      key={b.id}
                      className="rounded-xl bg-white/6 border border-white/12 p-3 flex items-center justify-between gap-3 flex-wrap"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-sm font-extrabold text-white">
                            {b.name}
                          </h3>
                          <span className="font-mono text-xs font-bold text-amber-300">
                            Đang có: {qty}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/75 mt-0.5">{b.desc}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={qty <= 0}
                          onClick={() => {
                            playUiSound('select');
                            onToggleArmBooster(b.id);
                          }}
                          className={`min-h-[38px] px-2.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                            qty <= 0
                              ? 'bg-white/5 text-white/30 cursor-not-allowed'
                              : armed
                              ? 'bg-emerald-400 text-slate-950 cursor-pointer'
                              : 'bg-white/15 hover:bg-white/25 text-white cursor-pointer'
                          }`}
                        >
                          {armed ? 'Đã Trang Bị' : 'Mang Vào Trận'}
                        </button>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyBooster(b.id)}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold whitespace-nowrap ${
                            canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                              : 'bg-white/5 text-white/35 cursor-not-allowed'
                          }`}
                        >
                          Mua · {b.price} Xu
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

interface DailyAchievementsOverlayProps {
  progression: ShipperProgressionState;
  onClaimDaily: (questId: string) => void;
  onClaimAchievement: (achId: string) => void;
  onBack: () => void;
}

export const DailyAchievementsOverlay: React.FC<DailyAchievementsOverlayProps> = ({
  progression,
  onClaimDaily,
  onClaimAchievement,
  onBack,
}) => {
  const [subTab, setSubTab] = useState<'daily' | 'achievements'>('daily');
  const nextLvXp = xpForNextLevel(progression.level);
  const xpPct = Math.min(100, Math.round((progression.xp / nextLvXp) * 100));

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="my-auto w-full max-w-3xl mx-auto rounded-2xl bg-[#110822]/94 backdrop-blur-md border border-amber-300/30 p-3 sm:p-4 shadow-2xl max-h-[79dvh] flex flex-col gap-2.5 text-white"
    >
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              onBack();
            }}
            className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Quay lại</span>
          </button>
          <div>
            <h2 className="font-display text-base sm:text-lg font-black text-amber-300">
              Nhiệm Vụ Hàng Ngày &amp; Thành Tích
            </h2>
            <p className="text-[11px] text-white/75">
              Cấp độ Shipper <span className="font-mono font-bold text-emerald-300">{progression.level}</span> ·{' '}
              <span className="font-mono">{progression.xp}/{nextLvXp} XP</span>
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/10">
          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              setSubTab('daily');
            }}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              subTab === 'daily' ? 'bg-amber-400 text-slate-950' : 'text-white/80'
            }`}
          >
            Hàng Ngày
          </button>
          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              setSubTab('achievements');
            }}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              subTab === 'achievements' ? 'bg-emerald-400 text-slate-950' : 'text-white/80'
            }`}
          >
            Thành Tích ({progression.claimedAchievements.length}/{SHIPPER_ACHIEVEMENTS.length})
          </button>
        </div>
      </div>

      {/* XP Bar */}
      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden shrink-0">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-[width] duration-300"
          style={{ width: `${xpPct}%` }}
        />
      </div>

      <div className="overflow-y-auto pr-1 space-y-2">
        {subTab === 'daily'
          ? progression.daily.quests.map((q) => {
              const done = q.progress >= q.target;
              const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
              return (
                <div
                  key={q.id}
                  className="rounded-xl bg-white/7 border border-white/15 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
                        <span>{q.title}</span>
                      </p>
                      <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                        {Math.min(q.progress, q.target)}/{q.target}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-mono text-emerald-300">
                      Thưởng: +{q.rewardCoins} Xu · +{q.rewardXp} XP
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!done || q.claimed}
                    onClick={() => onClaimDaily(q.id)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold shrink-0 whitespace-nowrap ${
                      q.claimed
                        ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                        : done
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow-md'
                        : 'bg-white/5 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    {q.claimed ? 'Đã Nhận' : done ? 'Nhận Thưởng' : 'Đang Làm'}
                  </button>
                </div>
              );
            })
          : SHIPPER_ACHIEVEMENTS.map((ach) => {
              const cur = getAchievementStatValue(progression, ach.statKey);
              const unlocked = cur >= ach.target;
              const claimed = progression.claimedAchievements.includes(ach.id);
              const pct = Math.min(100, Math.round((cur / ach.target) * 100));

              return (
                <div
                  key={ach.id}
                  className="rounded-xl bg-white/7 border border-white/15 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5">
                        {claimed ? (
                          <Trophy className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                        ) : (
                          <Award className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                        )}
                        <span>{ach.title}</span>
                      </p>
                      <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                        {Math.min(cur, ach.target)}/{ach.target}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/70">{ach.desc}</p>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-mono text-amber-300">
                      +{ach.rewardCoins} Xu · +{ach.rewardXp} XP
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked || claimed}
                    onClick={() => onClaimAchievement(ach.id)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold shrink-0 whitespace-nowrap ${
                      claimed
                        ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                        : unlocked
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow-md'
                        : 'bg-white/5 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Đã Đạt' : unlocked ? 'Nhận Quà' : 'Chưa Đủ'}
                  </button>
                </div>
              );
            })}
      </div>
    </motion.div>
  );
};

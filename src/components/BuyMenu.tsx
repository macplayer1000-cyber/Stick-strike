import React, { useState } from 'react';
import { X } from 'lucide-react';
import { HudSnapshot, UtilityId, WeaponId } from '../game/types';
import {
  BUYABLE_WEAPONS,
  DEFUSE_KIT_PRICE,
  getWeaponDisplayName,
  KEVLAR_HELMET_PRICE,
  KEVLAR_PRICE,
  MAX_UTILITIES,
  UTILITIES,
  WEAPONS,
} from '../game/weapons';

interface BuyMenuProps {
  hud: HudSnapshot;
  onBuyWeapon: (id: WeaponId) => void;
  onBuyGear: (kind: 'kevlar' | 'kevlar_helmet' | 'defuse_kit' | UtilityId) => void;
  onClose: () => void;
}

type BuyTab = 'all' | 'pistol' | 'smg' | 'heavy' | 'rifle';

const BUY_TABS: Array<{ id: BuyTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pistol', label: 'Pistols' },
  { id: 'smg', label: 'SMGs' },
  { id: 'heavy', label: 'Shotguns & LMG' },
  { id: 'rifle', label: 'Rifles & Snipers' },
];

export const BuyMenu: React.FC<BuyMenuProps> = ({
  hud,
  onBuyWeapon,
  onBuyGear,
  onClose,
}) => {
  const { player } = hud;
  const isDm = hud.gameMode !== 'defusal';
  const [tab, setTab] = useState<BuyTab>('all');

  const availableWeapons = BUYABLE_WEAPONS.filter((id) => {
    const def = WEAPONS[id];
    return isDm || !def.teamRestriction || def.teamRestriction === player.team;
  });

  const pistolWeapons = availableWeapons.filter(
    (id) => WEAPONS[id].category === 'pistol'
  );
  const smgWeapons = availableWeapons.filter(
    (id) => WEAPONS[id].category === 'smg'
  );
  const heavyWeapons = availableWeapons.filter(
    (id) =>
      WEAPONS[id].category === 'shotgun' || WEAPONS[id].category === 'lmg'
  );
  const rifleSniperWeapons = availableWeapons.filter(
    (id) =>
      WEAPONS[id].category === 'rifle' || WEAPONS[id].category === 'sniper'
  );

  const helmetCost =
    player.armor >= 100 && !player.hasHelmet ? 350 : KEVLAR_HELMET_PRICE;

  const sections: Array<{ title: string; ids: WeaponId[] }> = [];
  if (tab === 'all' || tab === 'pistol') {
    sections.push({ title: 'Pistols', ids: pistolWeapons });
  }
  if (tab === 'all' || tab === 'smg') {
    sections.push({ title: 'SMGs', ids: smgWeapons });
  }
  if (tab === 'all' || tab === 'heavy') {
    sections.push({ title: 'Shotguns & Machine Guns', ids: heavyWeapons });
  }
  if (tab === 'all' || tab === 'rifle') {
    sections.push({ title: 'Rifles & Snipers', ids: rifleSniperWeapons });
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-white/15 bg-[#12161f] p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              {isDm ? 'Deathmatch Armory' : 'Tactical Armory'}
            </h2>
            <div className="text-xs text-slate-400">
              {isDm ? (
                <span>
                  {hud.gameMode === 'ffa' ? 'Free-For-All' : 'Team Deathmatch'} · Free Loadout · All Weapons Unlocked
                </span>
              ) : (
                <>
                  {player.team === 'CT' ? 'Counter-Terrorist Loadout' : 'Terrorist Loadout'} ·{' '}
                  <span className="font-mono-num font-bold text-emerald-400">
                    ${player.money.toLocaleString()}
                  </span>{' '}
                  ·{' '}
                  <span className="font-mono-num text-slate-300">
                    Made ${player.totalMoneyEarned.toLocaleString()}
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="mb-4 flex flex-wrap gap-1.5">
          {BUY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Firearms */}
          <div className="md:col-span-2 space-y-4">
            {sections.map((section) => (
              <div key={section.title}>
                <div className="mb-2 text-xs font-semibold text-slate-400">
                  {section.title}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {section.ids.map((id) => {
                    const w = WEAPONS[id];
                    const cost = isDm ? 0 : w.price;
                    const canAfford = player.money >= cost;
                    const equipped = player.weaponId === id;
                    const tags: string[] = [];
                    if (w.category === 'lmg') tags.push('LMG');
                    else tags.push(w.automatic ? 'Auto' : 'Semi');
                    if (w.silenced) tags.push('Silenced');
                    if (w.scopeZoom) tags.push('Scoped');
                    tags.push(`${w.magSize} rd`);

                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!canAfford || equipped}
                        onClick={() => onBuyWeapon(id)}
                        className={`flex min-h-[60px] flex-col justify-between rounded-md border p-2.5 text-left transition-colors ${
                          equipped
                            ? 'border-emerald-400/50 bg-emerald-500/15'
                            : canAfford
                            ? 'border-white/15 bg-white/[0.04] hover:border-amber-400/60 hover:bg-amber-500/10'
                            : 'border-white/5 bg-white/[0.01] opacity-45 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-bold tracking-wide text-white truncate">
                            {getWeaponDisplayName(id)}
                          </span>
                          <span className="font-mono-num text-sm font-bold text-emerald-400 shrink-0">
                            {isDm ? 'Free' : `$${w.price.toLocaleString()}`}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span className="truncate">{tags.join(' · ')}</span>
                          <span className="font-mono-num shrink-0">
                            DMG {w.pellets ? `${w.damage}x${w.pellets}` : w.damage} · PEN{' '}
                            {Math.round(w.armorPen * 100)}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Armor & Utility */}
          <div className="space-y-4">
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-400">
                Protection & Kits
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={player.armor >= 100 || (!isDm && player.money < KEVLAR_PRICE)}
                  onClick={() => onBuyGear('kevlar')}
                  className="flex min-h-[48px] w-full items-center justify-between rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-left text-sm transition-colors hover:border-amber-400/60 hover:bg-amber-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="font-semibold text-white">Kevlar Vest</span>
                  <span className="font-mono-num font-bold text-emerald-400">
                    {isDm ? 'Free' : `$${KEVLAR_PRICE}`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={
                    (player.armor >= 100 && player.hasHelmet) ||
                    (!isDm && player.money < helmetCost)
                  }
                  onClick={() => onBuyGear('kevlar_helmet')}
                  className="flex min-h-[48px] w-full items-center justify-between rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-left text-sm transition-colors hover:border-amber-400/60 hover:bg-amber-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="font-semibold text-white">Kevlar + Helmet</span>
                  <span className="font-mono-num font-bold text-emerald-400">
                    {isDm ? 'Free' : `$${helmetCost}`}
                  </span>
                </button>

                {!isDm && player.team === 'CT' && (
                  <button
                    type="button"
                    disabled={player.hasDefuseKit || player.money < DEFUSE_KIT_PRICE}
                    onClick={() => onBuyGear('defuse_kit')}
                    className="flex min-h-[48px] w-full items-center justify-between rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-left text-sm transition-colors hover:border-blue-400/60 hover:bg-blue-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span className="font-semibold text-white">Defuse Kit</span>
                    <span className="font-mono-num font-bold text-emerald-400">
                      ${DEFUSE_KIT_PRICE}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold text-slate-400">
                Utility ({player.utilities.length}/{MAX_UTILITIES})
              </div>
              <div className="space-y-2">
                {(['smoke', 'flash', 'he', 'molotov', 'incendiary'] as UtilityId[])
                  .filter(
                    (uId) =>
                      isDm ||
                      !UTILITIES[uId].teamRestriction ||
                      UTILITIES[uId].teamRestriction === player.team
                  )
                  .map((uId) => {
                    const u = UTILITIES[uId];
                    const disabled =
                      player.utilities.length >= MAX_UTILITIES ||
                      (!isDm && player.money < u.price);
                    return (
                      <button
                        key={uId}
                        type="button"
                        disabled={disabled}
                        onClick={() => onBuyGear(uId)}
                        className="flex min-h-[46px] w-full items-center justify-between rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-left text-sm transition-colors hover:border-amber-400/60 hover:bg-amber-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <span className="font-semibold text-white">{u.name}</span>
                        <span className="font-mono-num font-bold text-emerald-400">
                          {isDm ? 'Free' : `$${u.price}`}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-md bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
          >
            Done (B)
          </button>
        </div>
      </div>
    </div>
  );
};

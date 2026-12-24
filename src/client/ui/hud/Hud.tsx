import { useShallow } from 'zustand/react/shallow';
import { content } from '../../../content/index.ts';
import type { Slot } from '../../../sim/core/constants.ts';
import type { UnitDef } from '../../../sim/core/defs.ts';
import { useSettings } from '../../app/settings.ts';
import { type HudAbility, useHud } from '../../game/hud.ts';
import { Kit } from '../../game/kit.ts';
import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import { fillText } from '../fillText.ts';
import { icons, lanternPicture, portraits } from '../pictures.ts';
import { Tip, useHover } from '../Tip.tsx';
import { text } from '../text.ts';
import { Badges } from './Badges.tsx';
import { Bag } from './Bag.tsx';
import { Dial, percent } from './Dial.tsx';
import css from './Hud.module.css';
import { StatList } from './StatList.tsx';

const BASIC: readonly Slot[] = ['Q', 'W', 'E', 'R'];
const kit = new Kit();

/** Everything about the own champion, at the bottom of the screen. */
export function Hud({ session }: { session: Session }) {
  const [ready, hero, alive] = useHud(useShallow((state) => [state.ready, state.hero, state.alive]));
  const isMatch = useMatch((state) => state.view !== null);
  const side = useSettings((state) => state.minimapSide);
  if (!ready) return null;
  const champion = content.units[hero];
  return (
    <div className={css.dock} data-minimap={isMatch ? side : undefined}>
      {isMatch && <Badges />}
      <Channel />
      <Notice />
      <div className={css.panel} data-testid="hud" data-fallen={!alive || undefined}>
        {isMatch && <StatList />}
        <Portrait champion={champion} />
        <div className={css.middle}>
          <div className={css.dials}>
            <Passive champion={champion} />
            <Abilities champion={champion} session={session} />
          </div>
          <Bars />
        </div>
        {isMatch && <Bag session={session} />}
      </div>
    </div>
  );
}

function Portrait({ champion }: { champion: UnitDef }) {
  const level = useHud((state) => state.level);
  const back = useMatch(({ view }) =>
    view?.heroes[0].respawnAt ? Math.ceil(view.heroes[0].respawnAt - view.time) : 0,
  );
  const progress = useMatch((state) => state.view?.own.progress ?? 1);
  return (
    <div className={css.portrait}>
      <span className={css.progress} style={percent(progress)} />
      <img src={portraits[champion.look ?? champion.id]} alt="" draggable={false} />
      {back > 0 && <span className={css.back}>{back}</span>}
      <span className={css.level}>{level}</span>
    </div>
  );
}

function Passive({ champion }: { champion: UnitDef }) {
  const gauge = useHud((state) => Math.round(state.gauge * 50) / 50);
  const [hovered, hover] = useHover();
  const passive = champion.passive;
  if (!passive) return null;
  const { name, body } = text.passives[passive.id];
  return (
    <div className={css.passive} {...hover}>
      <span className={css.gauge} style={percent(gauge)} />
      <img src={icons[passive.id]} alt="" draggable={false} />
      {hovered && <Tip about={{ name, body: fillText(body, passive.values) }} facts={[text.match.passive]} />}
    </div>
  );
}

function Abilities({ champion, session }: { champion: UnitDef; session: Session }) {
  const abilities = useHud((state) => state.abilities);
  const hero = useMatch((state) => state.view?.heroes[0] ?? null);
  const learnable = useMatch(useShallow((state) => state.view?.own.learnable ?? []));
  const { abilities: defs } = kit.of(champion, hero);
  const dial = (slot: Slot, size: 'large' | 'normal' | 'small') => {
    const ability = abilities.find((candidate) => candidate.slot === slot);
    const def = defs[slot];
    if (!ability || !def) return null;
    return (
      <Dial
        key={slot}
        def={def}
        size={size}
        picture={icons[def.id]}
        {...stateOf(ability)}
        learnable={learnable.includes(slot)}
        onLearn={session.learn}
        onPress={session.press}
      />
    );
  };
  return (
    <>
      {BASIC.map((slot) => dial(slot, slot === 'R' ? 'large' : 'normal'))}
      <span className={css.gap} />
      {dial('D', 'small')}
      {dial('F', 'small')}
    </>
  );
}

/** Rounded, so that a dial only draws again when the player could see a difference. */
export function stateOf({ slot, rank, remaining, duration, usable }: HudAbility) {
  const step = remaining > 12 ? 4 : 20;
  return { slot, rank, remaining: Math.ceil(remaining * step) / step, duration, usable };
}

/** Lantern and the way home, next to the bag. */
export function Common({ session }: { session: Session }) {
  const abilities = useHud((state) => state.abilities);
  const lanterns = useMatch((state) => state.view?.own.lanterns ?? 0);
  const next = useMatch(({ view }) => (view?.own.lanternAt ? view.own.lanternAt - view.time : 0));
  return content.common.map(({ slot, def }) => {
    const ability = abilities.find((candidate) => candidate.slot === slot);
    if (!ability) return null;
    const state = stateOf(ability);
    const isLantern = slot === 'L';
    if (isLantern && lanterns === 0) {
      state.remaining = Math.max(0, Math.ceil(next));
      state.duration = content.maps[0].match!.rules.lantern.recharge;
    }
    return (
      <Dial
        key={slot}
        def={def}
        size="small"
        picture={isLantern ? lanternPicture : icons[def.id]}
        {...state}
        charges={isLantern ? lanterns : undefined}
        onPress={session.press}
      />
    );
  });
}

function Bars() {
  const [health, maxHealth, shield, mana, maxMana] = useHud(
    useShallow(({ health, maxHealth, shield, mana, maxMana }) =>
      [health, maxHealth, shield, mana, maxMana].map(Math.ceil),
    ),
  );
  const total = Math.max(maxHealth, health + shield);
  return (
    <>
      <div className={css.bar} data-kind="health" style={percent(health / total)}>
        <i style={{ left: `${(health / total) * 100}%`, width: `${(shield / total) * 100}%` }} />
        <span>
          {health}
          {shield > 0 && ` + ${shield}`} / {maxHealth}
        </span>
      </div>
      {maxMana > 0 && (
        <div className={css.bar} data-kind="mana" style={percent(mana / maxMana)}>
          <span>
            {mana} / {maxMana}
          </span>
        </div>
      )}
    </>
  );
}

/** The way home and other things that need standing still. */
function Channel() {
  const channel = useHud((state) => state.channel);
  if (!channel) return null;
  return (
    <div className={css.channel} style={percent(channel.progress)}>
      <span>{channel.slot === 'B' ? text.match.recalling : text.match.channel}</span>
    </div>
  );
}

function Notice() {
  const notice = useHud((state) => state.notice);
  if (!notice) return null;
  return (
    <div key={notice.at} className={css.notice} role="status">
      {notice.text}
    </div>
  );
}

import type { CSSProperties } from 'react';
import { content } from '../../content/index.ts';
import { type AbilityDef, atRank } from '../../sim/core/defs.ts';
import { type HudAbility, useHud } from '../game/hud.ts';
import { fillText } from './fillText.ts';
import css from './Hud.module.css';
import { Icon } from './icons.tsx';
import { text } from './text.ts';

const percent = (share: number) => ({ '--share': Math.min(1, Math.max(0, share)) }) as CSSProperties;

export function Hud() {
  const hud = useHud();
  if (!hud.ready || hud.abilities.length === 0) return null;
  const champion = content.units[hud.hero];
  const passive = champion.passive!;
  const about = text.passives[passive.id];
  return (
    <>
      <div className={css.panel} data-testid="hud">
        <div className={css.dials}>
          <div className={css.dial} data-passive>
            <span className={css.gauge} style={percent(hud.gauge)} />
            <span className={css.icon}>
              <Icon name={passive.id} />
            </span>
            <span className={css.level}>{hud.level}</span>
            <Tip name={about.name} body={fillText(about.body, passive.values, 1)} />
          </div>
          {hud.abilities.map((ability) => (
            <Dial key={ability.slot} def={champion.abilities[ability.slot]!} ability={ability} />
          ))}
        </div>
        <Bar kind="health" value={hud.health} max={hud.maxHealth} />
        <Bar kind="mana" value={hud.mana} max={hud.maxMana} />
      </div>
      {!hud.alive && <div className={css.fallen}>{text.fallen}</div>}
      {hud.notice && (
        <div key={hud.notice.at} className={css.notice} role="status">
          {hud.notice.text}
        </div>
      )}
    </>
  );
}

function Bar({ kind, value, max }: { kind: 'health' | 'mana'; value: number; max: number }) {
  return (
    <div className={css.bar} data-kind={kind} style={percent(value / max)}>
      <span>
        {Math.ceil(value)} / {Math.round(max)}
      </span>
    </div>
  );
}

function Dial({ def, ability }: { def: AbilityDef; ability: HudAbility }) {
  const { rank, remaining, duration, slot } = ability;
  const waiting = remaining > 0;
  const entry = text.abilities[def.id];
  const state = rank === 0 ? 'locked' : waiting ? 'waiting' : ability.usable ? 'ready' : 'blocked';
  const preview = (on: boolean) => useHud.setState({ previewSlot: on ? slot : null });
  return (
    <div
      className={css.dial}
      data-state={state}
      data-slot={slot}
      data-ultimate={slot === 'R' || undefined}
      onPointerEnter={() => preview(true)}
      onPointerLeave={() => preview(false)}
    >
      <span className={css.icon}>
        <Icon name={def.id} />
      </span>
      {waiting && <span className={css.shadow} style={percent(remaining / Math.max(0.01, duration))} />}
      {waiting && (
        <span className={css.count}>{remaining >= 1 ? Math.ceil(remaining) : remaining.toFixed(1)}</span>
      )}
      <kbd>{slot}</kbd>
      {def.maxRank > 1 && (
        <span className={css.ranks}>
          {Array.from({ length: def.maxRank }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed list of identical pips
            <i key={i} data-on={i < rank || undefined} />
          ))}
        </span>
      )}
      <Tip
        name={entry.name}
        body={fillText(entry.body, def.values, Math.max(1, rank))}
        facts={[
          `${text.cooldown} ${atRank(def.cooldown, rank)} ${text.seconds}`,
          ...(def.mana[0] > 0 ? [`${text.mana} ${atRank(def.mana, rank)}`] : []),
        ]}
      />
    </div>
  );
}

function Tip({ name, body, facts = [] }: { name: string; body: string; facts?: string[] }) {
  return (
    <div className={css.tip} role="tooltip">
      <strong>{name}</strong>
      {facts.length > 0 && <em>{facts.join(' · ')}</em>}
      <p>{body}</p>
    </div>
  );
}

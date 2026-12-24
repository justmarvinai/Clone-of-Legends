import { type ReactNode, useState } from 'react';
import { presetOf } from '../../content/champions/presets.ts';
import { champions } from '../../content/index.ts';
import { ROLES } from '../../sim/core/hero.ts';
import type { Loadout } from '../../sim/core/items.ts';
import { LEVELS } from '../../worker/protocol.ts';
import { type Description, describeAbility } from '../ui/describe.ts';
import { fillText } from '../ui/fillText.ts';
import { Glyph } from '../ui/glyphs.tsx';
import { Menu } from '../ui/menu/Menu.tsx';
import panel from '../ui/panel.module.css';
import { icons, portraits } from '../ui/pictures.ts';
import { Tip, useHover } from '../ui/Tip.tsx';
import { text } from '../ui/text.ts';
import { LoadoutPicker } from './LoadoutPicker.tsx';
import css from './Lobby.module.css';
import { type Choice, loadoutFor, MATCH_MAP, YARD_MAP } from './launch.ts';
import { RoleMap } from './RoleMap.tsx';
import { useInterfaceScale } from './scale.ts';
import { useSettings } from './settings.ts';

const t = text.lobby;

export function Lobby({ onStart }: { onStart: (choice: Choice) => void }) {
  const touchOnly = !window.matchMedia('(any-pointer: fine)').matches;
  const [menu, setMenu] = useState<'settings' | 'keys' | null>(null);
  const ui = useInterfaceScale();
  return (
    <main className={css.lobby} style={{ '--ui': ui }}>
      <Sky />
      <header className={css.head}>
        <div>
          <h1>{text.title}</h1>
          <p>{text.tagline}</p>
        </div>
        <nav>
          <button type="button" onClick={() => setMenu('keys')}>
            {t.controls}
          </button>
          <button type="button" onClick={() => setMenu('settings')}>
            {text.settings.title}
          </button>
        </nav>
      </header>
      {touchOnly ? <p className={css.touch}>{text.desktopOnly}</p> : <Setup onStart={onStart} />}
      {menu && (
        <Menu title={text.title} start={menu}>
          <button type="button" className={panel.button} data-main onClick={() => setMenu(null)}>
            {t.close}
          </button>
        </Menu>
      )}
    </main>
  );
}

/** Half dawn, half dusk, with the shadow of a sundial needle between them. */
function Sky() {
  return (
    <div className={css.sky} aria-hidden="true">
      <span className={css.sun} />
      <span className={css.needle} />
    </div>
  );
}

function Setup({ onStart }: { onStart: (choice: Choice) => void }) {
  const { champion, role, side, difficulty, loadouts, set } = useSettings();
  const preset = presetOf(champion);
  const loadout = loadoutFor(champion, role, loadouts);
  const change = (next: Loadout | null) => {
    const { [`${champion}.${role}`]: _, ...others } = loadouts;
    set({ loadouts: next ? { ...others, [`${champion}.${role}`]: next } : others });
  };
  const chosen = text.champions[champion];
  return (
    <>
      <div className={css.setup}>
        <Card title={t.champion}>
          <div className={css.hero}>
            <img src={portraits[champion]} alt="" />
            <h3>{chosen.name}</h3>
            <i>{chosen.role}</i>
            <p>{chosen.line}</p>
            <Kit champion={champion} />
          </div>
          <div className={css.roster}>
            {champions.map(({ id }) => (
              <button
                key={id}
                type="button"
                aria-label={text.champions[id].name}
                aria-pressed={champion === id}
                onClick={() => set({ champion: id, role: presetOf(id).roles[0] })}
              >
                <img src={portraits[id]} alt="" />
              </button>
            ))}
          </div>
        </Card>
        <Card title={t.role}>
          <div className={css.roles}>
            {ROLES.map((id) => (
              <button key={id} type="button" aria-pressed={role === id} onClick={() => set({ role: id })}>
                <Glyph name={id} size={24} />
                <b>{text.roles[id].name}</b>
                {preset.roles.includes(id) && <em title={t.fits}>☀</em>}
              </button>
            ))}
          </div>
          <RoleMap role={role} side={side} />
          <p className={css.line}>{text.roles[role].line}</p>
          <h2>{t.side}</h2>
          <div className={css.sides}>
            {([0, 1] as const).map((id) => (
              <button
                key={id}
                type="button"
                data-side={id}
                aria-pressed={side === id}
                onClick={() => set({ side: id })}
              >
                {t.sides[id]}
              </button>
            ))}
          </div>
        </Card>
        <div className={css.right}>
          <LoadoutPicker
            key={`${champion}.${role}`}
            role={role}
            loadout={loadout}
            own={`${champion}.${role}` in loadouts}
            onChange={change}
          />
          <section className={css.card}>
            <h2>{t.difficulty}</h2>
            <div className={css.levels}>
              {LEVELS.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={difficulty === id}
                  onClick={() => set({ difficulty: id })}
                >
                  <RisingSun height={i} />
                  <b>{t.levels[id].name}</b>
                </button>
              ))}
            </div>
            <p className={css.line}>
              {t.levels[difficulty].line} <i>{t.fair}</i>
            </p>
          </section>
        </div>
      </div>
      <footer className={css.foot}>
        <button
          type="button"
          className={css.start}
          onClick={() =>
            onStart({ map: MATCH_MAP, champion, difficulty, seat: { team: side, role, ...loadout } })
          }
        >
          {t.start}
          <small>{t.matchLine}</small>
        </button>
        <button type="button" className={css.second} onClick={() => onStart({ map: YARD_MAP, champion })}>
          {text.enter}
          <small>{t.yardLine}</small>
        </button>
        <button
          type="button"
          className={css.second}
          onClick={() => onStart({ map: 'stress', champion: 'juno', benchmark: true })}
        >
          {text.benchmark}
          <small>{t.testLine}</small>
        </button>
        <p>{text.milestone}</p>
      </footer>
    </>
  );
}

/** The better the others play, the higher their sun stands. */
function RisingSun({ height }: { height: number }) {
  const y = 27 - height * 5.5;
  const rays = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  return (
    <svg viewBox="0 0 40 32" width="40" height="32" aria-hidden="true">
      <clipPath id={`sky${height}`}>
        <rect width="40" height="27" />
      </clipPath>
      <g clipPath={`url(#sky${height})`} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="20" cy={y} r="5.4" fill="currentColor" stroke="none" />
        {rays.map((a) => (
          <line
            key={a}
            x1={20 + Math.cos(a) * 8}
            y1={y + Math.sin(a) * 8}
            x2={20 + Math.cos(a) * (8.4 + height)}
            y2={y + Math.sin(a) * (8.4 + height)}
          />
        ))}
      </g>
      <path d="M5 28.5h30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** The five things a champion can do, explained under the mouse. */
function Kit({ champion }: { champion: string }) {
  const { passive, abilities } = champions.find(({ id }) => id === champion)!;
  const { name, body } = text.passives[passive!.id];
  return (
    <div className={css.kit}>
      <KitIcon
        key={passive!.id}
        id={passive!.id}
        about={{ name, body: fillText(body, passive!.values) }}
        facts={[text.match.passive]}
      />
      {(['Q', 'W', 'E', 'R'] as const).map((slot) => {
        const def = abilities[slot]!;
        return <KitIcon key={def.id} id={def.id} about={describeAbility(def, 1)} facts={[slot]} />;
      })}
    </div>
  );
}

function KitIcon({ id, about, facts }: { id: string; about: Description; facts: string[] }) {
  const [hovered, hover] = useHover();
  return (
    <span {...hover}>
      <img src={icons[id]} alt={about.name} />
      {hovered && <Tip about={about} facts={facts} place="below" align="left" />}
    </span>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={css.card}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

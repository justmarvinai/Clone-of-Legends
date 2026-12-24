import { type CastMode, useSettings } from '../../app/settings.ts';
import type { QualityLevel } from '../../render/quality.ts';
import css from '../panel.module.css';
import { text } from '../text.ts';
import { Choice, Slider, Toggle } from '../widgets.tsx';

const t = text.settings;
const MODES: [CastMode, string][] = [
  ['quick', t.quick],
  ['release', t.release],
  ['confirm', t.confirm],
];
const LEVELS: [QualityLevel, string][] = [
  ['low', t.low],
  ['medium', t.medium],
  ['high', t.high],
];
const SIDES: ['left' | 'right', string][] = [
  ['left', t.left],
  ['right', t.right],
];

/** Everything the player can set, in two columns. */
export function SettingsView() {
  const settings = useSettings();
  const { set } = settings;
  return (
    <div className={css.columns}>
      <section>
        <h2>{t.play}</h2>
        <Choice
          label={t.castMode}
          options={MODES}
          value={settings.castMode}
          onChange={(castMode) => set({ castMode })}
        />
        <Toggle
          label={t.camera}
          on={settings.cameraLocked}
          onChange={(cameraLocked) => set({ cameraLocked })}
        />
        <Slider label={t.shake} value={settings.shake} onChange={(shake) => set({ shake })} />
        <Slider label={t.volume} value={settings.volume} onChange={(volume) => set({ volume })} />
      </section>
      <section>
        <h2>{t.picture}</h2>
        <Choice
          label={t.quality}
          options={LEVELS}
          value={settings.quality}
          row
          onChange={(quality) => set({ quality })}
        />
        <Toggle
          label={t.dynamic}
          on={settings.dynamicResolution}
          onChange={(dynamicResolution) => set({ dynamicResolution })}
        />
        <Toggle label={t.overlay} on={settings.overlay} onChange={(overlay) => set({ overlay })} />
        <Slider
          label={t.hud}
          min={0.8}
          max={1.2}
          value={settings.hudScale}
          onChange={(hudScale) => set({ hudScale })}
        />
        <Choice
          label={t.minimap}
          options={SIDES}
          value={settings.minimapSide}
          row
          onChange={(minimapSide) => set({ minimapSide })}
        />
      </section>
    </div>
  );
}

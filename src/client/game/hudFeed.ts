import type { Slot } from '../../sim/core/constants.ts';
import { ABILITY_SLOTS, ACTION, FLAG, type UnitView } from '../../worker/protocol.ts';
import { DamageMeter, type HudAbility, useHud } from './hud.ts';
import type { SnapshotBuffer } from './snapshots.ts';

/** Slots whose return is worth a sound. */
const LOUD = new Set<Slot>(['Q', 'W', 'E', 'R', 'D', 'F']);

/** Writes the state of the own champion for the interface, about 30 times per second. */
export class HudFeed {
  readonly damage = new DamageMeter();
  private readonly snapshots: SnapshotBuffer;
  private readonly onReady: () => void;
  private readonly wasReady = new Map<Slot, boolean>();

  /** `onReady` runs whenever an ability comes back. */
  constructor(snapshots: SnapshotBuffer, onReady: () => void) {
    this.snapshots = snapshots;
    this.onReady = onReady;
  }

  publish(hero: UnitView): void {
    const { snapshots, damage } = this;
    const abilities: HudAbility[] = [];
    for (const ability of snapshots.abilities) {
      const { slot, rank, remaining } = ability;
      if (rank < 0) continue;
      abilities.push({ ...ability });
      if (!LOUD.has(slot)) continue;
      const ready = rank > 0 && remaining <= 0;
      if (ready && this.wasReady.get(slot) === false) this.onReady();
      this.wasReady.set(slot, rank > 0 ? ready : true);
    }
    const channelling = hero.action === ACTION.cast && (hero.flags & FLAG.channel) !== 0;
    useHud.setState({
      hero: hero.def,
      health: hero.health,
      maxHealth: hero.maxHealth,
      shield: hero.shield,
      mana: hero.mana,
      maxMana: hero.maxMana,
      level: hero.level,
      gauge: hero.resource,
      range: hero.range,
      moveSpeed: hero.moveSpeed,
      attacksPerSecond: 1 / Math.max(0.1, hero.attackInterval),
      alive: (hero.flags & FLAG.alive) !== 0,
      flags: hero.flags,
      channel: channelling ? { slot: ABILITY_SLOTS[hero.castSlot], progress: hero.progress } : null,
      abilities,
      dps: damage.dps(snapshots.simTime),
      lastHit: damage.lastHit,
    });
  }
}

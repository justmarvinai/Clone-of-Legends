import type { Match } from '../sim/core/match.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { neededFor } from '../sim/systems/economy.ts';
import { canLearn, MAX_LEVEL } from '../sim/systems/levels.ts';
import { canShop, saleValue } from '../sim/systems/shop.ts';
import { canSee } from '../sim/systems/vision.ts';
import type { CampView, GiantView, HeroView, MatchView, OwnView } from './protocol.ts';

/**
 * Writes the slow part of a match for the interface. Like the snapshots it only contains what the team of the
 * player may know: items, level and health of enemies are those of the last time somebody saw them.
 */
export class Reporter {
  private readonly player: Unit;
  private readonly team: 0 | 1;
  private readonly known = new Map<number, HeroView>();

  constructor(world: World, player: Unit) {
    this.player = player;
    this.team = player.team as 0 | 1;
    // Who plays on the other side is announced before the match.
    for (const unit of world.heroes) this.known.set(unit.id, this.look(unit, 0));
  }

  report(world: World, match: Match): MatchView {
    const enemy = this.team === 0 ? 1 : 0;
    const heroes = [
      this.player,
      ...world.heroes.filter((unit) => unit.team === this.team && unit !== this.player),
      ...world.heroes.filter((unit) => unit.team === enemy),
    ].map((unit) => this.hero(world, unit));
    const { choice } = match.teams[this.team];
    return {
      time: world.time,
      winner: match.winner,
      teams: [this.side(world, match, 0), this.side(world, match, 1)],
      choice: choice && { options: choice.options.slice(), until: choice.until },
      fronts: [...match.fronts],
      heroes,
      own: this.own(world, match),
      structures: match.structures.map((unit) => ({
        id: unit.id,
        team: unit.team as 0 | 1,
        lane: unit.spawn.lane ?? -1,
        tier: unit.spawn.tier ?? 0,
        x: unit.x,
        y: unit.y,
        alive: unit.alive,
        guarded: unit.guarded,
        health: unit.health / unit.stats.health,
        returnsAt: !unit.alive && Number.isFinite(unit.respawnAt) ? unit.respawnAt : 0,
      })),
      camps: match.camps.map(
        ({ spot, known, respawnAt, clearedBy }): CampView => ({
          camp: spot.camp,
          x: spot.x,
          y: spot.y,
          up: known[this.team],
          returnsAt: !known[this.team] && clearedBy === this.team ? respawnAt : 0,
        }),
      ),
      giants: giantsOf(match),
      posts: match.posts.map((post, i) => {
        const { x, y } = world.map.match!.watchposts[i];
        return { x, y, holder: post.until > world.time ? post.owner : -1, until: post.until };
      }),
      surrenderFrom: match.rules.surrenderFrom,
      sight: this.sight(world),
    };
  }

  private side(world: World, { teams }: Match, team: 0 | 1) {
    const { kills, towers, sigils, eclipseUntil } = teams[team];
    return {
      kills,
      towers,
      sigils: sigils.slice(),
      eclipseUntil: eclipseUntil > world.time ? eclipseUntil : 0,
    };
  }

  private look(unit: Unit, time: number): HeroView {
    const hero = unit.hero!;
    const own = unit.team === this.team;
    return {
      id: unit.id,
      def: unit.def.id,
      team: unit.team as 0 | 1,
      role: hero.role,
      level: unit.level,
      kills: 0,
      deaths: 0,
      assists: 0,
      lastHits: 0,
      items: hero.items.map((item) => item?.def.id ?? ''),
      talismans: hero.loadout.talismans.slice(),
      oaths: hero.loadout.oaths.slice(),
      alive: unit.alive,
      respawnAt: 0,
      health: unit.health / unit.stats.health,
      mana: unit.stats.mana > 0 ? unit.mana / unit.stats.mana : 0,
      ultimate:
        own && unit.abilities.some(({ slot, rank, readyAt }) => slot === 'R' && rank > 0 && readyAt <= time),
      x: unit.x,
      y: unit.y,
      seenAt: time,
    };
  }

  private hero(world: World, unit: Unit): HeroView {
    let view = this.known.get(unit.id)!;
    if (unit.alive && canSee(world, this.team, unit)) {
      view = this.look(unit, world.time);
      this.known.set(unit.id, view);
    }
    // The score and who has fallen is announced to everybody.
    const hero = unit.hero!;
    view.kills = hero.kills;
    view.deaths = hero.deaths;
    view.assists = hero.assists;
    view.lastHits = hero.lastHits;
    view.alive = unit.alive;
    view.respawnAt = unit.alive ? 0 : unit.respawnAt;
    if (unit.team === this.team) view.items = hero.items.map((item) => item?.def.id ?? '');
    return view;
  }

  private own(world: World, match: Match): OwnView {
    const { player } = this;
    const hero = player.hero!;
    return {
      gold: hero.gold,
      points: hero.points,
      progress: player.level >= MAX_LEVEL ? 1 : hero.experience / neededFor(match.rules, player.level),
      learnable: player.abilities.filter((ability) => canLearn(player, ability)).map(({ slot }) => slot),
      items: hero.items.map(
        (item) => item && { id: item.def.id, count: item.count, value: saleValue(world, item) },
      ),
      lanterns: hero.lanterns.charges,
      lanternAt: hero.lanterns.nextAt,
      shopOpen: canShop(world, player),
      canUndo: hero.undo.length > 0,
      effects: player.effects.flatMap(({ def, stacks, since, until }) => {
        if (!def.badge) return [];
        const stays = !Number.isFinite(until);
        return {
          id: def.id,
          stacks,
          badge: def.badge,
          until: stays ? 0 : until,
          length: stays ? 0 : until - since,
        };
      }),
      stats: { ...player.stats },
      earned: hero.earned,
      damage: { ...hero.damage },
      taken: hero.taken,
      healed: hero.healed,
      lanternsPlaced: hero.lanternsPlaced,
      lanternsBroken: hero.lanternsBroken,
    };
  }

  private sight(world: World): MatchView['sight'] {
    const grid = world.sight!;
    const cells = grid.seen[this.team];
    const bits = new Uint8Array(Math.ceil(cells.length / 8));
    for (let i = 0; i < cells.length; i++) if (cells[i]) bits[i >> 3] |= 1 << (i & 7);
    return { cols: grid.cols, rows: grid.rows, bits };
  }
}

/** When and where the giants are is announced to both sides. */
function giantsOf(match: Match): GiantView[] {
  return (['siegeback', 'colossus', 'eclipse'] as const).map((kind) => {
    const { unit, nextAt } = match[kind];
    return {
      kind,
      up: unit !== null,
      x: unit?.x ?? 0,
      y: unit?.y ?? 0,
      health: unit ? unit.health / unit.stats.health : 0,
      nextAt,
    };
  });
}

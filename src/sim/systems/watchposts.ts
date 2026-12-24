import type { Match } from '../core/match.ts';
import { hypot } from '../core/math.ts';
import type { World } from '../core/world.ts';

const CHECK_EVERY = 15;

/** Watchposts: standing on one undisturbed for a moment opens the view over that part of the Seam. */
export function updateWatchposts(world: World, match: Match): void {
  if (world.tick % CHECK_EVERY !== 0) return;
  const { radius, time, duration, sight } = match.rules.watchpost;
  world.map.match!.watchposts.forEach(({ x, y }, i) => {
    const post = match.posts[i];
    const here = world.heroes.filter((unit) => unit.alive && hypot(unit.x - x, unit.y - y) <= radius);
    const team = here[0]?.team;
    const alone = here.length > 0 && here.every((unit) => unit.team === team);
    if (!alone || team === undefined || team === 2) {
      post.holder = -1;
      return;
    }
    if (post.holder !== team) {
      post.holder = team;
      post.since = world.time;
    }
    if (world.time - post.since < time) return;
    // Staying keeps the view fresh.
    if (post.until < world.time + duration - 1) {
      const old = world.flares.findIndex((flare) => flare.x === x && flare.y === y);
      if (old >= 0) world.flares.splice(old, 1);
      world.flares.push({ team, x, y, radius: sight, until: world.time + duration });
      post.until = world.time + duration;
      post.owner = team;
    }
  });
}

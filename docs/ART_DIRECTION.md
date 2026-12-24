# Art, Audio and Asset Pipeline

## Look

**Painted storybook at the edge of day.** Chunky shapes, hand-painted-looking surfaces, warm dawn against cool dusk.
Not realistic, not flat low-poly, not cel-shaded cartoon.

- **Silhouette first.** Each champion has one oversized signature shape: Brannoch's door, Tavi's kite, Oona's lamp pole.
  Test: recognisable as a black shape at in-game size.
- **Value structure**: ground is mid-value and low contrast, characters brighter and more saturated in the upper half, effects brightest.
- **Painted surfaces**: base colour × baked occlusion × edge highlights × top-to-bottom gradient, with brush noise. No photo textures.
- **Light tells the story**: long low sun, coloured shadows, a soft rim light so units separate from the ground.

| | Dawn | Dusk | Seam |
|---|---|---|---|
| Ground | wheat, warm stone, sage | slate, blue moss, violet heather | pale cracked clay |
| Accents | brass, sailcloth, coral | silver, violet glass, teal lamps | bone, amber |
| Sound bed | wind, larks, distant bells | crickets, reeds, water | low hum |

Team readability never depends on this: health bars, rings and effect rims use **blue for allies, red for enemies**,
with colour-blind presets.

## Effects language

- Shape shows danger: the edge of an effect is exactly the edge of its hitbox.
- Light adds, smoke and dust cover. Waves run out as thin sharp fronts, never as flat discs that hide the fight.
- Creatures and things in effects are solid models: Bastian's sheep, Dunmarrow's soldiers and tombs, Nim's coin. Light alone would look like any other spell.
- Every ability has a **tell → travel → impact → fade**. Impact is 80–150 ms and carries most of the brightness.
- Each champion owns one motif and 2–3 colours (Vespera: ink and paper, Caldus: molten glass, Nim: gold discs).
- Giants show each blow before it lands: the mark on the ground is exactly what will hit.
- Shields are a thin shell of light that gets brighter the more they hold.
- Enemy zones get a red rim on the ground. At most 2 full-screen effects at once.

## UI

Own visual identity: dark slate glass, thin brass lines, a sundial motif. Cooldowns sweep like a shadow around a dial.
HUD at the bottom centre, minimap in a corner (side selectable), all scalable. Fonts: open-licensed only, self-hosted.

## Audio

All synthesised from code: physical-model plucks and mallets, filtered noise, granular textures, FM bells.

- **Priorities**: own hits and casts > enemy threats to me > allies > ambience. Limited voices, ducking for big moments.
- **Feedback**: last-hit gold, takedown, level-up and ability-ready each have one unmistakable sound.
- **Music**: adaptive layers for menu, laning, contested objective, fight, victory and defeat. Original compositions.
- **Voices** (M7): short expressive barks in an invented language, synthesised per champion. Announcements are text plus a musical signature.

## Asset pipeline (`tools/forge`)

```
Python description ─▶ distance field ─▶ mesh ─▶ paint ─▶ rig, clips ─▶ assets/*.glb ─▶ photo studio ─▶ assets/ui/*.webp
 (shapes, colours,     blended volumes   reduced,  per texel  weights from  own compact                portraits, icons
  bones, poses)                          unwrapped            the shapes    GLB writer
```

- **Shapes**: a model is a list of simple volumes with colour, shine and softness, blended like clay (`forge/shapes.py`). Each belongs to a bone.
  Hard parts are layers of their own, so a door does not melt into a sleeve.
- **Paint**: for every texel the shape tells colour, depth in folds, edges, height. That gives base colour × occlusion × edge highlights ×
  top-to-bottom gradient × brush noise, plus a normal map with small relief. Glow is stored in the alpha channel.
- **Budgets**: champions up to 12k triangles, one 1024 texture, 1.1 MB. Minions 2.5k. World pieces 8k. A test checks every file.
  Shadows are drawn with about a quarter of the triangles. Every build adds that simple shape behind the full one in the same file
  (`tools/forge/outline.ts`), because the live site forbids the WebAssembly it takes to make it.
- **Rig**: bones rest without rotation, so turning a bone means turning around the axes of the model. Weights follow from distance to the shapes.
- **Animation**: poses and timing in `*_moves.py`, played as clips. Set: idle, ready, run, 2 attacks, crit, 4 casts, stun, death, recall, taunt.
- **Grounds**: thousands of brush dabs that repeat without a seam, light painted from the same side as the sun of the game.
- **Portraits and icons**: the finished models, posed and lit in a browser page, with light and smoke painted over (`viewer/shots.ts`).
- **Creatures** have a signature shape too: Siegeback is a mountain with a broken tower on its back,
  the Colossus a walking stone gate, the Eclipse a black moon with a burning ring behind it.
- **Structures** exist whole, cracked twice, and as a ruin. Beacons and Daywells go dark instead.
- **Footprints**: the outline of a piece is written to `src/content/map/footprints.json`, and the simulation blocks exactly that.
- Same input gives the same bytes. Scripts and results are both committed.

| Look at | How |
|---|---|
| A model from all sides, in both lights | `pnpm dev`, then `/tools/forge/viewer/?asset=juno` |
| Its movements as contact sheets | `/tools/forge/viewer/?asset=juno&mode=clips&clip=run` |
| The real map at any minute | `node tools/look/shoot.ts --time 600 --out /tmp/map -- 0,0 fight colossus,28 "fx taunt 0.5 hero"` |
| World pieces | `/tools/forge/viewer/?asset=gate,rock_1&mode=world` |
| All portraits and icons | `/tools/forge/viewer/pictures.html` |

## How a champion gets made

The order that worked for the last eight, so that mistakes show up while they are still cheap:

1. **Rules and tests** with stand-in looks. A kit that is no fun without pictures gets changed here.
2. **Bot profile**, then 30 matches: strong, weak or useless?
3. **Shape** in the viewer with `&draft`, seconds per try. First question: could this be somebody else's character? If yes, back to the silhouette.
4. **Paint**, then **movements** as contact sheets. An attack has to be readable as one still picture.
5. **Effects** with `pnpm film`, always at game distance. Things from step 3 get reused as pieces.
6. **Sounds**, then **portrait and icons** last, because they are photographs of all the rest.
7. The gate below, then the league again.

## Quality gate per asset

1. Rendered at game camera distance on dawn and dusk ground, and looked at, not assumed.
2. Silhouette check next to all other champions.
3. Animation checked as a contact sheet: weight, no sliding feet, readable attack.
4. Within triangle, texture and file budgets.
5. Original: no resemblance to an existing game's character, icon or sound.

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
- Every ability has a **tell → travel → impact → fade**. Impact is 80–150 ms and carries most of the brightness.
- Each champion owns one motif and 2–3 colours (Vespera: ink and paper, Caldus: molten glass, Nim: gold discs).
- Enemy zones get a red rim on the ground. At most 2 full-screen effects at once.

## UI

Own visual identity: dark slate glass, thin brass lines, a sundial motif. Cooldowns sweep like a shadow around a dial.
HUD at the bottom centre, minimap in a corner (side selectable), all scalable. Fonts: open-licensed only, self-hosted.

## Audio

All synthesised from code: physical-model plucks and mallets, filtered noise, granular textures, FM bells.

- **Priorities**: own hits and casts > enemy threats to me > allies > ambience. Limited voices, ducking for big moments.
- **Feedback**: last-hit gold, takedown, level-up and ability-ready each have one unmistakable sound.
- **Music**: adaptive layers for menu, laning, contested objective, fight, victory and defeat. Original compositions.
- **Voices**: short expressive barks in an invented language, synthesised per champion. Announcements are text plus a musical signature.

## Asset pipeline (`tools/forge`)

```
Python description ─▶ Blender (headless) ─▶ bake ─▶ export ─▶ optimise ─▶ assets/ + manifest
 (shapes, bones,       sculpt, remesh,      AO,      glTF     compress,
  poses, palette)      decimate, rig        paint             pack
```

- **Characters**: body from blended volumes, hard parts (armour, props) as bevelled meshes, remeshed and reduced. About 6–9k triangles, one 1024 texture.
- **Rig**: shared skeleton families (biped, hound, tortoise, puppet) with extras for capes, chains and tails.
- **Animation**: keyed from code using shared pose libraries, then adjusted per champion.
  Set: idle, run, 2 attacks, crit, 4 casts, stun, recall, death, taunt.
- **Icons**: rendered or painted by script in one style. **Portraits and splash scenes**: path-traced from the same models.
- **Map**: height, paint masks, props and collision come from one layout file, so what you see is what blocks you.
- Same input gives the same output. Scripts and results are both committed.
- Compression uses glTF tooling in Node, because the packaged Blender ships without its mesh compressors.

## Quality gate per asset

1. Rendered at game camera distance on dawn and dusk ground, and looked at, not assumed.
2. Silhouette check next to all other champions.
3. Animation checked as a contact sheet: weight, no sliding feet, readable attack.
4. Within triangle, texture and file budgets.
5. Original: no resemblance to an existing game's character, icon or sound.

# Fixed character appearance

Equipment affects stats and equip restrictions. Inventory icons, rolls and
equipment rigs never change an actor's appearance. The game, party members
and portraits share the character renderer.

Each of the ten appearances uses an eight-direction idle strip and three
8 × 8 sheets named `fixed-walk.webp`, `normal.webp` and `skill.webp`.
Each cell measures 160 × 160. Walking contacts sit on row 108, just above
the anchor at (80, 109). A single offset per attack strip preserves intentional
lifts and lunges. The original pose drawings differ by action. They use one
palette sampled from that character's idle strip. The runtime never reads
the equipment rig's `walk.webp`.

## Rebuilding the three motion sheets

Use a full Git checkout and Node with `sharp` (tested with 0.35.5). These
are build tools only. The WebP results are committed for normal gameplay.

```sh
node tools/rig/compile-fixed-walk.mjs
```

The compiler reads immutable sources with `git show`, so rebuilding does not
process its own output twice. An optional first argument supplies a directory
containing `<full commit SHA>/assets/chars/<key>/<sheet>.webp` instead.

- `8cba0f4` supplies idle colors, base walks and combat poses.
- `7db6565` supplies knights and mages walking with their original equipment.
- `15926be` supplies the missing south-facing warrior boots. Only pixels
  below the waist change in that repair. The trailing sword stays in place.

Run `node --test tests/*.test.js` and inspect at least the front warrior
walks, the knight shield, the mage orb and transitions to and from attacks
after any rebuild. Frame times and damage windows live in the motion data.

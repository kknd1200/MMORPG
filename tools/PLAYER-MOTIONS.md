# Player motion update

Reference: user attachment `knight-5skills-8directions-128px-32px(1).zip`.
The package supplies five motion designs (lightning invocation, aerial kick,
shield, healing, whirlwind), eight separately authored directions and eight
80 ms phases. It supplies artwork and preview metadata, not gameplay logic.

This update adapts the motion timing and preparation/release/recovery structure
to the existing five classes and both appearances. It does not import the blonde
knight appearance, add the example's five skills, repaint sprites, or re-enable
inventory equipment skins. `assets/` is unchanged. Existing poses are selected
from each character's own normal/skill row; small root translations and lean keep
weapons attached and preserve pixel scale. No mirrored directions or new limb
poses are synthesized. The aerial reference becomes a short rise/downward strike
for earth attacks, not a new kick animation.

| Existing action | Motion |
| --- | --- |
| Melee single attacks | Prepare, wind-up, strike, recovery |
| Archer attacks | Draw, aim, release, recovery |
| Offensive magic and most buffs | Gather, invoke, release, recovery |
| Earth splitter / ground smash / quake | Crouch, rise, downward strike, landing |
| Iron wall / mana shield / divine shield | Brace, guard hold, return |
| Healing / meditation | Compact preparation, held prayer, return |
| Whirl slash / spin cleave / venom axe | Lower, sweep, recover |

Ordinary actions play once over 0.64 seconds; damage/launch and VFX share the
0.32-second release point. Projectile flight time is added after release.
Normal attack cooldown remains one second. MP, damage coefficients, skill
cooldowns, healing/buff amounts and equip restrictions retain their prior values.
Support stat effects remain immediate while their VFX display at release.
The special one-second shield-bash dash/contact/pull/recovery keeps its existing
collision and obstruction checks. Leaders and mercenaries hold their facing and
position through an action so it cannot be cut off by movement or another attack.

Review `/tools/player-motion-review.html`: choose class, sex and actual skill;
inspect all eight directions or scrub the eight-phase strip. Repetition is a
preview feature only. Existing distance-based walking cycles remain unchanged.

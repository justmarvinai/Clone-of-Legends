"""The list of everything that stands in the world. `pnpm forge <name>` builds one."""

from functools import partial

from .buildings import gate, gate_tall, gnomon, rimwall
from .clutter import bale, fence, lamp, straw_post, supplies
from .nature import cliff, rock, tree
from .towers import tower_dawn, tower_dusk

PIECES = {
    "tower_dawn": tower_dawn,
    "tower_dusk": tower_dusk,
    "rimwall": rimwall,
    "gnomon": gnomon,
    "lamp_dawn": partial(lamp, False),
    "lamp_dusk": partial(lamp, True),
    "fence": fence,
    "bale": bale,
    "gate": gate,
    "gate_tall": gate_tall,
    "straw_post": straw_post,
    "supplies_dawn": partial(supplies, False),
    "supplies_dusk": partial(supplies, True),
    **{f"tree_dawn_{i}": partial(tree, False, i) for i in (1, 2)},
    **{f"tree_dusk_{i}": partial(tree, True, i) for i in (1, 2)},
    **{f"rock_{i}": partial(rock, i) for i in (1, 2, 3)},
    **{f"cliff_{i}": partial(cliff, i) for i in (1, 2)},
}

"""The list of everything that stands in the world. `pnpm forge <name>` builds one."""

from functools import partial

from .beacons import beacon_dawn, beacon_dusk
from .buildings import gate, gate_tall, gnomon, rimwall
from .clutter import bale, fence, lamp, springboard, straw_post, supplies
from .companions import COMPANIONS
from .daywells import daywell_dawn, daywell_dusk
from .fieldgear import door, kettle, lantern, screen, snuffer, umbrella
from .hearths import hearth_dawn, hearth_dusk
from .landmarks import dead_tree, watchpost, windmill, windmill_sails
from .nature import cliff, rock, tree
from .ramparts import bastion_dawn, bastion_dusk, rampart_dawn, rampart_dusk
from .ruins import ruin_arch, ruin_dawn, ruin_dusk, ruin_wall
from .sigils import SIGILS, disc
from .stalls import stall
from .towers import tower_dawn, tower_dusk

PIECES = {
    **COMPANIONS,
    "tower_dawn": tower_dawn,
    "tower_dusk": tower_dusk,
    "rimwall": rimwall,
    "gnomon": gnomon,
    "lamp_dawn": partial(lamp, False),
    "lamp_dusk": partial(lamp, True),
    "fence": fence,
    "springboard": springboard,
    "bale": bale,
    "gate": gate,
    "gate_tall": gate_tall,
    "straw_post": straw_post,
    "supplies_dawn": partial(supplies, False),
    "supplies_dusk": partial(supplies, True),
    "ruin_dawn": ruin_dawn,
    "ruin_dusk": ruin_dusk,
    "beacon_dawn": beacon_dawn,
    "beacon_dusk": beacon_dusk,
    "daywell_dawn": daywell_dawn,
    "daywell_dusk": daywell_dusk,
    "rampart_dawn": rampart_dawn,
    "rampart_dusk": rampart_dusk,
    "bastion_dawn": bastion_dawn,
    "bastion_dusk": bastion_dusk,
    "hearth_dawn": hearth_dawn,
    "hearth_dusk": hearth_dusk,
    "stall_dawn": partial(stall, False),
    "stall_dusk": partial(stall, True),
    "lantern_dawn": partial(lantern, False),
    "lantern_dusk": partial(lantern, True),
    "snuffer": snuffer,
    "kettle": kettle,
    "umbrella": umbrella,
    "screen": screen,
    "door": door,
    **{f"disc_{name}": partial(disc, name) for name in SIGILS},
    "watchpost": watchpost,
    "windmill": windmill,
    "windmill_sails": windmill_sails,
    "dead_tree": dead_tree,
    "ruin_wall": ruin_wall,
    "ruin_arch": ruin_arch,
    **{f"tree_dawn_{i}": partial(tree, False, i) for i in (1, 2)},
    **{f"tree_dusk_{i}": partial(tree, True, i) for i in (1, 2)},
    **{f"rock_{i}": partial(rock, i) for i in (1, 2, 3)},
    **{f"cliff_{i}": partial(cliff, i) for i in (1, 2)},
}

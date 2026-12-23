"""The list of all props for the pictures of shop and oaths. `pnpm forge items` builds them."""

from . import items_attack, items_components, items_guard, items_power, items_starters, oaths
from .items_kit import prop

MODULES = (items_starters, items_components, items_attack, items_power, items_guard)
PROPS = {f"item_{name}": make for module in MODULES for name, make in module.ITEMS.items()}
PROPS |= {f"oath_{name}": make for name, make in oaths.ITEMS.items()}


def make(name):
    model = prop(name)
    PROPS[name](model)
    return model

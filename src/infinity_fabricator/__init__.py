"""
INFINITY FABRICATOR
AI That Builds the Physical World

A Cloud Dynasty product.
Beyond Boundaries. Beyond Time.
"""

__version__ = "0.1.0"
__brand__ = "Cloud Dynasty"
__tagline__ = "Beyond Boundaries. Beyond Time."

from .core import FabricatorEngine
from .models import DesignSpec, MaterialRequirement, ManufacturingPlan, FabricationResult

__all__ = [
    "FabricatorEngine",
    "DesignSpec",
    "MaterialRequirement",
    "ManufacturingPlan",
    "FabricationResult",
    "__version__",
]

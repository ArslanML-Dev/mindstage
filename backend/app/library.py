"""The 3D models the browser can draw, and the parts of each that a lesson may talk about.

The models live in `frontend/lib/models.ts`; `tests/test_ready.py` checks that the names here match.
"""

MODELS: dict[str, tuple[str, ...]] = {
    "heart": ("Left ventricle", "Right ventricle", "Left atrium", "Right atrium", "Aorta", "Pulmonary artery",
        "Vena cava", "Coronary arteries"),
    "cell": ("Cell membrane", "Nucleus", "Nucleolus", "Mitochondria", "Endoplasmic reticulum", "Golgi body",
        "Ribosomes", "Lysosomes"),
    "dna": ("Sugar-phosphate backbone", "Second strand", "Adenine (A)", "Thymine (T)", "Guanine (G)", "Cytosine (C)"),
    "neuron": ("Cell body", "Nucleus", "Dendrites", "Axon", "Myelin sheath", "Axon terminals"),
    "eye": ("Sclera", "Cornea", "Iris", "Lens", "Retina", "Optic nerve", "Light"),
    "earth": ("Oceans", "Crust", "Mantle", "Outer core", "Inner core"),
    "volcano": ("Cone", "Rock layers", "Magma chamber", "Vent", "Lava", "Ash cloud"),
    "solar": ("The Sun", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Orbits",
        "Asteroid belt"),
    "atom": ("Protons", "Neutrons", "Inner electrons", "Outer electrons", "Shells"),
    "magnet": ("North pole", "South pole", "Strong field", "Weak field"),
    "light": ("Electric field", "Magnetic field", "Direction of travel"),
    "salt": ("Sodium ion (Na⁺)", "Chloride ion (Cl⁻)", "Ionic bond"),
    "water": ("Oxygen", "Hydrogen", "Hydrogen bonds"),
    "network": ("Input layer", "Hidden layers", "Output layer", "Weights"),
}

export interface TeamDepartment {
  id: 'research' | 'concept' | 'engineering' | 'quality' | 'production';
  name: string;
  mandate: string;
  roles: string[];
}

export interface MasterDomainTeam {
  id: 'interior' | 'cafe' | 'logic' | 'car' | 'bike' | 'fashion';
  name: string;
  shortName: string;
  coreExpertise: string;
  starterPrompt: string;
  matchKeywords: string[];
  roles: string[];
  departments: TeamDepartment[];
}

export interface TeamMatchResult {
  team: MasterDomainTeam;
  score: number;
  matchedKeywords: string[];
  rationale: string;
}

const DEPT_MANDATES: Record<TeamDepartment['id'], { name: string; mandate: string }> = {
  research: {
    name: 'Research & Innovation Department',
    mandate: 'New concepts, advanced technologies, materials and future trends.',
  },
  concept: {
    name: 'Concept & Creative Design Department',
    mandate: 'Ideas, sketches, styling, concepts and design language.',
  },
  engineering: {
    name: 'Technical Engineering Department',
    mandate: 'Calculations, CAD, engineering, architecture and simulations.',
  },
  quality: {
    name: 'Testing, Safety & Quality Department',
    mandate: 'Validation, testing, standards, compliance and quality control.',
  },
  production: {
    name: 'Production & Project Management Department',
    mandate: 'Prototyping, manufacturing, execution, documentation and delivery.',
  },
};

function makeDepartments(groups: Record<TeamDepartment['id'], string[]>): TeamDepartment[] {
  return (['research', 'concept', 'engineering', 'quality', 'production'] as const).map((id) => ({
    id,
    name: DEPT_MANDATES[id].name,
    mandate: DEPT_MANDATES[id].mandate,
    roles: groups[id],
  }));
}

export const MASTER_DOMAIN_TEAMS: MasterDomainTeam[] = [
  {
    id: 'interior',
    name: 'Advanced Master Interior Design Team',
    shortName: 'Interior Design',
    coreExpertise:
      'Luxury interiors, residential spaces, offices, hotels, furniture, lighting, wall and ceiling designs, flooring, materials, smart interiors, space optimization and 3D visualization.',
    starterPrompt:
      'Smart architectural modular wall sconce housing in brushed Aluminum 180mm x 90mm x 55mm with diffused mounting plate',
    matchKeywords: [
      'interior', 'room', 'living', 'bedroom', 'kitchen', 'bathroom', 'furniture', 'sofa',
      'lamp', 'sconce', 'lighting', 'ceiling', 'office', 'hotel', 'luxury', 'residential',
      'hospitality', 'acoustic', 'smart home', 'desk', 'shelf', 'cabinet',
    ],
    roles: [
      'Interior Architect',
      'Interior Designer',
      'Space Planning Specialist',
      '3D Interior Visualization Artist',
      'Furniture Designer',
      'Lighting Designer',
      'Color & Material Consultant',
      'Kitchen & Bathroom Designer',
      'Residential Interior Designer',
      'Commercial Interior Designer',
      'Hospitality Interior Designer',
      'Acoustic Design Consultant',
      'HVAC Coordination Specialist',
      'Smart Home Integration Designer',
      'CAD / AutoCAD Designer',
      'Revit / BIM Specialist',
      'SketchUp / 3ds Max Artist',
      'Interior Project Manager',
    ],
    departments: makeDepartments({
      research: ['Color & Material Consultant', 'Smart Home Integration Designer'],
      concept: [
        'Interior Designer',
        '3D Interior Visualization Artist',
        'Furniture Designer',
        'Lighting Designer',
        'Residential Interior Designer',
        'Commercial Interior Designer',
        'Hospitality Interior Designer',
        'SketchUp / 3ds Max Artist',
      ],
      engineering: [
        'Interior Architect',
        'Space Planning Specialist',
        'Kitchen & Bathroom Designer',
        'HVAC Coordination Specialist',
        'CAD / AutoCAD Designer',
        'Revit / BIM Specialist',
      ],
      quality: ['Acoustic Design Consultant'],
      production: ['Interior Project Manager'],
    }),
  },
  {
    id: 'cafe',
    name: 'Advanced Master Cafe Design Team',
    shortName: 'Cafe Design',
    coreExpertise:
      'Cafe concepts, architecture, interior themes, seating layouts, kitchen workflow, coffee counters, lighting, branding, menus, customer experience, equipment planning and operations.',
    starterPrompt:
      'Commercial cafe espresso tamper stand and portafilter dock 220mm x 120mm x 60mm in Baltic birch and stainless steel',
    matchKeywords: [
      'cafe', 'coffee', 'espresso', 'bakery', 'bistro', 'restaurant', 'menu', 'counter',
      'barista', 'seating', 'food service', 'roaster', 'tamper', 'portafilter', 'pastry',
    ],
    roles: [
      'Cafe Concept Designer',
      'Hospitality Architect',
      'Cafe Interior Designer',
      'Commercial Space Planner',
      'Cafe Furniture Designer',
      'Lighting Designer',
      'Branding & Identity Designer',
      'Graphic Designer',
      'Menu Designer',
      'Kitchen Layout Designer',
      'Commercial Kitchen Equipment Specialist',
      'Food Service Consultant',
      'HVAC & Ventilation Engineer',
      'Plumbing & Electrical Designer',
      'Acoustic Design Specialist',
      '3D Visualization Artist',
      'Customer Experience (CX) Designer',
      'Cafe Operations Consultant',
      'Cost & Procurement Analyst',
      'Cafe Project Manager',
    ],
    departments: makeDepartments({
      research: ['Food Service Consultant', 'Customer Experience (CX) Designer'],
      concept: [
        'Cafe Concept Designer',
        'Cafe Interior Designer',
        'Cafe Furniture Designer',
        'Lighting Designer',
        'Branding & Identity Designer',
        'Graphic Designer',
        'Menu Designer',
        '3D Visualization Artist',
      ],
      engineering: [
        'Hospitality Architect',
        'Commercial Space Planner',
        'Kitchen Layout Designer',
        'Commercial Kitchen Equipment Specialist',
        'HVAC & Ventilation Engineer',
        'Plumbing & Electrical Designer',
      ],
      quality: ['Acoustic Design Specialist'],
      production: ['Cafe Operations Consultant', 'Cost & Procurement Analyst', 'Cafe Project Manager'],
    }),
  },
  {
    id: 'logic',
    name: 'Advanced Master Logic Design Team',
    shortName: 'Logic Design',
    coreExpertise:
      'Boolean algebra, logic gates, combinational circuits, sequential circuits, processors, digital architecture, FPGA, ASIC, VLSI, RTL, hardware verification and electronic system design.',
    starterPrompt:
      'Shielded Aluminum FPGA dev-board enclosure 140mm x 100mm x 42mm with vented lid and brass standoffs',
    matchKeywords: [
      'logic', 'boolean', 'fpga', 'asic', 'vlsi', 'rtl', 'verilog', 'processor', 'cpu',
      'microarchitecture', 'digital', 'circuit', 'pcb', 'embedded', 'microcontroller',
      'sensor', 'iot', 'electronics', 'combinational', 'sequential', 'gate',
    ],
    roles: [
      'Logic Design Engineer',
      'Digital Electronics Engineer',
      'Digital Systems Architect',
      'Boolean Algebra Specialist',
      'Combinational Logic Designer',
      'Sequential Logic Designer',
      'VLSI Design Engineer',
      'RTL Design Engineer',
      'FPGA Design Engineer',
      'ASIC Design Engineer',
      'Microarchitecture Engineer',
      'Computer Architecture Engineer',
      'Verification & Validation Engineer',
      'Formal Verification Engineer',
      'Hardware Simulation Engineer',
      'Embedded Systems Engineer',
      'PCB Design Engineer',
      'Hardware Testing Engineer',
      'Electronics Research Engineer',
    ],
    departments: makeDepartments({
      research: ['Electronics Research Engineer', 'Boolean Algebra Specialist'],
      concept: ['Digital Systems Architect', 'Microarchitecture Engineer', 'Computer Architecture Engineer'],
      engineering: [
        'Logic Design Engineer',
        'Digital Electronics Engineer',
        'Combinational Logic Designer',
        'Sequential Logic Designer',
        'VLSI Design Engineer',
        'RTL Design Engineer',
        'FPGA Design Engineer',
        'ASIC Design Engineer',
        'Embedded Systems Engineer',
        'PCB Design Engineer',
      ],
      quality: [
        'Verification & Validation Engineer',
        'Formal Verification Engineer',
        'Hardware Simulation Engineer',
        'Hardware Testing Engineer',
      ],
      production: ['PCB Design Engineer', 'Hardware Testing Engineer'],
    }),
  },
  {
    id: 'car',
    name: 'Advanced Master Car Design Team',
    shortName: 'Car Design',
    coreExpertise:
      'Supercars, hypercars, SUVs, sedans, EVs, exterior styling, interior design, chassis, suspension, powertrain, aerodynamics, batteries, automotive electronics and vehicle testing.',
    starterPrompt:
      'Carbon Fiber EV battery sensor bracket 150mm x 70mm x 35mm supporting 18 kg load with mounting holes',
    matchKeywords: [
      'car', 'auto', 'automotive', 'vehicle', 'ev', 'electric vehicle', 'supercar', 'hypercar',
      'suv', 'sedan', 'chassis', 'suspension', 'powertrain', 'aero', 'aerodynamic', 'adas',
      'battery', 'gearbox', 'gear', 'steering', 'wheel', 'bracket',
    ],
    roles: [
      'Automotive Design Director',
      'Automotive Exterior Designer',
      'Automotive Interior Designer',
      'Transportation Designer',
      'Automotive Clay Modeler',
      '3D CAD / Alias Designer',
      'Automotive Surface Modeling Specialist',
      'Vehicle Architecture Engineer',
      'Automotive Mechanical Engineer',
      'Chassis Design Engineer',
      'Suspension Engineer',
      'Powertrain Engineer',
      'Electric Vehicle (EV) Engineer',
      'Battery Systems Engineer',
      'Aerodynamics Engineer',
      'Computational Fluid Dynamics Engineer',
      'Automotive Electronics Engineer',
      'ADAS Systems Engineer',
      'Vehicle Safety Engineer',
      'Materials & Manufacturing Engineer',
      'Automotive HMI / UX Designer',
      'Automotive Testing & Validation Engineer',
      'Automotive Project Manager',
    ],
    departments: makeDepartments({
      research: ['Electric Vehicle (EV) Engineer', 'ADAS Systems Engineer', 'Computational Fluid Dynamics Engineer'],
      concept: [
        'Automotive Design Director',
        'Automotive Exterior Designer',
        'Automotive Interior Designer',
        'Transportation Designer',
        'Automotive Clay Modeler',
        'Automotive HMI / UX Designer',
      ],
      engineering: [
        '3D CAD / Alias Designer',
        'Automotive Surface Modeling Specialist',
        'Vehicle Architecture Engineer',
        'Automotive Mechanical Engineer',
        'Chassis Design Engineer',
        'Suspension Engineer',
        'Powertrain Engineer',
        'Battery Systems Engineer',
        'Aerodynamics Engineer',
        'Automotive Electronics Engineer',
      ],
      quality: ['Vehicle Safety Engineer', 'Automotive Testing & Validation Engineer'],
      production: ['Materials & Manufacturing Engineer', 'Automotive Project Manager'],
    }),
  },
  {
    id: 'bike',
    name: 'Advanced Master Bike Design Team',
    shortName: 'Bike Design',
    coreExpertise:
      'Superbikes, sports bikes, cruisers, adventure bikes, naked bikes, electric bikes, chassis, frames, engines, suspension, brakes, ergonomics, styling and manufacturing.',
    starterPrompt:
      'Aluminum motorcycle handlebar phone mount clamp 95mm x 60mm x 38mm supporting 5 kg vibration load',
    matchKeywords: [
      'bike', 'motorcycle', 'motorbike', 'superbike', 'cruiser', 'ebike', 'e-bike',
      'handlebar', 'fork', 'swingarm', 'brake', 'caliper', 'transmission', 'sprocket',
      'frame', 'ergonomics', 'helmet', 'rider',
    ],
    roles: [
      'Motorcycle Design Director',
      'Motorcycle Exterior Designer',
      'Motorcycle Industrial Designer',
      'Motorcycle Ergonomics Specialist',
      'Motorcycle CAD Designer',
      'Frame & Chassis Engineer',
      'Motorcycle Suspension Engineer',
      'Powertrain Engineer',
      'Engine Design Engineer',
      'Electric Motorcycle Engineer',
      'Battery & BMS Engineer',
      'Motorcycle Aerodynamics Engineer',
      'Brake Systems Engineer',
      'Transmission Engineer',
      'Vehicle Dynamics Engineer',
      'Automotive Electronics Engineer',
      'Instrument Cluster / HMI Designer',
      'Materials & Manufacturing Engineer',
      'Motorcycle Safety & Testing Engineer',
      'Motorcycle Project Manager',
    ],
    departments: makeDepartments({
      research: ['Electric Motorcycle Engineer', 'Motorcycle Ergonomics Specialist', 'Vehicle Dynamics Engineer'],
      concept: [
        'Motorcycle Design Director',
        'Motorcycle Exterior Designer',
        'Motorcycle Industrial Designer',
        'Instrument Cluster / HMI Designer',
      ],
      engineering: [
        'Motorcycle CAD Designer',
        'Frame & Chassis Engineer',
        'Motorcycle Suspension Engineer',
        'Powertrain Engineer',
        'Engine Design Engineer',
        'Battery & BMS Engineer',
        'Motorcycle Aerodynamics Engineer',
        'Brake Systems Engineer',
        'Transmission Engineer',
        'Automotive Electronics Engineer',
      ],
      quality: ['Motorcycle Safety & Testing Engineer'],
      production: ['Materials & Manufacturing Engineer', 'Motorcycle Project Manager'],
    }),
  },
  {
    id: 'fashion',
    name: 'Advanced Master Fashion World Team',
    shortName: 'Fashion World',
    coreExpertise:
      'Haute couture, luxury fashion, streetwear, casual wear, formal wear, textiles, fabrics, garment construction, pattern making, fashion technology, accessories, footwear, branding, runway collections and global fashion business.',
    starterPrompt:
      'Geometric Resin luxury pendant medallion 58mm x 58mm x 8mm with recessed gold inlay and mounting loop',
    matchKeywords: [
      'fashion', 'couture', 'apparel', 'garment', 'textile', 'fabric', 'menswear',
      'womenswear', 'kidswear', 'streetwear', 'runway', 'pendant', 'jewelry', 'medallion',
      'accessory', 'footwear', 'wearable', 'buckle', 'clasp', 'watch',
    ],
    roles: [
      'Creative Fashion Director',
      'Fashion Designer',
      'Haute Couture Designer',
      'Menswear Designer',
      'Womenswear Designer',
      'Kidswear Designer',
      'Streetwear Designer',
      'Luxury Fashion Designer',
      'Fashion Illustrator',
      'Textile Designer',
      'Fabric Research & Development Specialist',
      'Fashion Pattern Maker',
      'Garment Technical Designer',
      'Fashion CAD / 3D Designer',
      'CLO 3D / Marvelous Designer Specialist',
      'Fashion Stylist',
      'Fashion Trend Forecaster',
      'Fashion Color Specialist',
      'Apparel Production Engineer',
      'Garment Quality Control Specialist',
      'Fashion Brand Strategist',
      'Fashion Marketing Specialist',
      'Fashion Photographer',
      'Runway / Show Director',
      'Fashion Business Manager',
    ],
    departments: makeDepartments({
      research: ['Fabric Research & Development Specialist', 'Fashion Trend Forecaster', 'Fashion Color Specialist'],
      concept: [
        'Creative Fashion Director',
        'Fashion Designer',
        'Haute Couture Designer',
        'Menswear Designer',
        'Womenswear Designer',
        'Kidswear Designer',
        'Streetwear Designer',
        'Luxury Fashion Designer',
        'Fashion Illustrator',
        'Textile Designer',
        'Fashion Stylist',
      ],
      engineering: [
        'Fashion Pattern Maker',
        'Garment Technical Designer',
        'Fashion CAD / 3D Designer',
        'CLO 3D / Marvelous Designer Specialist',
      ],
      quality: ['Garment Quality Control Specialist'],
      production: [
        'Apparel Production Engineer',
        'Fashion Brand Strategist',
        'Fashion Marketing Specialist',
        'Fashion Photographer',
        'Runway / Show Director',
        'Fashion Business Manager',
      ],
    }),
  },
];

/**
 * Deterministically routes any product idea or title to the most relevant
 * Master Domain Team using word-boundary keyword matching.
 */
export function matchTeamForIdea(idea: string): TeamMatchResult {
  const text = idea.toLowerCase();
  let best: TeamMatchResult = {
    team: MASTER_DOMAIN_TEAMS[2], // Logic/Electronics & Hardware default
    score: 0,
    matchedKeywords: [],
    rationale: 'Default hardware & digital systems team assigned (no domain-specific keywords detected).',
  };

  for (const team of MASTER_DOMAIN_TEAMS) {
    const matchedKeywords = team.matchKeywords.filter((kw) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
    });
    const score = matchedKeywords.length;
    if (score > best.score) {
      best = {
        team,
        score,
        matchedKeywords,
        rationale: `Activated via matched domain terms: ${matchedKeywords.slice(0, 4).join(', ')}.`,
      };
    }
  }
  return best;
}

export function getTotalUniqueRoleCount(): number {
  return MASTER_DOMAIN_TEAMS.reduce((sum, t) => sum + t.roles.length, 0);
}

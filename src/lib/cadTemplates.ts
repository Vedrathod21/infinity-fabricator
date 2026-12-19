export interface CadTemplate {
  id: string;
  label: string;
  title: string;
  idea: string;
  category: string;
}

/**
 * Reusable parametric CAD prompt templates grounded in common mechanical
 * and electronics prototyping workflows.
 */
export const CAD_TEMPLATES: CadTemplate[] = [
  {
    id: 'nema17_mount',
    label: 'NEMA-17 Mount',
    title: 'NEMA-17 Motor Bracket',
    idea: 'Aluminum NEMA-17 stepper motor L-bracket 60mm x 50mm x 50mm supporting 5 kg load',
    category: 'Robotics',
  },
  {
    id: 'ip65_enclosure',
    label: 'IP65 Box',
    title: 'Outdoor Sensor Enclosure',
    idea: 'Weatherproof outdoor PETG IoT enclosure 150mm x 100mm x 55mm with lid and PCB tray',
    category: 'Electronics',
  },
  {
    id: 'spur_gearbox',
    label: 'Gear Reducer',
    title: 'Compact Spur Gear Reducer',
    idea: 'Compact nylon gearbox housing 90mm x 70mm x 45mm with two spur gears supporting 4 kg torque load',
    category: 'Transmission',
  },
  {
    id: 'desk_stand',
    label: 'Phone Stand',
    title: 'Ergonomic Desk Stand',
    idea: 'PLA desktop phone stand 125mm x 85mm x 110mm with weighted base supporting 0.5 kg',
    category: 'Consumer',
  },
  {
    id: 'optics_pendant',
    label: 'Precision Medallion',
    title: 'SLA Precision Medallion',
    idea: 'High-detail SLA resin circular pendant medallion 45mm x 45mm x 6mm',
    category: 'Precision',
  },
];

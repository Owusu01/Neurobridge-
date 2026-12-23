// Lists used by both the server and the web app.
export const REGIONS = [
  'Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East',
  'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North',
];
export const DONOR_TYPES = [
  { value: 'individual', label: 'An individual', hint: 'I have equipment at home to give' },
  { value: 'charity', label: 'A charitable organisation', hint: 'NGO, foundation, church or association', org: true },
  { value: 'company', label: 'A company', hint: 'Corporate giving or suppliers', org: true },
  { value: 'institution', label: 'A healthcare institution', hint: 'Donating surplus equipment', org: true },
];
export const RECIPIENT_TYPES = [
  { value: 'survivor', label: 'A stroke survivor', hint: 'Recovering at home' },
  { value: 'caregiver', label: 'A caregiver or relative', hint: 'Asking for someone I look after' },
  { value: 'hospital', label: 'A hospital representative', hint: 'Asking for a hospital', facility: true },
  { value: 'rehab_centre', label: 'A rehabilitation centre representative', hint: 'Asking for a centre or clinic', facility: true },
];
export const FACILITY_TYPES = [
  { value: 'teaching', label: 'Teaching hospital' },
  { value: 'government', label: 'Government hospital' },
  { value: 'military', label: 'Military hospital' },
  { value: 'private', label: 'Private hospital' },
  { value: 'rehab_centre', label: 'Rehabilitation centre' },
];
export const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'excellent', label: 'Excellent' },
  { value: 'good', label: 'Good' },
  { value: 'needs_assessment', label: 'Needs assessment' },
];
export const HANDOVER = [
  { value: 'delivery', label: 'I can deliver it' },
  { value: 'collection', label: 'It must be collected' },
  { value: 'either', label: 'Either works' },
];
export const URGENCY = [
  { value: 'urgent', label: 'Urgent', hint: 'Needed in the next few days' },
  { value: 'soon', label: 'Soon', hint: 'Needed in the next few weeks' },
  { value: 'flexible', label: 'Flexible', hint: 'It would help, but there is no rush' },
];
export const labelFor = (list, value) => list.find((o) => o.value === value)?.label ?? value ?? '';

export const DONATION_STEPS = ['Submitted', 'Under review', 'Approved', 'Matched', 'Awaiting delivery', 'Delivered', 'Completed'];
export const REQUEST_STEPS = ['Request submitted', 'Request verified', 'Donor matched', 'Equipment prepared', 'Delivery arranged', 'Received'];

// Town centres, for placing directory pins. Pins mark the town, never an exact address.
export const TOWNS = {
  Accra: [5.56, -0.2], Tema: [5.67, -0.01], Kumasi: [6.69, -1.62], Ho: [6.6, 0.47], Tamale: [9.4, -0.84],
  'Cape Coast': [5.11, -1.25], Sunyani: [7.34, -2.33], Koforidua: [6.09, -0.26], Takoradi: [4.9, -1.76],
  Sekondi: [4.94, -1.7], Bolgatanga: [10.79, -0.85], Wa: [10.06, -2.51], Techiman: [7.58, -1.94], Obuasi: [6.2, -1.67],
};

export const PARTNER_STAGES = [
  { value: 'none', label: 'Not contacted' },
  { value: 'contacted', label: 'Letter sent' },
  { value: 'talking', label: 'In discussion' },
  { value: 'agreed', label: 'Agreement signed' },
  { value: 'declined', label: 'Declined' },
];
export const PROFESSIONS = [
  { value: 'physiotherapist', label: 'Physiotherapist' },
  { value: 'occupational_therapist', label: 'Occupational therapist' },
  { value: 'prosthetist_orthotist', label: 'Prosthetist or orthotist' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'nurse', label: 'Nurse' },
];
// Every line must be ticked before an item can be delivered. A qualified reviewer should approve this list.
const CLEAN = 'Cleaned and disinfected';
export const SAFETY_CHECKS = {
  mobility: ['No cracks, bends or weakening rust', 'Brakes, wheels and rubber feet work', 'Folding and moving parts lock firmly', 'The weight limit is known', CLEAN],
  therapy: ['No cracks, tears or worn parts', 'It stands or holds steady in use', 'No sharp edges or loose pieces', 'The weight limit is known, where it applies', CLEAN],
  daily: ['No cracks, sharp edges or weakening rust', 'It stays steady and does not slip', 'Removable parts fit and lock', 'The weight limit is known, where it applies', CLEAN],
  support: ['No cracks, tears or sharp edges', 'Straps and fastenings hold', 'The size and side (left or right) are known', CLEAN],
};

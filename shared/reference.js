// Real reference data, loaded into every new database: the equipment catalogue and the hospital directory.
export const CATEGORIES = [
  ['mobility', 'Mobility'],
  ['therapy', 'Physiotherapy and exercise'],
  ['daily', 'Daily living'],
  ['support', 'Splints and supports'],
];
// id, category, name, description, must a professional assess fit before use?
export const TYPES = [
  ['wheelchair', 'mobility', 'Wheelchair', 'A manual chair for getting around when walking is not yet safe or possible.', 1],
  ['walking-frame', 'mobility', 'Walking frame', 'A light four-legged frame, with or without wheels, for steadier walking.', 1],
  ['quad-cane', 'mobility', 'Walking stick or quad cane', 'One-handed support. A four-point base gives extra steadiness.', 1],
  ['crutches', 'mobility', 'Crutches', 'Underarm or elbow crutches for people with enough arm strength on both sides.', 1],
  ['transfer-board', 'mobility', 'Transfer board', 'A smooth board for sliding between a bed, chair and wheelchair.', 1],
  ['parallel-bars', 'therapy', 'Parallel bars', 'Fixed rails for practising standing and walking in a clinic.', 1],
  ['therapy-ball', 'therapy', 'Exercise therapy ball', 'A large ball for balance and trunk exercises with a therapist.', 1],
  ['resistance-bands', 'therapy', 'Resistance bands', 'Stretch bands in graded strengths for rebuilding muscle.', 0],
  ['pedal-exerciser', 'therapy', 'Pedal exerciser', 'A small set of pedals used from a chair to exercise legs or arms.', 1],
  ['balance-board', 'therapy', 'Balance trainer', 'Boards and pads for practising balance under supervision.', 1],
  ['hand-exerciser', 'therapy', 'Hand exerciser', 'Grips, putty and balls for finger and hand strength.', 0],
  ['shower-chair', 'daily', 'Shower chair', 'A water-safe seat for washing without standing.', 0],
  ['commode', 'daily', 'Bedside commode', 'A chair with a removable pan for people who cannot reach a toilet safely.', 0],
  ['adaptive-utensils', 'daily', 'Adaptive utensils', 'Easy-grip or angled cutlery for eating with limited hand control.', 0],
  ['dressing-aid', 'daily', 'Dressing aids', 'Reachers, button hooks and sock aids for dressing with one hand.', 0],
  ['raised-toilet-seat', 'daily', 'Raised toilet seat', 'Adds height so that sitting down and standing up take less effort.', 0],
  ['afo', 'support', 'Ankle-foot orthosis (AFO)', 'A brace that holds the foot up while walking. It must be fitted by a professional.', 1],
  ['hand-splint', 'support', 'Wrist and hand splint', 'Supports the wrist and fingers in a safe position. Needs professional fitting.', 1],
  ['arm-sling', 'support', 'Arm sling or shoulder support', 'Supports a weak arm. A therapist should advise if and when to wear it.', 1],
];

/**
 * Hospitals listed from public sources in December 2026. They have NOT joined NeuroBridge:
 * `participating` stays 0 until a verified representative registers.
 * Each fact: [label, value, source URL or null, confirmed?]. Unconfirmed facts are shown as such.
 */
export const FACILITIES = [
  {
    id: 'kath', name: 'Komfo Anokye Teaching Hospital', type: 'teaching', region: 'Ashanti', town: 'Kumasi',
    website: 'https://kath.gov.gh', phone: '+233 556 490 029', email: 'info@kath.gov.gh',
    summary: 'Physiotherapy and stroke care reported',
    facts: [
      ['Phone and email', '+233 556 490 029, +233 593 830 400, info@kath.gov.gh', 'https://kath.gov.gh/contact-us/', 1],
      ['Postal address', 'P.O. Box 1934, Adum-Kumasi', 'https://kath.gov.gh/contact-us/', 1],
      ['Physiotherapy', 'Stroke survivors attend the physiotherapy department for outpatient rehabilitation, according to published research.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5679737', 1],
      ['Stroke unit', 'A six-bed stroke unit is mentioned in an undated news report. Current status needs checking.', 'https://www.myjoyonline.com/lifestyle/stroke-is-killing-more-people-than-malaria/', 0],
    ],
  },
  {
    id: 'kbth', name: 'Korle Bu Teaching Hospital', type: 'teaching', region: 'Greater Accra', town: 'Accra',
    website: 'https://kbth.gov.gh', phone: '+233 302 739 510', email: 'info@kbth.gov.gh',
    summary: 'Stroke unit and stroke rehabilitation',
    facts: [
      ['Phone and email', '+233 302 739 510, info@kbth.gov.gh', 'https://kbth.gov.gh/?p=2304', 1],
      ['Physiotherapy', 'The department lists stroke rehabilitation among its services and names a stroke team lead.', 'https://kbth.gov.gh/departments-centres/physiotherapy-department/', 1],
      ['Stroke unit', 'Listed under the Department of Medicine and Therapeutics.', 'https://kbth.gov.gh/department/department-of-medicine-therapeutics/', 1],
      ['Number of stroke beds', 'Reported as 20 when the unit opened in 2014. Current number needs checking.', 'https://graphiconline.com/news/general-news/korle-bu-stroke-unit-under-utilised.html', 0],
    ],
  },
  {
    id: 'ugmc', name: 'University of Ghana Medical Centre', type: 'teaching', region: 'Greater Accra', town: 'Accra',
    website: 'https://ugmedicalcentre.org', phone: '+233 302 550 843', email: 'info@ugmc.ug.edu.gh',
    summary: 'Neurorehabilitation, including stroke',
    facts: [
      ['Phone and email', '+233 302 550 843, info@ugmc.ug.edu.gh', 'https://ugmedicalcentre.org/department/36/front', 1],
      ['Address', 'P.O. Box LG 25, Legon, Accra. GPS GA-337-6980', 'https://ugmedicalcentre.org/contactus', 1],
      ['Neurorehabilitation', 'The physiotherapy clinic lists rehabilitation for stroke, Parkinson\'s disease, spinal cord injury and brain injury.', 'https://ugmedicalcentre.org/front/services/132', 1],
      ['Occupational therapy', 'Lists neurological rehabilitation and hand therapy.', 'https://ugmedicalcentre.org/department/36/front/services', 1],
      ['Opening hours', 'The clinic page and the contact page give different hours. Call before visiting.', 'https://ugmedicalcentre.org/department/25/front', 0],
    ],
  },
  {
    id: '37mh', name: '37 Military Hospital', type: 'military', region: 'Greater Accra', town: 'Accra',
    website: '', phone: '', email: '', summary: 'Physiotherapy department',
    facts: [
      ['Physiotherapy', 'Received a donation of equipment for its physiotherapy department in November 2024, according to the Ghana Armed Forces.', 'https://www.gafonline.mil.gh/publication/news/the-jessie-afari-foundation-donates-to-37-military-hospital', 1],
      ['Stroke patients', 'Took part in a 2021 study of stroke survivors referred to physiotherapy.', 'https://journals.unza.zm/index.php/medicine/article/view/420', 1],
      ['Phone', 'Public directories give conflicting numbers, so none is shown.', null, 0],
      ['Official website', 'Not found.', null, 0],
    ],
  },
  {
    id: 'imah', name: 'International Maritime Hospital', type: 'government', region: 'Greater Accra', town: 'Tema',
    website: 'https://imah.com.gh', phone: '+233 303 220 030', email: 'info@imah.com.gh',
    summary: 'Physiotherapy, walk-in or referral',
    facts: [
      ['Phone and email', '+233 303 220 030, info@imah.com.gh', 'https://imah.gov.gh/services-post/physiotherapy/', 1],
      ['Location', 'Community 3, Tema', 'https://imah.com.gh/about-us/working-hours/', 1],
      ['Physiotherapy', 'Accepts walk-in patients and referrals.', 'https://imah.gov.gh/services-post/physiotherapy/', 1],
      ['Stroke rehabilitation', 'No specific stroke service found. Ask the hospital.', null, 0],
      ['Ownership type', 'Listed here as a government hospital. This needs checking.', null, 0],
    ],
  },
  {
    id: 'suntreso', name: 'Suntreso Government Hospital', type: 'government', region: 'Ashanti', town: 'Kumasi',
    website: '', phone: '', email: '', summary: 'Physiotherapy unit treating stroke',
    facts: [
      ['Physiotherapy', 'A published study describes a physiotherapy unit that treats musculoskeletal and neurological conditions, including stroke.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13663254/', 1],
      ['Type', 'A public district hospital under the Ghana Health Service, established in 1963.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13663254/', 1],
      ['Phone', 'Public directories give conflicting numbers, so none is shown.', null, 0],
      ['Official website', 'Not found.', null, 0],
    ],
  },
  {
    id: 'hth', name: 'Ho Teaching Hospital', type: 'teaching', region: 'Volta', town: 'Ho',
    website: 'https://www.hth.gov.gh', phone: '+233 206 241 929', email: 'info@hth.gov.gh',
    summary: 'Stroke unit and physiotherapy',
    facts: [
      ['Stroke unit', 'Officially launched on 5 March 2025.', 'http://hth.gov.gh/news_hth_marks_world_stroke_day.html', 1],
      ['Physiotherapy', 'Listed among the hospital\'s services.', 'https://www.hth.gov.gh/about.html', 1],
      ['Address and email', 'P.O. Box MA 374, Ho. info@hth.gov.gh', 'https://www.hth.gov.gh/contact.html', 1],
      ['Phone', 'General line from the contact page. Other pages on the same site give different numbers.', 'https://www.hth.gov.gh/contact.html', 0],
    ],
  },
  {
    id: 'bank', name: 'The Bank Hospital', type: 'private', region: 'Greater Accra', town: 'Accra',
    website: 'https://thebankhospital.com', phone: '+233 302 739 373', email: 'info@thebankhospital.com',
    summary: 'Physiotherapy with a neurorehabilitation specialist',
    facts: [
      ['Phone and email', '+233 302 739 373, info@thebankhospital.com', 'https://thebankhospital.com/solution/physiotherapy/', 1],
      ['Address', 'Block F6, Shippi Road, Cantonments, Accra', 'https://www.lenmed.co.za/hospital/the-bank-hospital/', 1],
      ['Physiotherapy', 'Has a physiotherapy service. One physiotherapist\'s profile lists neurorehabilitation as a specialty.', 'https://thebankhospital.com/doctor/david-ablerdu-mensah/', 1],
      ['Stroke unit', 'No dedicated stroke unit found. Ask the hospital.', null, 0],
    ],
  },
];

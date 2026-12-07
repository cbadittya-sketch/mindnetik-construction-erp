// Standard residential BOQ template (G+N apartment building, Dhaka).
// Rates are Mindnetik indicative 2026 rates in BDT, built up as material/labour/equipment/subcontract.
// They are NOT PWD Schedule of Rates figures: import the official schedule in Rate library to replace them.
type Row = [desc: string, unit: string, q: number | string, rate: number, type?: string];
type Div = { name: string; sub: string; split: number[]; w: number; ll: number; rows: Row[] }[];
type BillT = { name: string; phase: string; divisions: { name: string; parts: Div }[] };

const S = { civil: [0.62, 0.3, 0.08, 0], earth: [0, 0.7, 0.3, 0], pile: [0.55, 0.25, 0.2, 0], steel: [0.88, 0.12, 0, 0], fin: [0.65, 0.33, 0.02, 0], supply: [0.85, 0.15, 0, 0], sub: [0, 0, 0, 1], prelim: [0.3, 0.3, 0.4, 0] };

function levelName(i: number) { if (i === 0) return 'Ground floor'; const s = i % 100 >= 11 && i % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as any)[i % 10] || 'th'; return `${i}${s} floor`; }

export function residentialTemplate(gfa: number, floors: number): BillT[] {
  const fa = gfa / floors; // area per floor
  const levels = Array.from({ length: floors }, (_, i) => i);
  const sup = levels.map(l => {
    const k = 1 + l * 0.004; // hoisting allowance per level
    return { name: levelName(l), parts: [
      { name: '', sub: 'Concrete', split: S.civil, w: 5, ll: 2, rows: [
        [`RCC in columns and shear walls, 28 MPa, including shuttering, propping and curing, ${levelName(l).toLowerCase()}`, 'm³', 'P' + 0.055 * fa, Math.round(16200 * k)],
        [`RCC in beams, 25 MPa, including shuttering, propping and curing, ${levelName(l).toLowerCase()}`, 'm³', 'P' + 0.045 * fa, Math.round(15600 * k)],
        [`RCC in suspended slab 125–150 mm, 25 MPa, including shuttering and curing, ${levelName(l).toLowerCase()}`, 'm³', 'P' + 0.09 * fa, Math.round(15400 * k)],
        [`RCC in staircase waist slab, landings and steps, ${levelName(l).toLowerCase()}`, 'm³', 'P' + 0.006 * fa, Math.round(16000 * k)],
        [`RCC in lintels, sunshades and drop walls, ${levelName(l).toLowerCase()}`, 'm³', 'P' + 0.008 * fa, Math.round(15800 * k)],
      ] as Row[] },
      { name: '', sub: 'Reinforcement', split: S.steel, w: 3, ll: 1, rows: [
        [`Deformed bar 500W in columns and shear walls, cut, bent, placed and bound, ${levelName(l).toLowerCase()}`, 'kg', 'P' + 32 * fa, Math.round(98 * k)],
        [`Deformed bar 500W in beams, ${levelName(l).toLowerCase()}`, 'kg', 'P' + 14 * fa, Math.round(98 * k)],
        [`Deformed bar 500W in slabs, ${levelName(l).toLowerCase()}`, 'kg', 'P' + 10 * fa, Math.round(98 * k)],
        [`Deformed bar 500W in stairs, lintels and sunshades, ${levelName(l).toLowerCase()}`, 'kg', 'P' + 2.5 * fa, Math.round(98 * k)],
      ] as Row[] },
      { name: '', sub: 'Masonry', split: S.civil, w: 4, ll: 2, rows: [
        [`Brickwork 250 mm, first class bricks in cement mortar 1:4, external walls, ${levelName(l).toLowerCase()}`, 'm³', 'P' + 0.06 * fa, Math.round(9200 * k)],
        [`Brickwork 125 mm, first class bricks in cement mortar 1:4, partition walls, ${levelName(l).toLowerCase()}`, 'm²', 'P' + (l === 0 ? 0.15 : 0.6) * fa, Math.round(1350 * k)],
      ] as Row[] },
    ] };
  });
  sup.push({ name: 'Roof', parts: [{ name: '', sub: 'Concrete', split: S.civil, w: 5, ll: 2, rows: [
    ['RCC in roof slab with 1:200 slope, 25 MPa, including shuttering and curing', 'm³', 'P' + 0.1 * fa, 15800],
    ['RCC in parapet, overhead water tank and lift machine room', 'm³', 'P' + 0.03 * fa, 16200],
    ['Deformed bar 500W in roof slab, parapet and water tank', 'kg', 'P' + 14 * fa, 99],
  ] as Row[] }] });

  const B: BillT[] = [
    { name: 'Preliminaries and general', phase: 'Mobilisation', divisions: [
      { name: 'Site establishment', parts: [{ name: '', sub: 'Mobilisation and facilities', split: S.prelim, w: 0, ll: 0, rows: [
        ['Mobilisation of plant, equipment and site facilities, and demobilisation on completion', 'LS', 'F1', 850000],
        ['Site office, store and labour shed, including maintenance and removal', 'LS', 'F1', 650000],
        ['Temporary hoarding, CI sheet on MS frame, 2.4 m high, painted', 'm', 'F220', 1800],
        ['Temporary water supply, including deep tube well connection and storage', 'LS', 'F1', 300000],
        ['Temporary electricity, including connection, metering and site distribution', 'LS', 'F1', 350000],
        ['Survey, setting out and level control for the contract period', 'LS', 'F1', 180000],
        ['Soil investigation, boreholes to 30 m with SPT and laboratory tests', 'Nos', 'F4', 65000],
      ] }] },
      { name: 'Site management and safety', parts: [{ name: '', sub: 'Running costs', split: S.prelim, w: 0, ll: 0, rows: [
        ['Site security, 24 hours, for the contract period', 'month', 'F24', 120000],
        ['Site cleaning and debris removal throughout the works', 'month', 'F24', 45000],
        ['Health, safety and environment: PPE, signage, first aid and safety officer', 'month', 'F24', 60000],
        ['Safety netting and edge protection to open floor edges', 'm²', 0.12, 280],
        ['External scaffolding for full building height, including tying and removal', 'm²', 0.55, 220],
        ['Progress photographs, monthly reports and coordination meetings', 'month', 'F24', 15000],
        ['As-built drawings, operation manuals and handover documents', 'LS', 'F1', 150000],
      ] }] },
      { name: 'Plant and insurance', parts: [{ name: '', sub: 'Plant hire and insurance', split: S.prelim, w: 0, ll: 0, rows: [
        ['Tower crane hire including operator, erection and dismantling', 'month', 'F14', 450000],
        ['Material hoist hire including operator', 'month', 'F16', 120000],
        ['Dewatering during excavation and substructure works', 'LS', 'F1', 350000],
        ["Contractor's all risk and third-party insurance", 'LS', 'F1', 650000],
        ['Performance security and bank guarantee charges', 'LS', 'F1', 300000],
      ] }] },
    ] },
    { name: 'Substructure', phase: 'Substructure', divisions: [
      { name: 'Earthwork', parts: [
        { name: '', sub: 'Excavation', split: S.earth, w: 0, ll: 0, rows: [
          ['Earthwork in excavation in foundation, all kinds of soil, up to 1.5 m depth, including dressing and stacking', 'm³', 0.11, 380],
          ['Extra over excavation for depth 1.5–3.0 m, including shoring', 'm³', 0.08, 160],
          ['Excavation for lift pit and underground water reservoir', 'm³', 0.012, 520],
          ['Disposal of surplus excavated earth within 5 km', 'm³', 0.05, 300],
        ] },
        { name: '', sub: 'Filling', split: [0.6, 0.3, 0.1, 0], w: 3, ll: 2, rows: [
          ['Backfilling with excavated earth in 150 mm layers, watered and compacted', 'm³', 0.09, 260],
          ['Sand filling under floors, FM 0.8, in layers, watered and compacted', 'm³', 0.06, 1150],
          ['Anti-termite treatment to foundation and plinth', 'm²', 0.12, 180],
        ] },
      ] },
      { name: 'Piling', parts: [{ name: '', sub: 'Bored piles', split: S.pile, w: 5, ll: 0, rows: [
        ['Bored cast-in-situ pile 500 mm dia, 25 m long, including boring, bentonite and concreting (reinforcement measured separately)', 'm', 0.36, 6200],
        ['Static pile load test to 2.5 times working load', 'Nos', 'F2', 350000],
        ['Pile integrity test', 'Nos', 'F40', 3500],
        ['Breaking pile heads to cut-off level and cleaning reinforcement', 'Nos', 'F96', 2500],
        ['Deformed bar 500W in piles, including cutting, bending and binding', 'kg', 6, 98],
      ] }] },
      { name: 'Foundation concrete', parts: [
        { name: '', sub: 'Blinding', split: S.civil, w: 5, ll: 2, rows: [
          ['Brick flat soling with first class bricks under footing and grade beam', 'm²', 0.09, 520],
          ['Plain cement concrete 1:3:6, 75 mm thick, under footing and grade beam', 'm³', 0.008, 9800],
        ] },
        { name: '', sub: 'Pile caps and grade beams', split: S.civil, w: 5, ll: 2, rows: [
          ['RCC in pile caps and mat foundation, 25 MPa, including shuttering and curing', 'm³', 0.075, 14500],
          ['RCC in grade beams, 25 MPa, including shuttering and curing', 'm³', 0.02, 15200],
          ['RCC in columns up to plinth level, 28 MPa', 'm³', 0.005, 16200],
          ['RCC in lift pit and retaining walls, 28 MPa, with waterproofing admixture', 'm³', 0.006, 16800],
          ['RCC in underground water reservoir walls and slabs, 28 MPa, waterproof', 'm³', 0.008, 16800],
          ['Deformed bar 500W in pile caps, mat and grade beams', 'kg', 9, 98],
          ['Deformed bar 500W in retaining walls and reservoir', 'kg', 1.2, 98],
        ] },
        { name: '', sub: 'Waterproofing', split: S.fin, w: 5, ll: 0, rows: [
          ['Damp-proof course 40 mm, 1:1.5:3 with waterproofing admixture', 'm²', 0.03, 650],
          ['Polythene sheet 0.2 mm under ground floor slab', 'm²', 0.09, 60],
          ['PVC waterstop 230 mm at construction joints in reservoir and lift pit', 'm', 0.01, 850],
        ] },
      ] },
    ] },
    { name: 'Superstructure', phase: 'Superstructure', divisions: sup as any },
    { name: 'Finishes', phase: 'Finishing', divisions: [
      { name: 'Plaster', parts: [{ name: '', sub: 'Wall and ceiling plaster', split: S.fin, w: 5, ll: 2, rows: [
        ['Cement plaster 12 mm, 1:4, to internal walls', 'm²', 2.2, 340],
        ['Cement plaster 20 mm, 1:4, to external walls with waterproofing admixture', 'm²', 0.75, 420],
        ['Cement plaster 6 mm, 1:4, to ceilings', 'm²', 0.95, 260],
        ['Neat cement finish to lift core and service shafts', 'm²', 0.05, 120],
        ['Plaster grooves and drip moulds', 'm', 0.15, 85],
      ] }] },
      { name: 'Flooring and wall tiles', parts: [
        { name: '', sub: 'Floors', split: S.fin, w: 6, ll: 1, rows: [
          ['Homogeneous floor tiles 600×600 on 25 mm 1:4 bed, apartments', 'm²', 0.65, 1650],
          ['Mirror-polish tiles 800×800 in entrance and lift lobbies', 'm²', 0.05, 2450],
          ['Anti-skid ceramic tiles 300×300 in toilets and kitchens', 'm²', 0.12, 1250],
          ['Granite to stair treads and risers, 20 mm, with nosing', 'm²', 0.04, 3800],
          ['Net cement finish with surface hardener in car parking', 'm²', 0.12, 380],
          ['Interlocking paver blocks in driveway and ramps', 'm²', 0.03, 1150],
        ] },
        { name: '', sub: 'Skirting, dado and counters', split: S.fin, w: 6, ll: 1, rows: [
          ['Tile skirting 100 mm high', 'm', 0.7, 230],
          ['Glazed wall tiles 300×600 in toilets up to 2.1 m', 'm²', 0.45, 1350],
          ['Glazed wall tiles 300×600 above kitchen counters', 'm²', 0.06, 1350],
          ['Granite kitchen counter top 20 mm with polished edge', 'm', 0.05, 6500],
        ] },
      ] },
      { name: 'Painting', parts: [{ name: '', sub: 'Paint systems', split: S.fin, w: 5, ll: 0, rows: [
        ['Wall putty, 2 coats, to internal walls and ceilings', 'm²', 3.1, 85],
        ['Primer, 1 coat, to internal walls and ceilings', 'm²', 3.1, 45],
        ['Plastic emulsion paint, 2 coats, to internal walls and ceilings', 'm²', 3.1, 160],
        ['Weather coat exterior paint, 2 coats over primer', 'm²', 0.75, 290],
        ['Enamel paint, 2 coats, to steel and timber surfaces', 'm²', 0.15, 230],
        ['Textured paint to feature walls in lobbies', 'm²', 0.05, 420],
      ] }] },
      { name: 'Roofing and ceilings', parts: [
        { name: '', sub: 'Roof', split: S.fin, w: 5, ll: 2, rows: [
          ['Roof waterproofing membrane, APP modified bitumen, 4 mm, with lapped joints', 'm²', 0.11, 1450],
          ['Lime terracing 100 mm over roof with brick chips', 'm²', 0.11, 720],
          ['Roof tiles 300×300 over terracing', 'm²', 0.11, 950],
          ['uPVC rainwater downpipes 100 mm with spouts and clamps', 'm', 0.06, 650],
        ] },
        { name: '', sub: 'False ceiling', split: S.fin, w: 5, ll: 0, rows: [
          ['Gypsum board false ceiling on GI frame in lobbies and corridors', 'm²', 0.06, 1650],
          ['PVC or metal strip ceiling in toilets', 'm²', 0.1, 850],
        ] },
      ] },
    ] },
    { name: 'Doors, windows and metalwork', phase: 'Finishing', divisions: [
      { name: 'Doors', parts: [{ name: '', sub: 'Doors and hardware', split: S.supply, w: 0, ll: 1, rows: [
        ['Main entrance door, solid teak 45 mm, with frame, lock and fittings', 'Nos', 0.0067, 65000],
        ['Internal flush door 35 mm with Chittagong teak frame', 'Nos', 0.04, 18500],
        ['Toilet door, PVC, with frame', 'Nos', 0.03, 9500],
        ['Fire-rated steel door, 1 hour, at stair and lift lobbies', 'Nos', 0.0025, 48000],
        ['Door hardware set: lock, handles, hinges and stopper', 'set', 0.08, 3500],
        ['Rolling shutter for car parking stores', 'm²', 0.006, 3800],
      ] }] },
      { name: 'Windows and glazing', parts: [{ name: '', sub: 'Windows', split: S.supply, w: 0, ll: 1, rows: [
        ['Thai aluminium sliding windows with 5 mm tinted glass', 'm²', 0.16, 4800],
        ['Aluminium louvre windows to toilets', 'm²', 0.03, 3900],
        ['MS grill to windows, 12 mm square bar, painted', 'm²', 0.16, 1650],
        ['Toughened glass partition 10 mm in entrance lobby', 'm²', 0.01, 6500],
      ] }] },
      { name: 'Metalwork', parts: [{ name: '', sub: 'Railings and gates', split: S.supply, w: 0, ll: 1, rows: [
        ['Stair railing, SS 304, with 50 mm handrail', 'm', 0.06, 6200],
        ['Balcony railing, MS with SS handrail, painted', 'm', 0.1, 4500],
        ['Main gate, fabricated MS, sliding, with track and motor provision', 'm²', 0.004, 6500],
        ['Stainless steel lift door frames', 'Nos', 0.0025, 18000],
      ] }] },
    ] },
    { name: 'Plumbing and sanitary', phase: 'Services', divisions: [
      { name: 'Water supply', parts: [{ name: '', sub: 'Pipes, valves and pumps', split: S.supply, w: 3, ll: 0, rows: [
        ['uPVC pipe 25 mm with fittings, concealed in walls', 'm', 0.45, 260],
        ['uPVC pipe 50 mm with fittings', 'm', 0.15, 480],
        ['GI pipe 50 mm riser with fittings and clamps', 'm', 0.05, 1350],
        ['Brass gate valve 25 mm', 'Nos', 0.04, 1800],
        ['Water lifting pump 3 HP with control panel', 'Nos', 'F2', 85000],
        ['Float valves, overflow and accessories for reservoir and roof tank', 'LS', 'F1', 45000],
      ] }] },
      { name: 'Drainage', parts: [{ name: '', sub: 'Soil, waste and storm', split: S.civil, w: 3, ll: 0, rows: [
        ['uPVC soil pipe 100 mm with fittings', 'm', 0.2, 650],
        ['uPVC waste pipe 50 mm with fittings', 'm', 0.25, 360],
        ['Floor trap with stainless grating', 'Nos', 0.04, 1200],
        ['Inspection pit 600×600, brick, with RCC cover', 'Nos', 0.0015, 18000],
        ['Septic tank, RCC, for 150 users', 'Nos', 'F1', 650000],
        ['Soak well 1.2 m dia, 6 m deep', 'Nos', 'F2', 95000],
        ['Surface drain 300 mm with RCC cover', 'm', 0.012, 3500],
      ] }] },
      { name: 'Sanitary fixtures', parts: [{ name: '', sub: 'Fixtures and fittings', split: S.supply, w: 0, ll: 0, rows: [
        ['European commode with cistern and seat cover', 'Nos', 0.03, 16500],
        ['Wash basin with pedestal and pillar cock', 'Nos', 0.03, 8500],
        ['Stainless steel double-bowl kitchen sink with mixer', 'Nos', 0.0067, 14500],
        ['Shower mixer with overhead shower', 'set', 0.03, 9500],
        ['Hand shower with stop cock', 'Nos', 0.03, 2800],
        ['Bathroom accessories set: towel rail, soap dish, tissue holder', 'set', 0.03, 4200],
        ['Mirror 600×900 with frame', 'Nos', 0.03, 3200],
        ['Water heater, 50 litre', 'Nos', 0.02, 16000],
      ] }] },
    ] },
    { name: 'Electrical', phase: 'Services', divisions: [
      { name: 'Wiring and points', parts: [{ name: '', sub: 'Points', split: S.supply, w: 3, ll: 0, rows: [
        ['Light point wiring, 1.5 rm copper in PVC conduit', 'point', 0.35, 1150],
        ['Fan point wiring with regulator box', 'point', 0.12, 1250],
        ['13 A socket outlet point, 2.5 rm', 'point', 0.2, 1550],
        ['20 A power point for AC and water heater, 4 rm', 'point', 0.06, 2650],
        ['TV and data point with Cat6 cable', 'point', 0.03, 1450],
        ['Intercom point', 'point', 0.0067, 1350],
        ['Modular switches and sockets', 'Nos', 0.6, 450],
      ] }] },
      { name: 'Distribution', parts: [{ name: '', sub: 'Boards, cables and earthing', split: S.supply, w: 2, ll: 0, rows: [
        ['Sub-distribution board per apartment with MCBs', 'Nos', 0.0067, 18500],
        ['Main distribution board with MCCBs', 'Nos', 'F1', 450000],
        ['Rising main cable 4C×50 rm XLPE', 'm', 0.008, 2800],
        ['Earthing system with copper plate electrodes and test pits', 'set', 'F4', 45000],
        ['Lightning protection system with copper tape', 'LS', 'F1', 280000],
        ['Metering panel and energy meters', 'LS', 'F1', 350000],
        ['Power factor improvement plant', 'LS', 'F1', 650000],
      ] }] },
      { name: 'Light fittings', parts: [{ name: '', sub: 'Common area lighting', split: S.supply, w: 0, ll: 0, rows: [
        ['LED panel light in lobbies and corridors', 'Nos', 0.02, 3200],
        ['LED bulkhead light in stairs and parking', 'Nos', 0.012, 2200],
        ['Emergency light with battery backup', 'Nos', 0.006, 3800],
        ['Illuminated exit sign', 'Nos', 0.003, 2800],
      ] }] },
    ] },
    { name: 'Fire, lifts and special systems', phase: 'Services', divisions: [
      { name: 'Fire protection', parts: [{ name: '', sub: 'Fire fighting and alarm', split: S.sub, w: 0, ll: 0, rows: [
        ['Fire hydrant system per floor: pipes, landing valve and hose reel', 'set', 'L', 85000],
        ['Fire pump set: electric, diesel and jockey pumps with controller', 'set', 'F1', 2400000],
        ['Addressable fire detection and alarm system', 'LS', 'F1', 1800000],
        ['Portable fire extinguisher, 6 kg ABC', 'Nos', 0.006, 4500],
      ] }] },
      { name: 'Building systems', parts: [{ name: '', sub: 'Security and communication', split: S.sub, w: 0, ll: 0, rows: [
        ["Builder's work in connection with lifts", 'LS', 'F1', 250000],
        ['CCTV system with NVR, 32 cameras', 'LS', 'F1', 650000],
        ['Video intercom system', 'LS', 'F1', 350000],
        ['Access control at main entrance', 'LS', 'F1', 280000],
      ] }] },
    ] },
    { name: 'External works', phase: 'External', divisions: [
      { name: 'Site works', parts: [{ name: '', sub: 'Boundary, paving and landscape', split: S.civil, w: 4, ll: 2, rows: [
        ['Boundary wall, 250 mm brick, 2.4 m high, with RCC columns and coping', 'm', 0.02, 9500],
        ['Guard house with toilet', 'LS', 'F1', 650000],
        ['RCC driveway 150 mm with welded mesh', 'm²', 0.03, 2400],
        ['Landscaping, turfing and planting', 'm²', 0.03, 650],
        ['Rainwater harvesting tank with filter', 'LS', 'F1', 450000],
        ['Building name signage and apartment numbering', 'LS', 'F1', 180000],
      ] }] },
    ] },
    { name: 'Provisional sums, PC sums and dayworks', phase: 'General', divisions: [
      { name: 'Provisional sums', parts: [{ name: '', sub: 'Provisional sums', split: S.sub, w: 0, ll: 0, rows: [
        ['Provisional sum for authority fees: RAJUK, DPDC/DESCO, WASA and Titas', 'PS', 'F1', 2500000, 'PROVISIONAL'],
        ['Provisional sum for unforeseen ground conditions', 'PS', 'F1', 1500000, 'PROVISIONAL'],
        ['Provisional sum for testing of materials', 'PS', 'F1', 400000, 'PROVISIONAL'],
      ] }] },
      { name: 'Prime cost sums', parts: [{ name: '', sub: 'Nominated supply', split: S.sub, w: 0, ll: 0, rows: [
        ['PC sum: passenger lifts, 13 persons, supply and installation by nominated supplier', 'Nos', 'F2', 4200000, 'PC_SUM'],
        ['PC sum: substation 500 kVA with HT and LT panels', 'PC', 'F1', 6500000, 'PC_SUM'],
        ['PC sum: standby generator 250 kVA with ATS', 'PC', 'F1', 5200000, 'PC_SUM'],
      ] }] },
      { name: 'Dayworks', parts: [{ name: '', sub: 'Daywork schedule', split: S.sub, w: 0, ll: 0, rows: [
        ['Daywork labour: mason', 'hour', 'F200', 120, 'DAYWORK'],
        ['Daywork labour: helper', 'hour', 'F300', 80, 'DAYWORK'],
        ['Daywork labour: carpenter', 'hour', 'F150', 120, 'DAYWORK'],
        ['Daywork plant: excavator with operator', 'hour', 'F40', 3500, 'DAYWORK'],
      ] }] },
    ] },
  ];
  return B.map(b => ({ ...b, divisions: b.divisions.map(d => ({ ...d, parts: d.parts.map(p => ({ ...p, rows: p.rows.map(r => {
    const q = typeof r[2] === 'number' ? r[2] * gfa : r[2] === 'L' ? floors : String(r[2]).startsWith('P') ? +String(r[2]).slice(1) : +String(r[2]).slice(1);
    return [r[0], r[1], Math.round(q * 100) / 100, r[3], r[4]] as Row;
  }) })) })) }));
}

// Flatten into item records ready for insert.
export function templateItems(gfa: number, floors: number) {
  const out: { bill: { no: number; name: string; phase: string }; division: { no: number; name: string }; item: any }[] = [];
  residentialTemplate(gfa, floors).forEach((b, bi) => b.divisions.forEach((d, di) => {
    let seq = 0;
    d.parts.forEach(p => p.rows.forEach(r => {
      seq++;
      const [desc, unit, qty, rate, type = 'MEASURED'] = r as any;
      const [m, l, e, sc] = p.split; const f = 1 + (p.w + p.ll) / 100;
      const item = type === 'MEASURED'
        ? { material: Math.round(rate * m / f * 100) / 100, wastagePct: p.w, leadsPct: p.ll, labour: Math.round(rate * l * 100) / 100, equipment: Math.round(rate * e * 100) / 100, subcontract: Math.round(rate * sc * 100) / 100, fixedRate: 0 }
        : { material: 0, wastagePct: 0, leadsPct: 0, labour: 0, equipment: 0, subcontract: 0, fixedRate: rate };
      out.push({ bill: { no: bi + 1, name: b.name, phase: b.phase }, division: { no: di + 1, name: d.name }, item: {
        code: `${bi + 1}.${String(di + 1).padStart(2, '0')}.${String(seq).padStart(3, '0')}`, sort: seq, subDivision: p.sub, description: desc, unit, type, qty, refRate: rate, ...item,
      } });
    }));
  }));
  return out;
}

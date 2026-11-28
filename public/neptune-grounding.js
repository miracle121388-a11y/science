// Baseline symbolic and graph seed for interactive Neptune discovery.

export const NEPTUNE_LAB_PHENOMENON =
  '在海王星发现之前，天文学家发现天王星的观测黄经与七大行星牛顿星历预报持续偏离，至 1845 年累积达约 133″（逾 2 角分）。当前符号知识库已载入 6 条经典天体力学公理与已知七大行星基准事实，尚未接入误差排查数据与外轨道扰动假说。';

const SEED_NODES = [
  {
    id: 'nep_newton_grav',
    label: '牛顿万有引力定律',
    kind: 'knowledge',
    lane: 0,
    col: 0,
    order: 0,
    accent: false,
    detail: '经典天体力学基本引力定律：两体间引力与质量乘积成正比、与距离平方成反比。',
    formula:
      'gravitational_force(A, B, F) :- mass(A, M1), mass(B, M2), distance(A, B, R), inverse_square(M1, M2, R, F).',
  },
  {
    id: 'nep_kepler_third',
    label: '开普勒第三定律',
    kind: 'knowledge',
    lane: 0,
    col: 0,
    order: 1,
    accent: false,
    detail: '行星公转周期平方与轨道半长轴立方成正比，刚性耦合外行星轨道半径与会合周期。',
    formula:
      'kepler_harmonic_law(Body, SemiMajorAU, PeriodYr) :- solar_mass(M), harmonic_relation(SemiMajorAU, PeriodYr, M).',
  },
  {
    id: 'nep_lagrange_pert',
    label: '拉格朗日微扰方程',
    kind: 'knowledge',
    lane: 0,
    col: 0,
    order: 2,
    accent: false,
    detail: '多体摄动微分方程，既可正演已知巨行星摄动，也可由残差反演未知引力源方位与质量。',
    formula:
      'secular_perturbation(Target, Source, DeltaLon) :- gravitational_force(Target, Source, F), orbital_elements(Target, E), integrate_lagrange(F, E, DeltaLon).',
  },
  {
    id: 'nep_angular_mom',
    label: '角动量守恒与黄道共面',
    kind: 'knowledge',
    lane: 0,
    col: 0,
    order: 3,
    accent: false,
    detail: '太阳系大行星轨道倾角均约束在黄道面窄带内，显著压缩外行星巡天自由度。',
    formula: 'angular_momentum_conserved(solar_system) :- ecliptic_inclination_bound(major_planets, deg(3.5)).',
  },
  {
    id: 'nep_albedo_flux',
    label: '行星光度与视圆面定律',
    kind: 'knowledge',
    lane: 0,
    col: 0,
    order: 4,
    accent: false,
    detail: '由外行星日心距离与物理半径可推算反射视星等及可分辨视圆面角直径。',
    formula:
      'planetary_brightness(Body, DistAU, RadiusKm, Mag, DiskArcsec) :- reflected_flux(DistAU, RadiusKm, Mag), angular_diameter(DistAU, RadiusKm, DiskArcsec).',
  },
  {
    id: 'nep_astrometry',
    label: '子午仪天体测量归算',
    kind: 'knowledge',
    lane: 0,
    col: 0,
    order: 5,
    accent: false,
    detail: '扣除岁差、章动、光行差与大气折射后的精密子午环天体测量坐标归算规范。',
    formula:
      'astrometric_reduction(RawTransit, TrueLon) :- correct_precession(RawTransit, P), correct_aberration_refraction(P, TrueLon).',
  },
  {
    id: 'nep_giant_ephem',
    label: '木星与土星精密星历',
    kind: 'observation',
    lane: 0,
    col: 1,
    order: 0,
    accent: false,
    detail: '木星（5.20 AU, 317.8 M⊕）与土星（9.58 AU, 95.2 M⊕）质量已由各自卫星周期独立测定并扣除摄动。',
    formula: 'known_giants(jupiter(a(5.20), m(317.8)), saturn(a(9.58), m(95.2)), satellite_calibrated(true)).',
  },
  {
    id: 'nep_bode_scale',
    label: '提丢斯-波得经验尺度',
    kind: 'knowledge',
    lane: 0,
    col: 1,
    order: 1,
    accent: false,
    detail: '行星半长轴的经验数列，可作为待检验的轨道先验。',
    formula: 'titius_bode_prior(planet_index(8), initial_guess_au(38.8)).',
  },
  {
    id: 'nep_herschel_1781',
    label: '1781 赫歇尔发现天王星',
    kind: 'observation',
    lane: 0,
    col: 1,
    order: 2,
    accent: false,
    detail: '威廉·赫歇尔于 1781 年发现天王星，测定基准半长轴 19.19 AU、公转周期 84.0 年、质量约 14.54 M⊕。',
    formula: 'planet_orbit(uranus, discovered(1781), semi_major_au(19.19), period_yr(84.0), mass_earth(14.54)).',
  },
  {
    id: 'nep_pre1781_records',
    label: '1690–1771 十九次古记录',
    kind: 'observation',
    lane: 0,
    col: 1,
    order: 3,
    accent: false,
    detail: '弗拉姆斯蒂德、勒莫尼耶与布拉德雷在 1690–1771 年间曾 19 次将天王星当作恒星记录。',
    formula:
      'pre_discovery_catalog(uranus, count(19), span(1690, 1771), observers([flamsteed, lemonnier, bradley])).',
  },
  {
    id: 'nep_perturbation_kernel',
    label: '七大行星摄动正反演核',
    kind: 'method',
    lane: 0,
    col: 2,
    order: 0,
    accent: false,
    detail: '联立万有引力、拉格朗日微扰与木土星历计算天王星理论黄经，同时支持外源摄动反演。',
    formula:
      'predicted_uranus_longitude(Epoch, Lon) :- known_giants(J, S, _), secular_perturbation(uranus, J, DJ), secular_perturbation(uranus, S, DS), planet_orbit(uranus, _, _, _, _), combine_ephemeris(Epoch, DJ, DS, Lon).',
  },
  {
    id: 'anomaly',
    label: '天王星 133″ 轨道偏差',
    kind: 'observation',
    lane: 2,
    col: 0,
    order: 0,
    accent: true,
    detail: NEPTUNE_LAB_PHENOMENON,
    formula:
      'observed_anomaly(uranus_longitude, deviation_arcsec(133.0), epoch(1845), unexplained_by(seven_planet_model)).',
  },
];

const SEED_EDGES = [
  {id: 'seed_e1', from: 'nep_newton_grav', to: 'nep_perturbation_kernel', label: '万有引力', type: 'inference', accent: false},
  {id: 'seed_e2', from: 'nep_kepler_third', to: 'nep_perturbation_kernel', label: '周期约束', type: 'context', accent: false},
  {id: 'seed_e3', from: 'nep_lagrange_pert', to: 'nep_perturbation_kernel', label: '微扰展开', type: 'inference', accent: false},
  {id: 'seed_e4', from: 'nep_giant_ephem', to: 'nep_perturbation_kernel', label: '木土摄动', type: 'inference', accent: false},
  {id: 'seed_e5', from: 'nep_herschel_1781', to: 'nep_perturbation_kernel', label: '基准轨道', type: 'inference', accent: false},
];

function makeClause(id, code, kind, label, linkedNodeIds) {
  return {
    id,
    code,
    kind,
    label,
    linkedNodeIds: [...linkedNodeIds],
    nodeId: linkedNodeIds[0],
    nodeIds: [...linkedNodeIds],
    changed: false,
  };
}

const SEED_CLAUSES = [
  makeClause(
    'nc_newton_grav',
    [
      'mass(sun, solar_unit(1.0)).',
      'mass(uranus, earth_mass(14.54)).',
      'mass(jupiter(a(5.20), m(317.8)), earth_mass(317.8)).',
      'mass(saturn(a(9.58), m(95.2)), earth_mass(95.2)).',
      'distance(uranus, jupiter(a(5.20), m(317.8)), au(14.0)).',
      'distance(uranus, saturn(a(9.58), m(95.2)), au(9.6)).',
      'inverse_square(M1, M2, R, newtonian_flux(M1, M2, R)).',
      'gravitational_force(A, B, F) :- mass(A, M1), mass(B, M2), distance(A, B, R), inverse_square(M1, M2, R, F).',
    ].join('\n'),
    'rule',
    '物理公理 · 两体间万有引力随距离平方反比衰减。',
    ['nep_newton_grav'],
  ),
  makeClause(
    'nc_kepler_third',
    [
      'solar_mass(1.0).',
      'harmonic_relation(SemiMajorAU, PeriodYr, 1.0).',
      'kepler_harmonic_law(Body, SemiMajorAU, PeriodYr) :- solar_mass(M), harmonic_relation(SemiMajorAU, PeriodYr, M).',
    ].join('\n'),
    'rule',
    '物理公理 · 行星公转周期平方与轨道半长轴立方成正比。',
    ['nep_kepler_third'],
  ),
  makeClause(
    'nc_lagrange_pert',
    [
      'orbital_elements(uranus, elements(a(19.19), e(0.047))).',
      'integrate_lagrange(F, E, delta_lon(F, E)).',
      'secular_perturbation(Target, Source, DeltaLon) :- gravitational_force(Target, Source, F), orbital_elements(Target, E), integrate_lagrange(F, E, DeltaLon).',
    ].join('\n'),
    'rule',
    '物理公理 · 多体轨道摄动正演与未知引力源反演微扰方程。',
    ['nep_lagrange_pert'],
  ),
  makeClause(
    'nc_angular_mom',
    [
      'ecliptic_inclination_bound(major_planets, deg(3.5)).',
      'angular_momentum_conserved(solar_system) :- ecliptic_inclination_bound(major_planets, deg(3.5)).',
    ].join('\n'),
    'rule',
    '物理公理 · 大行星轨道近似共面于黄道面且总角动量守恒。',
    ['nep_angular_mom'],
  ),
  makeClause(
    'nc_albedo_flux',
    [
      'planetary_brightness(Body, DistAU, RadiusKm, Mag, DiskArcsec) :- reflected_flux(DistAU, RadiusKm, Mag), angular_diameter(DistAU, RadiusKm, DiskArcsec).',
    ].join('\n'),
    'rule',
    '物理公理 · 太阳系外巨行星可由距离与半径推算视星等与可分辨视圆面。',
    ['nep_albedo_flux'],
  ),
  makeClause(
    'nc_astrometry',
    [
      'correct_precession(meridian_transit, precessed_transit).',
      'correct_aberration_refraction(precessed_transit, true_ecliptic_lon).',
      'astrometric_reduction(RawTransit, TrueLon) :- correct_precession(RawTransit, P), correct_aberration_refraction(P, TrueLon).',
    ].join('\n'),
    'rule',
    '物理公理 · 扣除岁差、章动、光行差与大气折射的精密子午仪归算。',
    ['nep_astrometry'],
  ),
  makeClause(
    'nc_giant_ephem',
    'known_giants(jupiter(a(5.20), m(317.8)), saturn(a(9.58), m(95.2)), satellite_calibrated(true)).',
    'fact',
    '基准事实 · 木星与土星轨道和质量已由卫星公转周期独立精确测定。',
    ['nep_giant_ephem'],
  ),
  makeClause(
    'nc_bode_scale',
    'titius_bode_prior(planet_index(8), initial_guess_au(38.8)).',
    'fact',
    '经验先验 · 波得定则给出假设中第八颗行星的半长轴初估约 38.8 AU。',
    ['nep_bode_scale'],
  ),
  makeClause(
    'nc_herschel_1781',
    'planet_orbit(uranus, discovered(1781), semi_major_au(19.19), period_yr(84.0), mass_earth(14.54)).',
    'fact',
    '基准事实 · 赫歇尔 1781 年发现天王星，测定半长轴 19.19 AU、周期 84.0 年。',
    ['nep_herschel_1781'],
  ),
  makeClause(
    'nc_pre1781_records',
    'pre_discovery_catalog(uranus, count(19), span(1690, 1771), observers([flamsteed, lemonnier, bradley])).',
    'fact',
    '基准事实 · 1690–1771 年间天文学家曾 19 次将天王星误作恒星编目记录。',
    ['nep_pre1781_records'],
  ),
  makeClause(
    'nc_perturbation_kernel',
    [
      'combine_ephemeris(epoch_1845, DJ, DS, seven_planet_lon(DJ, DS)).',
      'predicted_uranus_longitude(Epoch, Lon) :- known_giants(J, S, _), secular_perturbation(uranus, J, DJ), secular_perturbation(uranus, S, DS), planet_orbit(uranus, _, _, _, _), combine_ephemeris(Epoch, DJ, DS, Lon).',
    ].join('\n'),
    'rule',
    '核心推理核 · 七大行星轨道正反演推理核（正演木土摄动并支持未知外源反演）。',
    ['nep_perturbation_kernel'],
  ),
  makeClause(
    'nc_anomaly_main',
    'observed_anomaly(uranus_longitude, deviation_arcsec(133.0), epoch(1845), unexplained_by(seven_planet_model)).',
    'fact',
    '核心孤立现象 · 1845 年天王星实测黄经偏离七大行星牛顿理论值约 133″（解释断层）。',
    ['anomaly'],
  ),
];

export const NEPTUNE_LAB_SEED = {
  id: 'N0',
  title: '七大行星基准与 133″ 解释断层',
  status: '解释断层 · 待实验数据接地',
  sourceStatus: 'isolated',
  phenomenon: NEPTUNE_LAB_PHENOMENON,
  assessment:
    '知识网络出现解释断层：6 条经典天体力学公理与已知七大行星基准事实无法推导右侧孤立的「天王星 133″ 轨道偏差」。可以补充观测，提出竞争假说并设计检验。',
  focusNodeIds: ['anomaly'],
  nodes: SEED_NODES,
  edges: SEED_EDGES,
  clauses: SEED_CLAUSES,
  predicates: SEED_CLAUSES,
  graph: {
    title: 'N0 · 经典七大行星基准知识网络（检测到 133″ 轨道偏差断层）',
    status: '解释断层 · 待实验数据接地',
    nodes: SEED_NODES,
    edges: SEED_EDGES,
  },
};

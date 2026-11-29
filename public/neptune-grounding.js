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

export const NEPTUNE_OBSERVATION_ARCHIVES = Object.freeze([
  Object.freeze({
    id: 'obs_three_observatories',
    topics: ['三台站', '三座天文台', '台站一致性', '古星表', '单台仪器', '仪器系统偏差', '布瓦尔星历'],
    stage: '01 观测',
    title: '三座天文台与布瓦尔星历',
    span: '1781–1845',
    summary: '格林尼治、巴黎与柯尼斯堡同步记录 +133″ 偏离；剔除 19 次古星表后现代观测仍超 2 角分。',
    text: '【三台站同步天体测量与布瓦尔星历复核（1781–1845）】格林尼治（艾里子午环）、巴黎（阿喇戈子午仪）与柯尼斯堡（贝塞尔定标，单次测角不确定度 ±0.8″）在 1845 年历元独立测得天王星黄经较七大行星牛顿星历一致偏离 +133″（逾 2 角分），台站间互差小于 1.5″。此外，即便完全剔除 1690–1771 年全部 19 次古星表误录、仅用 1781–1845 年现代高精度子午观测拟合（布瓦尔 1821 星历检验），天王星残差在 1845 年仍超过 120″。',
    source: '教学案例整理 · 三台站对照与布瓦尔星历复核',
    kind: 'observation',
    suggestedPrompt:
      '请基于已载入的三座天文台同步观测与布瓦尔星历复核记录，检验“古星表误差”和“单台仪器系统偏差”两项假说是否与观测直接冲突，并在 Prolog 知识库中接地事实与剪枝冲突分支。',
  }),
  Object.freeze({
    id: 'obs_giants_halley',
    topics: ['木土质量', '卫星定标', '远距引力', '哈雷彗星', '木星质量', '土星质量'],
    stage: '02 约束',
    title: '木土卫星定质量与哈雷彗星回归',
    span: '1759–1835',
    summary: '案例记录给出木土质量的不确定度上限与哈雷彗星回归时差，用于检验具体的质量或引力修正。',
    text: '【外行星质量锁定与远距万有引力检验（1759–1835）】由木星伽利略卫星与土星泰坦轨道周期独立测得木星质量 317.8 M⊕、土星质量 95.2 M⊕（相对不确定度 <0.2%），且木土 5:2 大不等周期与牛顿摄动完美吻合，不存在为凑合天王星而大幅调整木土质量的空间。同时，哈雷彗星在 1759 年与 1835 年两次回归中，轨道远日点延伸至 35.1 AU（远超天王星 19.2 AU），其过近日点时刻与标准牛顿平方反比万有引力预报吻合至数小时内。',
    source: '教学案例整理 · 卫星定质量与哈雷彗星回归',
    kind: 'observation',
    suggestedPrompt:
      '请结合已载入的木土卫星定质量与哈雷彗星 35.1 AU 回归记录，检验“微调木土质量”与“修改远距平方反比引力定律”两项假说，剪枝冲突分支并保留仍可成立的竞争假说。',
  }),
  Object.freeze({
    id: 'obs_uranus_residuals',
    topics: ['逐历元', '时间序列', '残差曲线', '碰撞', '阻尼'],
    stage: '03 残差',
    title: '天王星逐历元黄经残差曲线',
    span: '1781–1845',
    summary: '1781–1822 持续超前（峰值 +68″），1822 会合后转为滞后减速，1845 偏离达 133″。',
    text: '【天王星 1781–1845 逐历元黄经残差时间序列】以七大行星基准星历扣除木土摄动后，天王星黄经残差随历元呈光滑连续变号波形：1781 年 0″，1790 年 +12″，1800 年 +24″，1810 年 +45″，1822 年在黄经约 280° 附近达正向超前峰值 +68″；1822 年会合拐点之后切向加速度反转，天王星持续减速滞后，1830 年相对峰值回落，1838 年偏离突破 -72″，至 1845 年相对 1821 星历总偏离达 133″。该光滑变号特征与单调衰减的以太阻尼或 1822 年前后的瞬时彗星撞击折点不符，指向一颗位于天王星轨道之外的未知大质量行星在 1822 年前后发生合相摄动。',
    source: '教学案例整理 · 天王星 1781–1845 年残差序列',
    kind: 'observation',
    suggestedPrompt:
      '请根据已载入的天王星 1781–1845 逐历元黄经残差曲线，检验以太阻尼与彗星撞击假说，记录曲线能区分的机制，并说明检验外行星假说还需要哪份独立资料。',
  }),
  Object.freeze({
    id: 'forecast_search_window',
    topics: ['观测前预报', '搜索坐标', '搜索窗', '定量预言', '巡天窗口', '巡天预报'],
    stage: '04 预报',
    title: '观测前的巡天预报',
    span: '1846',
    summary: '复核历史教学案例给出的搜索中心和容差。',
    text: '【巡天前的预报 · 教学案例 N9】案例给出的候选外行星搜索中心为黄经 326°，搜索容差为 ±1°，预期亮度为 8–9 等，视圆面约 3″。此记录只提供待检验的预报，观测结果尚未知。',
    source: '本库海王星历史教学案例 · N9 定量巡天预报',
    kind: 'case-prediction',
    suggestedPrompt: '请将这份案例预报中的搜索中心与容差写成可执行的定量预言，保留预报来源，然后交由模拟望远镜独立检验。',
  }),
]);

export const NEPTUNE_TRUE_EPHEMERIS_1846 = Object.freeze({
  date: '1846-09-23',
  longitudeDeg: 326.87,
  longitudeLabel: '326°52′',
  magnitude: 8.0,
  diskArcsec: 2.5,
  constellation: '宝瓶座',
});

function formatLongitudeDms(deg) {
  const norm = ((deg % 360) + 360) % 360;
  const whole = Math.floor(norm);
  const mins = Math.round((norm - whole) * 60);
  if (mins === 60) return `${(whole + 1) % 360}°00′`;
  return `${whole}°${String(mins).padStart(2, '0')}′`;
}

export function simulateTelescopeObservation({
  longitudeDeg,
  toleranceDeg = 1.0,
  useStarChart = true,
} = {}) {
  const lon = Number(longitudeDeg);
  if (!Number.isFinite(lon) || lon < 0 || lon > 360) {
    return {
      ok: false,
      error: '请输入 0° 至 360° 之间的有效预测黄经。',
    };
  }
  const rawTol = Number(toleranceDeg);
  const tol = Number.isFinite(rawTol) ? Math.min(5, Math.max(0.1, rawTol)) : 1.0;
  const normLon = lon % 360;
  const rawDiff = Math.abs(normLon - NEPTUNE_TRUE_EPHEMERIS_1846.longitudeDeg);
  const deltaDeg = Math.min(rawDiff, 360 - rawDiff);
  const lonText = formatLongitudeDms(normLon);
  const tolText = tol.toFixed(1);
  const chartText = useStarChart ? '对照柏林学院第 XXI 小时星图' : '未对照星图（仅目视扫描）';

  if (deltaDeg > tol) {
    const text = `【1846-09-23 虚拟望远镜巡天报告 · 未检出】以黄经 ${lonText}（${normLon.toFixed(2)}°）为中心、容差 ±${tolText}°、${chartText}搜寻，视场内仅记录到已知星表恒星，未发现 8–9 等未编目移动天体或可分辨视圆面。`;
    return {
      ok: true,
      outcome: 'empty_sky',
      badge: '未检出',
      title: `空天区巡天 · ${lonText} ±${tolText}° 未发现目标`,
      longitudeDeg: normLon,
      toleranceDeg: tol,
      useStarChart: Boolean(useStarChart),
      deltaDeg: Number(deltaDeg.toFixed(2)),
      reportText: text,
      observationItem: {
        id: `obs_scope_miss_${Math.round(normLon * 10)}_${Math.round(tol * 10)}`,
        title: `巡天未检出 (${lonText} ±${tolText}°)`,
        text,
        source: '模拟望远镜 · 1846-09-23 场景',
        simulation: {outcome: 'empty_sky', longitudeDeg: normLon, toleranceDeg: tol, useStarChart: Boolean(useStarChart)},
        kind: 'observation',
      },
      suggestedPrompt: `我在黄经 ${lonText} ±${tolText}°（${chartText}）执行了望远镜巡天，但未检出移动天体。请分析此次空检是说明轨道预言方位存在偏差，还是搜索窗口过窄，并更新下一步反演建议。`,
    };
  }

  if (!useStarChart) {
    const text = `【1846-09-23 虚拟望远镜巡天报告 · 暗星混淆漏检】以黄经 ${lonText}（${normLon.toFixed(2)}°）为中心、容差 ±${tolText}° 目视扫视该天区，因未启用柏林学院第 XXI 小时星图逐星比对且未立即进行次夜位移复测，视场内 8.0 等目标混入数十颗未编目暗星中未能当场识别（历史查里斯漏检效应）。`;
    return {
      ok: true,
      outcome: 'missed_no_chart',
      badge: '暗星漏检',
      title: `巡天漏检 · ${lonText} 未启用星图比对`,
      longitudeDeg: normLon,
      toleranceDeg: tol,
      useStarChart: false,
      deltaDeg: Number(deltaDeg.toFixed(2)),
      reportText: text,
      observationItem: {
        id: `obs_scope_nochart_${Math.round(normLon * 10)}`,
        title: `无星图巡天漏检 (${lonText})`,
        text,
        source: '模拟望远镜 · 1846-09-23 无星图场景',
        simulation: {outcome: 'missed_no_chart', longitudeDeg: normLon, toleranceDeg: tol, useStarChart: false},
        kind: 'observation',
      },
      suggestedPrompt: `我在黄经 ${lonText} ±${tolText}° 执行了无星图目视巡天，未当场识别出移动天体。请区分“巡天方法漏检”与“预言方位落空”，并说明需要补充哪些星图比对或次夜复测判据。`,
    };
  }

  const text = `【模拟望远镜报告 · 柏林 1846-09-23 场景 · 命中目标】以黄经 ${lonText}（${normLon.toFixed(2)}°）为中心、容差 ±${tolText}° 并对照柏林学院第 XXI 小时星图搜寻，在宝瓶座黄经 ${NEPTUNE_TRUE_EPHEMERIS_1846.longitudeLabel}（${NEPTUNE_TRUE_EPHEMERIS_1846.longitudeDeg}°，距预言中心仅 ${deltaDeg.toFixed(2)}°）发现一颗星图未录的 ${NEPTUNE_TRUE_EPHEMERIS_1846.magnitude.toFixed(1)} 等天体；高倍目镜下呈可分辨行星视圆面（直径约 ${NEPTUNE_TRUE_EPHEMERIS_1846.diskArcsec.toFixed(1)}″），9 月 24 日复测确认其沿黄道以行星角速度逆行移动。`;
  return {
    ok: true,
    outcome: 'hit',
    badge: '模拟命中',
    title: `模拟巡天命中 · ${NEPTUNE_TRUE_EPHEMERIS_1846.longitudeLabel}（偏离 ${deltaDeg.toFixed(2)}°）`,
    longitudeDeg: normLon,
    toleranceDeg: tol,
    useStarChart: true,
    deltaDeg: Number(deltaDeg.toFixed(2)),
    reportText: text,
    observationItem: {
      id: 'obs_berlin_1846_hit',
      title: `模拟望远镜命中 (${NEPTUNE_TRUE_EPHEMERIS_1846.longitudeLabel})`,
      text,
      source: '模拟望远镜 · 复现柏林 1846-09-23 / 09-24 场景',
      simulation: {outcome: 'hit', longitudeDeg: normLon, toleranceDeg: tol, useStarChart: true},
      kind: 'observation',
    },
    suggestedPrompt: `模拟望远镜已在黄经 ${NEPTUNE_TRUE_EPHEMERIS_1846.longitudeLabel}（距设定中心 ${deltaDeg.toFixed(2)}°）对照柏林 XXI 星图捕获一颗 8.0 等、视圆面 2.5″ 且次夜逆行移动的未知行星。请核对定量预言，并在 Prolog 知识库中检验是否达成 empirically_verified 实证闭环。`,
  };
}

// These clauses describe the teaching records, including their limits. Only a tool
// result with matching content can contribute the associated source's facts.
const surveyForecast = Object.freeze({body: 'trans_uranian_giant', longitudeDeg: 326, toleranceDeg: 1});

export function isSubmittedArchive(item, id) {
  if (item?.id !== id) return false;
  const archive = NEPTUNE_OBSERVATION_ARCHIVES.find(entry => entry.id === id);
  return archive && item.kind === archive.kind && item.text === archive.text;
}

function samePointing(a, b) {
  return Number.isFinite(a?.longitudeDeg) && Number.isFinite(b?.longitudeDeg) &&
    a.longitudeDeg >= 0 && a.longitudeDeg <= 360 && b.longitudeDeg >= 0 && b.longitudeDeg <= 360 &&
    a.longitudeDeg % 360 === b.longitudeDeg % 360 &&
    Number.isFinite(a.toleranceDeg) && a.toleranceDeg >= 0.1 && a.toleranceDeg <= 5 &&
    a.toleranceDeg === b.toleranceDeg;
}

export function isGroundedForecast(evidence, prediction) {
  return prediction?.body === surveyForecast.body && samePointing(surveyForecast, prediction) &&
    evidence.some(item => isSubmittedArchive(item, 'forecast_search_window'));
}

export function matchesTelescopeReceipt(item, prediction) {
  const measurement = item?.simulation;
  if (!prediction?.body || item?.testedBody !== prediction.body || !samePointing(measurement, prediction) ||
      typeof measurement.useStarChart !== 'boolean') return false;
  const receipt = simulateTelescopeObservation(measurement).observationItem;
  return receipt?.id === item.id && receipt.kind === item.kind && receipt.text === item.text &&
    receipt.simulation.outcome === measurement.outcome;
}

export function neptuneToolClauses(evidence = []) {
  const clauses = [];
  function add(sourceEvidenceId, id, code, label, kind = 'fact') {
    clauses.push({id: 'tool_' + id, code, kind, label, sourceEvidenceId});
  }
  function has(id) {
    return evidence.some(item => isSubmittedArchive(item, id));
  }
  const stations = 'obs_three_observatories';
  if (has(stations)) {
    add(stations, 'stations', 'case_station_agreement(3, residual_arcsec(133), spread_below_arcsec(1.5)).', '三台站同向残差与台站间差值上限');
    add(stations, 'catalog_refit', 'case_modern_refit(excluded_old_records(19), residual_above_arcsec(120)).', '剔除古星表后的现代观测拟合');
    add(stations, 'catalog_test', 'case_rules_out(old_catalog_as_sole_cause) :- case_modern_refit(excluded_old_records(19), residual_above_arcsec(R)), R > 0.', '剔除古记录后仍有残差，排除古记录为唯一原因', 'rule');
    add(stations, 'station_test', 'case_rules_out(single_station_as_sole_cause) :- case_station_agreement(N, residual_arcsec(R), spread_below_arcsec(S)), N > 1, R > S.', '独立台站测得共同偏离，排除单台偏差为唯一原因', 'rule');
  }
  const giants = 'obs_giants_halley';
  if (has(giants)) {
    add(giants, 'giant_masses', 'case_satellite_masses(earth_masses(317.8,95.2), relative_error_below_percent(0.2)).', '教学档案中的木星、土星质量及约束');
    add(giants, 'comet', 'case_comet_returns(halley, years(1759,1835), aphelion_au(35.1)).', '教学档案中的哈雷彗星回归与远日点');
  }
  const residuals = 'obs_uranus_residuals';
  if (has(residuals)) {
    add(residuals, 'residual_series', 'case_residual_arcsec(1781,0).\ncase_residual_arcsec(1790,12).\ncase_residual_arcsec(1800,24).\ncase_residual_arcsec(1810,45).\ncase_residual_arcsec(1822,68).', '逐历元档案列出的黄经残差样点');
    add(residuals, 'residual_trend', 'case_residual_trend(uranus, smooth_sign_change).', '残差平滑变号，仅约束时间形态');
  }
  const forecast = 'forecast_search_window';
  if (has(forecast)) {
    const {body, longitudeDeg, toleranceDeg} = surveyForecast;
    add(forecast, 'forecast_window', `case_survey_forecast(${body},${longitudeDeg},${toleranceDeg},mag_range(8,9),disk_arcsec(3)).`, 'N9 教学预报的搜索窗、预期亮度和视圆面');
    add(forecast, 'forecast_query', 'testable_prediction(B,C,T,M,D) :- case_survey_forecast(B,C,T,M,D).', '从观测前预报读取待检验的指向', 'rule');
    const hit = evidence.find(item => item?.simulation?.outcome === 'hit' && matchesTelescopeReceipt(item, surveyForecast));
    if (hit) {
      const {longitudeDeg: measured, magnitude, diskArcsec} = NEPTUNE_TRUE_EPHEMERIS_1846;
      add(hit.id, 'scope_hit', `case_scope_hit(${body},${longitudeDeg},${toleranceDeg},${measured},${magnitude},disk_arcsec(${diskArcsec}),retrograde).`, '模拟望远镜的指向、实测位置、亮度、视圆面与次夜位移');
      add(hit.id, 'scope_check', 'empirically_verified(B,within_search_window) :- case_survey_forecast(B,C,T,mag_range(Lo,Hi),_), case_scope_hit(B,C,T,L,M,_,retrograde), Delta is abs(L-C), Delta =< T, M >= Lo, M =< Hi.', '在同一搜索窗复核位置、星等与次夜移动；视圆面为描述性对照', 'rule');
    }
  }
  return clauses;
}

// Case records converted from the provided Axioma reference project.
// The original snapshots share base nodes, edges and clauses.
const NEPTUNE_BASE_CLAUSES = [
  // Layer 0: 6 Fundamental Physical & Astrometric Axioms
  {
    id: "nc_newton_grav",
    code: "gravitational_force(A, B, F) :- mass(A, M1), mass(B, M2), distance(A, B, R), inverse_square(M1, M2, R, F).\nmass(uranus, 14.54).\nmass(jupiter(a(_), m(M)), M).\nmass(saturn(a(_), m(M)), M).\ndistance(uranus, jupiter(a(A), _), rel_au(19.19, A)).\ndistance(uranus, saturn(a(A), _), rel_au(19.19, A)).\ninverse_square(M1, M2, R, inv_sq_force(M1, M2, R)).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_newton_grav"],
    summaryZh: "物理公理 · 两体间万有引力随距离平方反比衰减。"
  },
  {
    id: "nc_kepler_third",
    code: "kepler_harmonic_law(Body, SemiMajorAU, PeriodYr) :- solar_mass(M), harmonic_relation(SemiMajorAU, PeriodYr, M).\nsolar_mass(1.0).\nharmonic_relation(5.20, 11.86, 1.0).\nharmonic_relation(9.58, 29.46, 1.0).\nharmonic_relation(19.19, 84.0, 1.0).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_kepler_third"],
    summaryZh: "物理公理 · 行星公转周期平方与轨道半长轴立方成严格正比。"
  },
  {
    id: "nc_lagrange_pert",
    code: "secular_perturbation(Target, Source, DeltaLon) :- gravitational_force(Target, Source, F), orbital_elements(Target, E), integrate_lagrange(F, E, DeltaLon).\norbital_elements(uranus, elements(a(19.19), e(0.047), i_deg(0.77))).\nintegrate_lagrange(F, E, secular_shift(F, E)).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_lagrange_pert"],
    summaryZh: "物理公理 · 多体轨道摄动正演与未知引力源反演微扰方程。"
  },
  {
    id: "nc_angular_mom",
    code: "angular_momentum_conserved(solar_system) :- ecliptic_inclination_bound(major_planets, deg(3.5)).\necliptic_inclination_bound(major_planets, deg(3.5)).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_angular_mom"],
    summaryZh: "物理公理 · 大行星轨道近似共面于黄道面且总角动量守恒。"
  },
  {
    id: "nc_albedo_flux",
    code: "planetary_brightness(Body, DistAU, RadiusKm, Mag, DiskArcsec) :- reflected_flux(DistAU, RadiusKm, Mag), angular_diameter(DistAU, RadiusKm, DiskArcsec).\nreflected_flux(au_band(30, 39), radius_km(24600), mag_range(8, 9)).\nangular_diameter(au_band(30, 39), radius_km(24600), disk_arcsec(3)).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_albedo_flux"],
    summaryZh: "物理公理 · 太阳系外巨行星可由距离与半径推算视星等与可分辨视圆面。"
  },
  {
    id: "nc_astrometry",
    code: "astrometric_reduction(RawTransit, TrueLon) :- correct_precession(RawTransit, P), correct_aberration_refraction(P, TrueLon).\ncorrect_precession(meridian_transit, precession_corrected).\ncorrect_aberration_refraction(precession_corrected, true_ecliptic_lon).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_astrometry"],
    summaryZh: "物理公理 · 扣除岁差、章动、光行差与大气折光的精密经纬度归算。"
  },
  // Layer 1: 7 Historical Observational Facts (1690-1845)
  {
    id: "nc_giant_ephem",
    code: "known_giants(jupiter(a(5.20), m(317.8)), saturn(a(9.58), m(95.2)), satellite_calibrated(true)).",
    kind: "fact",
    diff: "base",
    linkedNodeIds: ["nep_giant_ephem"],
    summaryZh: "观测事实 · 木星与土星轨道和质量已由卫星公转周期独立精确测定。"
  },
  {
    id: "nc_halley_return",
    code: "comet_ephemeris(halley, aphelion_au(35.1), verified_returns([1759, 1835]), newtonian_fit(exact)).",
    kind: "observation",
    diff: "base",
    linkedNodeIds: ["nep_halley_return"],
    summaryZh: "观测事实 · 哈雷彗星远日点达 35.1 AU（远超天王星 19.2 AU）仍严格服从平方反比律。"
  },
  {
    id: "nc_bode_scale",
    code: "titius_bode_prior(planet_index(8), initial_guess_au(38.8), relaxed_search_band_au(30, 39)).",
    kind: "fact",
    diff: "base",
    linkedNodeIds: ["nep_bode_scale"],
    summaryZh: "经验先验 · 波得定则给出第八行星半长轴初估约 38.8 AU（反演可放宽至 30–39 AU）。"
  },
  {
    id: "nc_herschel_1781",
    code: "planet_orbit(uranus, discovered(1781), semi_major_au(19.19), period_yr(84.0), mass_earth(14.54)).",
    kind: "observation",
    diff: "base",
    linkedNodeIds: ["nep_herschel_1781"],
    summaryZh: "观测事实 · 赫歇尔 1781 年发现天王星，测定轨道半长轴 19.19 AU、周期 84 年。"
  },
  {
    id: "nc_pre1781_records",
    code: "pre_discovery_catalog(uranus, count(19), span(1690, 1771), observers([flamsteed, lemonnier, bradley])).",
    kind: "observation",
    diff: "base",
    linkedNodeIds: ["nep_pre1781_records"],
    summaryZh: "观测事实 · 1690–1771 年间多位天文学家曾 19 次将天王星误作恒星编目记录。"
  },
  {
    id: "nc_bouvard_1821",
    code: "uranus_ephemeris(bouvard_1821, modern_span(1781, 1845), modern_deviation_arcsec(133.0)).",
    kind: "observation",
    diff: "base",
    linkedNodeIds: ["nep_bouvard_1821"],
    summaryZh: "观测事实 · 布瓦尔舍弃古记录仅用 1781–1821 数据编表，但至 1845 年仍偏离达 133″。"
  },
  {
    id: "nc_euro_obs",
    code: "independent_observatories([greenwich, paris, koenigsberg], meridian_precision_arcsec(0.8), span(1820, 1845)).",
    kind: "observation",
    diff: "base",
    linkedNodeIds: ["nep_euro_observatories"],
    summaryZh: "观测事实 · 格林尼治、巴黎与柯尼斯堡三座天文台独立给出亚角秒级天王星经度序列。"
  },
  // Layer 2: 7 Derived Constraints & Core Perturbation Inversion Engine
  {
    id: "nc_jupiter_saturn_res",
    code: "resonance_mass_lock(jupiter, saturn, ratio(5, 2)) :- known_giants(_, _, satellite_calibrated(true)), kepler_harmonic_law(saturn, _, _), angular_momentum_conserved(solar_system).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_jupiter_saturn_res"],
    summaryZh: "推导约束 · 木土 5:2 近共振大不等式刚性锁定两颗已知巨行星质量与摄动项。"
  },
  {
    id: "nc_inv_square_verified",
    code: "inverse_square_verified(au_range(0.4, 35.1)) :- gravitational_force(_, _, _), comet_ephemeris(halley, aphelion_au(35.1), _, newtonian_fit(exact)), known_giants(_, _, _).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_inv_square_verified"],
    summaryZh: "推导约束 · 哈雷彗星 35.1 AU 回归与巨行星星历联合锁定平方反比律全域有效。"
  },
  {
    id: "nc_encke_no_ether",
    code: "ether_drag_ruled_out(planetary_scale) :- gravitational_force(_, _, _), angular_momentum_conserved(solar_system), comet_ephemeris(halley, _, _, newtonian_fit(exact)).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_encke_no_ether"],
    summaryZh: "推导约束 · 保守力学与长周期彗星零阻尼上限排斥行星级以太耗散介质。"
  },
  {
    id: "nc_perturbation_kernel",
    code: "predicted_uranus_longitude(Epoch, Lon) :- known_giants(J, S, _), secular_perturbation(uranus, J, DJ), secular_perturbation(uranus, S, DS), planet_orbit(uranus, _, _, _, _), combine_ephemeris(Epoch, DJ, DS, Lon).\ncombine_ephemeris(epoch(1845), DJ, DS, seven_planet_ephemeris(DJ, DS)).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_perturbation_kernel"],
    summaryZh: "核心推理规则 · 七大行星轨道正反演推理核（正演木土摄动并支持未知外源反演）。"
  },
  {
    id: "nc_modern_repro",
    code: "modern_ephemeris_deviation_confirmed(arcsec(133.0)) :- uranus_ephemeris(bouvard_1821, modern_span(1781, 1845), modern_deviation_arcsec(133.0)), pre_discovery_catalog(uranus, count(19), _, _).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_modern_repro"],
    summaryZh: "推导约束 · 剔除 1781 年前古星表后，1781–1845 现代子午仪仍独立偏离逾 2 角分。"
  },
  {
    id: "nc_cross_station",
    code: "cross_station_phase_locked([greenwich, paris, koenigsberg]) :- independent_observatories([greenwich, paris, koenigsberg], _, _), astrometric_reduction(_, _).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_cross_station_sync"],
    summaryZh: "推导约束 · 英法德三台站独立测得的天王星偏差曲线相位完全一致。"
  },
  {
    id: "nc_search_band",
    code: "observable_outer_planet_window(band_ecliptic, mag_range(8, 9), disk_arcsec(3)) :- titius_bode_prior(_, _, _), planetary_brightness(_, _, _, _, _), angular_momentum_conserved(solar_system).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_search_band_constraint"],
    summaryZh: "推导约束 · 联立波得尺度、黄道共面律与光度律，锁定外行星应具 8–9 等亮度与约 3″ 视圆面。"
  },
  // Layer 5: 4 Zone-03 Target Anomaly Cluster Nodes
  {
    id: "nc_anom_pre1781",
    code: "anomaly_component(ancient_modern_orbit_split, residual_arcsec(60.0), span(1690, 1821)).",
    kind: "observation",
    diff: "base",
    linkedNodeIds: ["nep_anom_pre1781"],
    summaryZh: "异常观测 · 1690–1771 古记录与 1781–1821 现代记录无法由同一椭圆轨道统一拟合。"
  },
  {
    id: "nc_anom_1822_flip",
    code: "anomaly_component(conjunction_sign_flip, pre_1822(accelerating), epoch(1822), post_1822(decelerating)).",
    kind: "observation",
    diff: "base",
    linkedNodeIds: ["nep_anom_1822_flip"],
    summaryZh: "异常观测 · 天王星在 1822 年前持续超前加速、1822 年后转为系统滞后减速。"
  },
  {
    id: "nc_anom_radial_pert",
    code: "anomaly_feature(directional_outer_pull, peak_longitude_sector(aquarius_capricorn)) :- anomaly_component(ancient_modern_orbit_split, _, _), anomaly_component(conjunction_sign_flip, _, _, _).",
    kind: "rule",
    diff: "base",
    linkedNodeIds: ["nep_anom_radial_pert"],
    summaryZh: "异常特征 · 残差峰值集中于宝瓶-摩羯座黄经弧段，呈现外向定向牵引特征。"
  },
  {
    id: "nc_anomaly_main",
    code: "observed_anomaly(uranus_longitude, deviation_arcsec(133.0), epoch(1845), unexplained_by(seven_planet_model)) :- anomaly_component(ancient_modern_orbit_split, _, _), anomaly_component(conjunction_sign_flip, _, _, _), anomaly_feature(directional_outer_pull, _).",
    kind: "observation",
    diff: "base",
    linkedNodeIds: ["nep_anomaly"],
    summaryZh: "核心孤立现象 · 1845 年天王星实测黄经偏离七大行星牛顿理论值达 133″（逾 2 角分）。"
  }
];

// Shared base graph. Layer 5 is the target phenomenon cluster.
const NEPTUNE_BASE_NODES = [
  // Layer 0 (6 axioms)
  {
    id: "nep_newton_grav",
    label: "牛顿万有引力定律",
    shortLabel: "万有引力律",
    predicate: "gravitational_force(A, B, F) :- mass(A, M1), mass(B, M2), distance(A, B, R), inverse_square(M1, M2, R, F).",
    kind: "axiom",
    layer: 0,
    x: 56,
    y: 38,
    descriptionZh: "经典天体力学基本引力定律，决定行星轨道动力学与相互摄动力大小。",
    physicalMeaningZh: "若外部存在未见大质量天体，将按平方反比律对天王星产生定向引力摄动。",
    evidenceZh: "牛顿《自然哲学的数学原理》（1687）"
  },
  {
    id: "nep_kepler_third",
    label: "开普勒行星运动三定律",
    shortLabel: "开普勒定律",
    predicate: "kepler_harmonic_law(Body, SemiMajorAU, PeriodYr) :- solar_mass(M), harmonic_relation(SemiMajorAU, PeriodYr, M).",
    kind: "axiom",
    layer: 0,
    x: 56,
    y: 108,
    descriptionZh: "将未知外行星的轨道半径与公转周期、会合周期刚性耦合。",
    physicalMeaningZh: "由天王星 1822 年前后摄动波形宽度即可约束外行星轨道尺度。",
    evidenceZh: "开普勒《宇宙的和谐》（1619）"
  },
  {
    id: "nep_lagrange_pert",
    label: "拉格朗日-拉普拉斯微扰方程",
    shortLabel: "拉格朗日微扰",
    predicate: "secular_perturbation(Target, Source, DeltaLon) :- gravitational_force(Target, Source, F), orbital_elements(Target, E), integrate_lagrange(F, E, DeltaLon).",
    kind: "axiom",
    layer: 0,
    x: 56,
    y: 178,
    descriptionZh: "将摄动力分解为切向与法向分量，精确计算行星黄经随时间的周期性偏移。",
    physicalMeaningZh: "既可正演木星土星摄动，也可反演未知外行星的黄经方位与质量。",
    evidenceZh: "拉格朗日 / 拉普拉斯《天体力学》（1799–1825）"
  },
  {
    id: "nep_angular_mom",
    label: "太阳系角动量守恒与共面约束",
    shortLabel: "角动量守恒",
    predicate: "angular_momentum_conserved(solar_system) :- ecliptic_inclination_bound(major_planets, deg(3.5)).",
    kind: "axiom",
    layer: 0,
    x: 56,
    y: 248,
    descriptionZh: "将未知大质量外行星的搜寻天区严格收缩至黄道面附近窄带。",
    physicalMeaningZh: "极大压缩亚当斯与勒维耶反演方程的轨道倾角自由度。",
    evidenceZh: "拉普拉斯星云假说与大行星轨道统计"
  },
  {
    id: "nep_albedo_flux",
    label: "行星反照率与视圆面光度定律",
    shortLabel: "行星光度律",
    predicate: "planetary_brightness(Body, DistAU, RadiusKm, Mag, DiskArcsec) :- reflected_flux(DistAU, RadiusKm, Mag), angular_diameter(DistAU, RadiusKm, DiskArcsec).",
    kind: "axiom",
    layer: 0,
    x: 56,
    y: 318,
    descriptionZh: "将力学反演出的质量与距离转化为天文台望远镜可直接检验的星等与视直径指标。",
    physicalMeaningZh: "勒维耶据此预言新行星约 8–9 等且具 ~3″ 视圆面，可直接与恒星区分。",
    evidenceZh: "经典几何光学与行星光度测算体系"
  },
  {
    id: "nep_astrometry",
    label: "子午仪天体测量坐标归算体系",
    shortLabel: "天体测量学",
    predicate: "astrometric_reduction(RawTransit, TrueLon) :- correct_precession(RawTransit, P), correct_aberration_refraction(P, TrueLon).",
    kind: "axiom",
    layer: 0,
    x: 56,
    y: 388,
    descriptionZh: "19 世纪欧洲主力天文台子午仪实测单次精度已优于 1″。",
    physicalMeaningZh: "确保 133″（逾 2 角分）的偏差远高于仪器系统误差百倍以上。",
    evidenceZh: "贝塞尔《天文学基础》（1818）精密归算规范"
  },
  // Layer 1 (7 observational facts)
  {
    id: "nep_giant_ephem",
    label: "木星与土星百年精密星历",
    shortLabel: "木土精密星历",
    predicate: "known_giants(jupiter(a(5.20), m(317.8)), saturn(a(9.58), m(95.2)), satellite_calibrated(true)).",
    kind: "fact",
    layer: 1,
    x: 215,
    y: 34,
    descriptionZh: "两颗已知巨行星对天王星的引力摄动已在星历计算中完全扣除。",
    physicalMeaningZh: "排除通过大幅篡改木星或土星质量来吸收天王星 133″ 残差的可能。",
    evidenceZh: "巴黎天文台与格林尼治百年子午仪联合测轨"
  },
  {
    id: "nep_halley_return",
    label: "哈雷彗星 35.1 AU 远日点回归",
    shortLabel: "哈雷彗星回归",
    predicate: "comet_ephemeris(halley, aphelion_au(35.1), verified_returns([1759, 1835]), newtonian_fit(exact)).",
    kind: "fact",
    layer: 1,
    x: 215,
    y: 94,
    descriptionZh: "1759 与 1835 年两次近日点回归时刻与牛顿引力数值积分高度一致。",
    physicalMeaningZh: "对“远距引力指数偏离平方反比”假说构成直接反证。",
    evidenceZh: "1759 克莱罗预言与 1835 哈雷彗星全球回归实测"
  },
  {
    id: "nep_bode_scale",
    label: "提丢斯-波得轨道半长轴经验律",
    shortLabel: "波得经验律",
    predicate: "titius_bode_prior(planet_index(8), initial_guess_au(38.8), relaxed_search_band_au(30, 39)).",
    kind: "fact",
    layer: 1,
    x: 215,
    y: 154,
    descriptionZh: "从水星到天王星及谷神星均近似符合该经验数列，为早期摄动反演提供初始迭代区间。",
    physicalMeaningZh: "亚当斯与勒维耶先以 38 AU 启动求解，后放宽半长轴参数锁定更精确的轨道解。",
    evidenceZh: "提丢斯（1766）与波得（1772）轨道间距经验统计"
  },
  {
    id: "nep_herschel_1781",
    label: "1781 天王星发现与基准轨道",
    shortLabel: "1781 天王星发现",
    predicate: "planet_orbit(uranus, discovered(1781), semi_major_au(19.19), period_yr(84.0), mass_earth(14.54)).",
    kind: "fact",
    layer: 1,
    x: 215,
    y: 214,
    descriptionZh: "人类首次借助望远镜发现新行星，使太阳系已知疆界翻倍。",
    physicalMeaningZh: "建立天王星基准轨道要素，作为检验牛顿力学外太阳系精度的标尺。",
    evidenceZh: "威廉·赫歇尔 1781 年 3 月巴斯观测记录"
  },
  {
    id: "nep_pre1781_records",
    label: "1690–1771 十九次发现前古记录",
    shortLabel: "1690–1771 古记录",
    predicate: "pre_discovery_catalog(uranus, count(19), span(1690, 1771), observers([flamsteed, lemonnier, bradley])).",
    kind: "fact",
    layer: 1,
    x: 215,
    y: 274,
    descriptionZh: "弗拉姆斯蒂德、勒莫尼耶与布拉德雷的档案为天王星提供了长达近一个世纪的历史弧段。",
    physicalMeaningZh: "若将古记录与 1781 后现代记录联立拟合，会出现无法消除的系统性轨道错位。",
    evidenceZh: "格林尼治与巴黎天文台 17–18 世纪原始星表档案"
  },
  {
    id: "nep_bouvard_1821",
    label: "布瓦尔 1821 星表与 1845 实测",
    shortLabel: "布瓦尔星表",
    predicate: "uranus_ephemeris(bouvard_1821, modern_span(1781, 1845), modern_deviation_arcsec(133.0)).",
    kind: "fact",
    layer: 1,
    x: 215,
    y: 334,
    descriptionZh: "1821 年编制的星表在短短二十余年内就失效，偏差一路飙升至逾 2 角分。",
    physicalMeaningZh: "彻底击碎“只是古人测错了”的借口，确认存在持续的真实物理扰动。",
    evidenceZh: "亚历克西·布瓦尔《天王星星表》（1821）与 1845 年追踪记录"
  },
  {
    id: "nep_euro_observatories",
    label: "英法德三座天文台独立子午仪档",
    shortLabel: "欧洲多台站星表",
    predicate: "independent_observatories([greenwich, paris, koenigsberg], meridian_precision_arcsec(0.8), span(1820, 1845)).",
    kind: "fact",
    layer: 1,
    x: 215,
    y: 394,
    descriptionZh: "三地使用不同仪器、时钟与归算团队，却录得完全一致的天王星偏离曲线。",
    physicalMeaningZh: "严格排除单一望远镜机械畸变或地方大气归算误差。",
    evidenceZh: "艾里（格林尼治）、阿拉戈（巴黎）与贝塞尔（柯尼斯堡）联合档案"
  },
  // Layer 2 (7 derived constraints & perturbation kernel)
  {
    id: "nep_jupiter_saturn_res",
    label: "木土 5:2 共振大不等式锁定",
    shortLabel: "木土 5:2 共振",
    predicate: "resonance_mass_lock(jupiter, saturn, ratio(5, 2)) :- known_giants(_, _, satellite_calibrated(true)), kepler_harmonic_law(saturn, _, _), angular_momentum_conserved(solar_system).",
    kind: "derived",
    layer: 2,
    x: 378,
    y: 34,
    descriptionZh: "拉普拉斯成功用 5:2 共振解释了木土百年长期不等式，证明木土质量误差远不足以制造 133″ 偏差。",
    physicalMeaningZh: "封死了“微调木星或土星参数吸收天王星偏差”的退路。",
    evidenceZh: "拉普拉斯木土大不等式解析解（1785）"
  },
  {
    id: "nep_inv_square_verified",
    label: "平方反比律 35 AU 全域自洽",
    shortLabel: "平方反比自洽",
    predicate: "inverse_square_verified(au_range(0.4, 35.1)) :- gravitational_force(_, _, _), comet_ephemeris(halley, aphelion_au(35.1), _, newtonian_fit(exact)), known_giants(_, _, _).",
    kind: "derived",
    layer: 2,
    x: 378,
    y: 94,
    descriptionZh: "从内行星到跨越天王星轨道之外的 35.1 AU，平方反比律均无需修改。",
    physicalMeaningZh: "任何试图在 19 AU 附近修改牛顿引力幂次的假说都将破坏哈雷彗星回归时刻。",
    evidenceZh: "哈雷彗星 1759/1835 回归与大行星轨道全域检验"
  },
  {
    id: "nep_encke_no_ether",
    label: "保守力学排斥行星级以太阻尼",
    shortLabel: "以太阻尼上限",
    predicate: "ether_drag_ruled_out(planetary_scale) :- gravitational_force(_, _, _), angular_momentum_conserved(solar_system), comet_ephemeris(halley, _, _, newtonian_fit(exact)).",
    kind: "derived",
    layer: 2,
    x: 378,
    y: 154,
    descriptionZh: "即便存在微弱星际介质，其对大质量天王星产生的耗散效应也应为单调向内螺旋而非对称波形。",
    physicalMeaningZh: "为直接证伪“以太阻尼介质假说”提供先验动力学约束。",
    evidenceZh: "经典保守力学分析与长周期彗星衰减上限"
  },
  {
    id: "nep_perturbation_kernel",
    label: "七大行星轨道正反演推理核",
    shortLabel: "摄动反演引擎",
    predicate: "predicted_uranus_longitude(Epoch, Lon) :- known_giants(J, S, _), secular_perturbation(uranus, J, DJ), secular_perturbation(uranus, S, DS), planet_orbit(uranus, _, _, _, _), combine_ephemeris(Epoch, DJ, DS, Lon).",
    kind: "rule",
    layer: 2,
    x: 378,
    y: 214,
    descriptionZh: "在仅含已知七大行星的模型中，该规则预言的天王星位置与 1845 年实测相差 133″，形成显著解释断层。",
    physicalMeaningZh: "一旦引入外轨道隐变量天体节点，同一方程即可严格反解其黄经方位与质量。",
    evidenceZh: "亚当斯（1845）与勒维耶（1846）摄动反演体系"
  },
  {
    id: "nep_modern_repro",
    label: "现代星历独立复现轨道偏差",
    shortLabel: "现代星历复现",
    predicate: "modern_ephemeris_deviation_confirmed(arcsec(133.0)) :- uranus_ephemeris(bouvard_1821, modern_span(1781, 1845), modern_deviation_arcsec(133.0)), pre_discovery_catalog(uranus, count(19), _, _).",
    kind: "derived",
    layer: 2,
    x: 378,
    y: 274,
    descriptionZh: "布瓦尔 1821 年仅用现代记录拟合的星历，短短 24 年后误差又重新累积到 133″。",
    physicalMeaningZh: "直接证伪“古老观测误记导致误差”的归因分支。",
    evidenceZh: "布瓦尔星表 1821–1845 逐年残差增长档案"
  },
  {
    id: "nep_cross_station_sync",
    label: "跨台站残差相位高度同步",
    shortLabel: "跨台站同步",
    predicate: "cross_station_phase_locked([greenwich, paris, koenigsberg]) :- independent_observatories([greenwich, paris, koenigsberg], _, _), astrometric_reduction(_, _).",
    kind: "derived",
    layer: 2,
    x: 378,
    y: 334,
    descriptionZh: "三地子午仪经独立岁差与折光归算后，残差幅值与拐点年份吻合至角秒以内。",
    physicalMeaningZh: "严格排除仪器刻度误差、观测者主观误差与大气折射模型缺陷。",
    evidenceZh: "1820–1845 欧洲天文台联合比对报告"
  },
  {
    id: "nep_search_band_constraint",
    label: "黄道窄带与可观测星等约束",
    shortLabel: "搜寻天区约束",
    predicate: "observable_outer_planet_window(band_ecliptic, mag_range(8, 9), disk_arcsec(3)) :- titius_bode_prior(_, _, _), planetary_brightness(_, _, _, _, _), angular_momentum_conserved(solar_system).",
    kind: "derived",
    layer: 2,
    x: 378,
    y: 394,
    descriptionZh: "将动力学反演出的理论质量与轨道距离，直接转化为可检验的光学巡天判据。",
    physicalMeaningZh: "为柏林天文台利用布雷米克星图快速识别海王星提供决定性判别标准。",
    evidenceZh: "勒维耶 1846 年 8 月提交法国科学院的观测预言报告"
  },
  // Layer 5: Zone 03 Target Anomaly Cluster (4 nodes)
  {
    id: "nep_anom_pre1781",
    label: "古今星表轨道无法统一拟合",
    shortLabel: "古今星表分裂",
    predicate: "anomaly_component(ancient_modern_orbit_split, residual_arcsec(60.0), span(1690, 1821)).",
    kind: "fact",
    layer: 5,
    x: 900,
    y: 80,
    descriptionZh: "布瓦尔反复验算确认，任何试图同时拟合古今两段星历的椭圆轨道都会残留逾 1 角分系统误差。",
    physicalMeaningZh: "揭示天王星在跨越两个世纪的运动中持续遭受未知外力扰动。",
    evidenceZh: "布瓦尔 1821 年提交巴黎经度局的轨道拟合报告"
  },
  {
    id: "nep_anom_1822_flip",
    label: "1822 合相前后残差先加速后减速",
    shortLabel: "1822 残差反号",
    predicate: "anomaly_component(conjunction_sign_flip, pre_1822(accelerating), epoch(1822), post_1822(decelerating)).",
    kind: "fact",
    layer: 5,
    x: 900,
    y: 180,
    descriptionZh: "黄经残差呈现平滑对称的反号波形，而非单调阻力衰减或瞬时撞击阶跃。",
    physicalMeaningZh: "典型的外行星会合引力特征：追赶前被向前拉、超越后被向后拉，精准锚定会合年份。",
    evidenceZh: "1781–1845 欧洲多台站天王星黄经残差时间序列"
  },
  {
    id: "nep_anom_radial_pert",
    label: "向径外拉与定向黄经峰值耦合",
    shortLabel: "定向外拉峰值",
    predicate: "anomaly_feature(directional_outer_pull, peak_longitude_sector(aquarius_capricorn)) :- anomaly_component(ancient_modern_orbit_split, _, _), anomaly_component(conjunction_sign_flip, _, _, _).",
    kind: "derived",
    layer: 5,
    x: 900,
    y: 280,
    descriptionZh: "综合古今轨道分裂与 1822 年残差反号特征，异常呈现明确的方位指向性与周期性。",
    physicalMeaningZh: "说明未知扰动源并非各向同性介质，而是定位于特定黄经方位的致密大质量天体。",
    evidenceZh: "贝塞尔（1840）、亚当斯（1845）与勒维耶（1846）残差谐波分解"
  },
  {
    id: "nep_anomaly",
    label: "核心孤立现象：天王星 133″ 轨道偏差",
    shortLabel: "天王星 133″ 偏差",
    predicate: "observed_anomaly(uranus_longitude, deviation_arcsec(133.0), epoch(1845), unexplained_by(seven_planet_model)).",
    kind: "anomaly",
    layer: 5,
    x: 900,
    y: 390,
    descriptionZh: "剔除木星与土星的全部摄动并排除 1781 年前古老记录误差后，天王星至 1845 年仍累积 133 角秒的平滑周期性黄经偏差，超出仪器误差百倍以上。",
    physicalMeaningZh: "经典七大行星牛顿模型无法推导该异常，形成严峻科学解释断层。",
    evidenceZh: "1845 年欧洲多台站天王星黄经综合残差档案"
  }
];

const NEPTUNE_BASE_EDGES = [
  // Zone 01 deductive & constraint network
  { id: "ne_01", source: "nep_newton_grav", target: "nep_inv_square_verified", label: "引力定律", kind: "deductive" },
  { id: "ne_02", source: "nep_newton_grav", target: "nep_perturbation_kernel", label: "万有引力", kind: "deductive" },
  { id: "ne_03", source: "nep_newton_grav", target: "nep_encke_no_ether", label: "保守场", kind: "constraint" },
  { id: "ne_04", source: "nep_kepler_third", target: "nep_jupiter_saturn_res", label: "谐和律", kind: "deductive" },
  { id: "ne_05", source: "nep_kepler_third", target: "nep_perturbation_kernel", label: "周期约束", kind: "constraint" },
  { id: "ne_06", source: "nep_lagrange_pert", target: "nep_perturbation_kernel", label: "微扰展开", kind: "deductive" },
  { id: "ne_07", source: "nep_angular_mom", target: "nep_jupiter_saturn_res", label: "守恒约束", kind: "constraint" },
  { id: "ne_08", source: "nep_angular_mom", target: "nep_encke_no_ether", label: "无耗散", kind: "constraint" },
  { id: "ne_09", source: "nep_angular_mom", target: "nep_search_band_constraint", label: "黄道共面", kind: "constraint" },
  { id: "ne_10", source: "nep_albedo_flux", target: "nep_search_band_constraint", label: "光度视径", kind: "deductive" },
  { id: "ne_11", source: "nep_astrometry", target: "nep_cross_station_sync", label: "精密归算", kind: "deductive" },
  { id: "ne_12", source: "nep_giant_ephem", target: "nep_jupiter_saturn_res", label: "卫星定标", kind: "deductive" },
  { id: "ne_13", source: "nep_giant_ephem", target: "nep_inv_square_verified", label: "巨行星拟合", kind: "deductive" },
  { id: "ne_14", source: "nep_giant_ephem", target: "nep_perturbation_kernel", label: "木土摄动", kind: "deductive" },
  { id: "ne_15", source: "nep_halley_return", target: "nep_inv_square_verified", label: "35 AU 检验", kind: "deductive" },
  { id: "ne_16", source: "nep_halley_return", target: "nep_encke_no_ether", label: "零阻尼上限", kind: "constraint" },
  { id: "ne_17", source: "nep_bode_scale", target: "nep_search_band_constraint", label: "轨道先验", kind: "constraint" },
  { id: "ne_18", source: "nep_herschel_1781", target: "nep_perturbation_kernel", label: "基准轨道", kind: "deductive" },
  { id: "ne_19", source: "nep_pre1781_records", target: "nep_modern_repro", label: "剔除对照", kind: "constraint" },
  { id: "ne_20", source: "nep_bouvard_1821", target: "nep_modern_repro", label: "现代偏差", kind: "deductive" },
  { id: "ne_21", source: "nep_bouvard_1821", target: "nep_perturbation_kernel", label: "实测校验", kind: "constraint" },
  { id: "ne_22", source: "nep_euro_observatories", target: "nep_cross_station_sync", label: "多台站比对", kind: "deductive" },
  // Zone 03 internal anomaly cluster edges
  { id: "ne_23", source: "nep_anom_pre1781", target: "nep_anom_radial_pert", label: "长期分裂", kind: "deductive" },
  { id: "ne_24", source: "nep_anom_1822_flip", target: "nep_anom_radial_pert", label: "会合反号", kind: "deductive" },
  { id: "ne_25", source: "nep_anom_pre1781", target: "nep_anomaly", label: "历史累积", kind: "constraint" },
  { id: "ne_26", source: "nep_anom_1822_flip", target: "nep_anomaly", label: "波形特征", kind: "constraint" },
  { id: "ne_27", source: "nep_anom_radial_pert", target: "nep_anomaly", label: "异常汇聚", kind: "constraint" }
];

// Three reusable nodes on the successful lineage, with per-state overrides below.
const NODE_N6_LATENT = {
  id: "n_nep_latent",
  label: "隐变量：天王星外侧未知巨行星",
  shortLabel: "未知外行星隐变量",
  predicate: "latent_body(trans_uranian_giant, semi_major_band_au(30, 39), ecliptic_coplanar(true)).",
  kind: "latent",
  layer: 3,
  x: 610,
  y: 205,
  isNew: true,
  descriptionZh: "保持牛顿平方反比律与所有已知行星参数不变，引入位于天王星轨道外侧的未知大质量行星。",
  physicalMeaningZh: "能在 1822 年合相前对天王星产生切向加速牵引、合相后产生减速拖曳，完美复现反号波形。",
  evidenceZh: "布瓦尔（1821）、胡赛（1834）与贝塞尔（1840）外行星假说"
};
const NODE_N8_LEVERRIER = {
  id: "n_nep_leverrier_inv",
  label: "勒维耶放宽半长轴反演解（36.15 AU）",
  shortLabel: "勒维耶轨道反演",
  predicate: "inverted_orbit_solution(leverrier_1846_06, semi_major_au(36.15), mass_earth(32.0), lon_1846_deg(325.0)).",
  kind: "derived",
  layer: 3,
  x: 610,
  y: 325,
  isNew: true,
  descriptionZh: "放弃死守波得定则 38.8 AU，联立 1690–1845 全部残差序列通过最小二乘微扰反演锁定宝瓶座黄经 325°。",
  physicalMeaningZh: "将 133″ 轨道偏差一举压低逾 90%，并给出精确质量与会合相位约束。",
  evidenceZh: "勒维耶 1846 年 6 月 1 日提交法国科学院的第二篇摄动反演论文"
};
const NODE_N9_PREDICTION = {
  id: "n_nep_berlin_pred",
  label: "定量预言：1846.09 宝瓶座 326°00′ · 8–9 等 · 3″ 视圆面",
  shortLabel: "326°00′ 巡天预言",
  predicate: "testable_prediction(trans_uranian_giant, aquarius_lon_deg(326.0), tol_deg(1.0), mag_range(8, 9), disk_arcsec(3.0)).",
  kind: "derived",
  layer: 4,
  x: 755,
  y: 245,
  isNew: true,
  descriptionZh: "将动力学轨道反演结果与行星反照率光度律耦合，输出可供望远镜当夜证伪或证认的定量坐标与视圆面判据。",
  physicalMeaningZh: "将纯数学反演转化为决定性可证伪实验：326°±1° 窄区、8–9 等亮度、明显大于恒星点源的 ~3″ 圆面。",
  evidenceZh: "勒维耶 1846 年 8 月 31 日论文及 9 月 18 日致柏林天文台伽勒的信函"
};

const NEPTUNE_MCTS_STATES = [
  // N0: Baseline Epistemic Gap
  // N0: Baseline Epistemic Gap
  {
    id: "N0",
    treeLabel: "基准星历",
    parentId: null,
    stepOrder: 0,
    shortTitle: "七大行星基准与断层",
    fullTitle: "N0 · 1821–1845 经典七大行星知识网络（检测到 133″ 轨道偏差断层）",
    yearLabel: "1821–1845",
    historicalFigureZh: "经典天体力学基准",
    status: "isolated",
    statusLabelZh: "解释断层",
    ilpStrategy: "baseline",
    ilpStrategyLabelZh: "图谱断层诊断：识别不可推导的天王星 133″ 孤立异常簇",
    visits: 72,
    valueQ: 0.14,
    treeDepth: 0,
    treeRow: 0,
    verdictTitleZh: "知识网络出现严重解释断层：20 节点经典七大行星体系无法导出 133″ 黄经偏差",
    explanationZh: "系统将 19 世纪前期公认的 6 条经典力学公理、7 组跨世纪精密观测档案与 7 条刚性衍生约束形式化为 Prolog 知识网络。扣除木星与土星的全部摄动后，左侧经典体系与右侧「天王星 133″ 偏差」异常簇之间存在彻底的逻辑断层。",
    whyNotOrBreakthroughZh: "当前为什么无法解释：从七大行星力学模型出发，没有任何推导路径能解释逾 2 角分的平滑反号偏差。状态搜索随即并行展开四大竞争归因方向：观测误差排查（N1/N2）、参数与阻尼假说（N3/N4）、修改引力定律（N5）以及引入外轨道隐变量天体（N6）。",
    nextActionSummaryZh: "从 N0 并行探索古星表误差、仪器漂移、木土质量重估、以太阻尼、修改引力律与外轨道未知行星。",
    focusNodeIds: ["nep_anomaly"],
    clauses: NEPTUNE_BASE_CLAUSES,
    nodes: NEPTUNE_BASE_NODES,
    edges: NEPTUNE_BASE_EDGES
  },
  // N1: Pruned — Pre-1781 Ancient Star Catalog Error
  // N1: Pruned — Pre-1781 Ancient Star Catalog Error
  {
    id: "N1",
    treeLabel: "星表误记",
    parentId: "N0",
    stepOrder: 1,
    shortTitle: "古老星表误记假说",
    fullTitle: "N1 · 观测排查分支：归因于 1690–1771 发现前古星表抄录与测角误差",
    yearLabel: "1821",
    historicalFigureZh: "布瓦尔早期质疑",
    status: "pruned",
    statusLabelZh: "已证伪",
    ilpStrategy: "direct_deduction",
    ilpStrategyLabelZh: "单跳归因（尝试以早期低精度观测解释古今轨道分裂）",
    visits: 8,
    valueQ: 0.08,
    treeDepth: 1,
    treeRow: 1,
    verdictTitleZh: "假设被证伪：彻底丢弃 1781 年前古记录后，现代星历在 24 年内仍独自偏离 133″",
    explanationZh: "布瓦尔最初怀疑弗拉姆斯蒂德等人在 1781 年前将天王星误作恒星记录时精度不足，遂完全舍弃全部 19 次古记录、仅凭 1781–1821 现代子午仪数据编制新星表。",
    whyNotOrBreakthroughZh: "为什么这里行不通：布瓦尔 1821 年星表投入使用仅二十余年，到 1845 年现代高精度观测自身便再次偏离理论位置高达 133″。「现代星历复现」约束直接与古星表误差假说冲突，触发红色证伪剪枝。",
    nextActionSummaryZh: "排除古星表污染，继续排查现代天文台子午仪本身是否存在系统漂移（N2）。",
    focusNodeIds: ["n_nep_s1_oldcat", "nep_modern_repro"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_s1_oldcat",
        code: "hypothesis(pre_1781_catalog_error).\nintegrity_conflict(modern_deviation_persists, ancient_discard_insufficient) :- hypothesis(pre_1781_catalog_error), modern_ephemeris_deviation_confirmed(arcsec(133.0)).",
        kind: "hypothesis",
        diff: "rejected",
        linkedNodeIds: ["n_nep_s1_oldcat", "nep_modern_repro"],
        summaryZh: "已证伪假设 · 1781 前古星表误记（现代星历自身仍在 1845 年偏离 133″）。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      {
        id: "n_nep_s1_oldcat",
        label: "假设：1781 前古星表误记",
        shortLabel: "古星表误记",
        predicate: "hypothesis(pre_1781_catalog_error).",
        kind: "latent",
        layer: 3,
        x: 620,
        y: 350,
        isNew: true,
        isRejected: true,
        descriptionZh: "将古今轨道不合归因于 1690–1771 年发现前 19 次粗略恒星编目误差。",
        physicalMeaningZh: "若该假说成立，仅用 1781 年后现代观测定轨应不再出现系统偏离。",
        evidenceZh: "已被 1821–1845 现代星历独立累积 133″ 偏差直接推翻。"
      }
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_s1_con", source: "nep_modern_repro", target: "n_nep_s1_oldcat", label: "现代复现证伪", kind: "falsified", isNew: true },
      { id: "ne_s1_fail", source: "n_nep_s1_oldcat", target: "nep_anomaly", label: "解释失效", kind: "falsified", isNew: true }
    ]
  },
  // N2: Pruned — Instrument & Atmospheric Refraction Error
  // N2: Pruned — Instrument & Atmospheric Refraction Error
  {
    id: "N2",
    treeLabel: "仪器折光",
    parentId: "N0",
    stepOrder: 2,
    shortTitle: "仪器与折光漂移假说",
    fullTitle: "N2 · 观测排查分支：归因于子午仪刻度形变或大气折射归算误差",
    yearLabel: "1835",
    historicalFigureZh: "观测归算质疑派",
    status: "pruned",
    statusLabelZh: "已证伪",
    ilpStrategy: "direct_deduction",
    ilpStrategyLabelZh: "单跳归因（尝试将偏差归结为望远镜仪器系统误差）",
    visits: 7,
    valueQ: 0.06,
    treeDepth: 1,
    treeRow: 2,
    verdictTitleZh: "假设被证伪：格林尼治、巴黎与柯尼斯堡三座天文台偏差曲线完全同步",
    explanationZh: "系统检验天王星偏离是否源于单一望远镜子午环机械磨损、时钟误差或地方大气折射改正模型失准。",
    whyNotOrBreakthroughZh: "为什么这里行不通：英法德三座欧洲主力天文台采用完全独立的仪器、人员与归算规范，却给出精度优于 1″ 且相位完全重合的 133″ 偏离曲线。与「跨台站同步」刚性冲突，立刻剪枝。",
    nextActionSummaryZh: "两类观测误差全部排除，确认异常源于真实天体动力学作用，转入检验已知行星质量与空间介质（N3/N4）。",
    focusNodeIds: ["n_nep_s2_inst", "nep_cross_station_sync"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_s2_inst",
        code: "hypothesis(meridian_instrument_bias).\nintegrity_conflict(multi_station_sync, independent_observatories_agree) :- hypothesis(meridian_instrument_bias), cross_station_phase_locked([greenwich, paris, koenigsberg]).",
        kind: "hypothesis",
        diff: "rejected",
        linkedNodeIds: ["n_nep_s2_inst", "nep_cross_station_sync"],
        summaryZh: "已证伪假设 · 子午仪系统漂移（英法德三座天文台独立实测完全吻合）。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      {
        id: "n_nep_s2_inst",
        label: "假设：子午仪刻度与折光漂移",
        shortLabel: "仪器折光漂移",
        predicate: "hypothesis(meridian_instrument_bias).",
        kind: "latent",
        layer: 3,
        x: 620,
        y: 350,
        isNew: true,
        isRejected: true,
        descriptionZh: "推测天王星 133″ 偏差来自望远镜刻度形变或大气折射改正失误。",
        physicalMeaningZh: "若属本地仪器误差，不同纬度与不同设备测得残差不应保持一致。",
        evidenceZh: "与「跨台站同步」约束直接冲突。"
      }
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_s2_con", source: "nep_cross_station_sync", target: "n_nep_s2_inst", label: "三台站证伪", kind: "falsified", isNew: true },
      { id: "ne_s2_fail", source: "n_nep_s2_inst", target: "nep_anomaly", label: "解释失效", kind: "falsified", isNew: true }
    ]
  },
  // N3: Pruned — Retune Jupiter/Saturn Masses
  // N3: Pruned — Retune Jupiter/Saturn Masses
  {
    id: "N3",
    treeLabel: "木土质量",
    parentId: "N0",
    stepOrder: 3,
    shortTitle: "微调木土质量假说",
    fullTitle: "N3 · 参数修正分支：尝试调整木星与土星质量以吸收天王星摄动残差",
    yearLabel: "1838",
    historicalFigureZh: "参数重估派",
    status: "pruned",
    statusLabelZh: "已证伪",
    ilpStrategy: "parameter_revision",
    ilpStrategyLabelZh: "参数修正（在不引入新天体的前提下重调已知巨行星质量）",
    visits: 9,
    valueQ: 0.11,
    treeDepth: 1,
    treeRow: 3,
    verdictTitleZh: "假设被证伪：木土质量受卫星周期与 5:2 共振大不等式刚性锁定",
    explanationZh: "系统测试在不新增天体、不改牛顿定律的前提下，能否通过微调木星与土星质量重新计算它们对天王星的摄动项，从而吸收 133″ 偏差。",
    whyNotOrBreakthroughZh: "为什么这里行不通：木星与土星的质量早已由伽利略卫星、土卫六公转周期及「木土 5:2 共振」大不等式精确锁定；任何足以抹平 133″ 天王星残差的质量改变量都会瞬间摧毁木星与土星自身的精密星历。分支证伪剪枝。",
    nextActionSummaryZh: "已知行星参数调整空间封死，继续检验空间以太阻尼介质或彗星撞击假说（N4）。",
    focusNodeIds: ["n_nep_s3_mass", "nep_jupiter_saturn_res"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_s3_mass",
        code: "hypothesis(retune_jupiter_saturn_mass).\nintegrity_conflict(resonance_lock_broken, giant_masses_satellite_locked) :- hypothesis(retune_jupiter_saturn_mass), resonance_mass_lock(jupiter, saturn, ratio(5, 2)).",
        kind: "hypothesis",
        diff: "rejected",
        linkedNodeIds: ["n_nep_s3_mass", "nep_jupiter_saturn_res"],
        summaryZh: "已证伪假设 · 微调木土质量（破坏木土 5:2 共振与卫星周期质量定标）。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      {
        id: "n_nep_s3_mass",
        label: "假设：重估木星与土星质量",
        shortLabel: "微调木土质量",
        predicate: "hypothesis(retune_jupiter_saturn_mass).",
        kind: "latent",
        layer: 3,
        x: 620,
        y: 120,
        isNew: true,
        isRejected: true,
        descriptionZh: "试图调整木星、土星质量参数以消除天王星 133″ 残差。",
        physicalMeaningZh: "若成立，应在不破坏木土轨道精度的前提下吸收全部偏差。",
        evidenceZh: "与「木土 5:2 共振」大不等式及卫星质量定标直接冲突。"
      }
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_s3_con", source: "nep_jupiter_saturn_res", target: "n_nep_s3_mass", label: "共振锁定证伪", kind: "falsified", isNew: true },
      { id: "ne_s3_fail", source: "n_nep_s3_mass", target: "nep_anomaly", label: "全局星历崩溃", kind: "falsified", isNew: true }
    ]
  },
  // N4: Pruned — Luminiferous Ether Drag / Comet Impact
  // N4: Pruned — Luminiferous Ether Drag / Comet Impact
  {
    id: "N4",
    treeLabel: "外力扰动",
    parentId: "N0",
    stepOrder: 4,
    shortTitle: "以太阻尼与彗星撞击",
    fullTitle: "N4 · 非引力机制分支：假设星际以太阻尼介质或偶发彗星撞击扰动天王星",
    yearLabel: "1840",
    historicalFigureZh: "阻尼介质与撞击假说",
    status: "pruned",
    statusLabelZh: "已证伪",
    ilpStrategy: "rule_patch",
    ilpStrategyLabelZh: "机制补丁（引入非保守阻力项或瞬时外冲量）",
    visits: 10,
    valueQ: 0.12,
    treeDepth: 1,
    treeRow: 4,
    verdictTitleZh: "假设被证伪：单调阻尼与瞬时撞击无法生成 1822 年前后平滑对称的先加速后减速波形",
    explanationZh: "19 世纪前期部分学者受恩克彗星周期微弱缩短启发，猜测外太阳系弥漫着“阻尼以太”拖慢天王星，或曾有大彗星近距离撞击改变了天王星轨道。",
    whyNotOrBreakthroughZh: "为什么这里行不通：以太阻尼属于耗散力，只会引起单调的轨道衰减，与「以太阻尼上限」冲突；而彗星撞击只能造成折线式阶跃，均无法解释「1822 残差反号」呈现的平滑对称加速-减速保守引力波形。分支证伪剪枝。",
    nextActionSummaryZh: "排除耗散介质与偶发撞击，检验是否需要在远距尺度修改牛顿平方反比引力定律（N5）。",
    focusNodeIds: ["n_nep_s4_ether", "nep_encke_no_ether"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_s4_ether",
        code: "hypothesis(ether_drag_or_comet_impact).\nintegrity_conflict(non_conservative_mismatch, violates_symmetric_1822_flip) :- hypothesis(ether_drag_or_comet_impact), ether_drag_ruled_out(planetary_scale), anomaly_component(conjunction_sign_flip, _, _, _).",
        kind: "hypothesis",
        diff: "rejected",
        linkedNodeIds: ["n_nep_s4_ether", "nep_encke_no_ether"],
        summaryZh: "已证伪假设 · 以太阻尼/彗星撞击（与保守力上限及 1822 对称反号波形冲突）。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      {
        id: "n_nep_s4_ether",
        label: "假设：以太阻尼介质或彗星撞击",
        shortLabel: "以太阻尼假说",
        predicate: "hypothesis(ether_drag_or_comet_impact).",
        kind: "latent",
        layer: 3,
        x: 620,
        y: 185,
        isNew: true,
        isRejected: true,
        descriptionZh: "假定空间以太阻力或彗星瞬时撞击导致天王星偏离理论星历。",
        physicalMeaningZh: "耗散力只产生单调漂移，无法制造合相前后对称的正负反号加速度。",
        evidenceZh: "与「以太阻尼上限」及「1822 残差反号」双重冲突。"
      }
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_s4_con", source: "nep_encke_no_ether", target: "n_nep_s4_ether", label: "保守力学证伪", kind: "falsified", isNew: true },
      { id: "ne_s4_fail", source: "n_nep_s4_ether", target: "nep_anomaly", label: "波形不匹配", kind: "falsified", isNew: true }
    ]
  },
  // N5: Pruned — Modify Newton's Inverse-Square Gravity Law
  // N5: Pruned — Modify Newton's Inverse-Square Gravity Law
  {
    id: "N5",
    treeLabel: "远距引力",
    parentId: "N0",
    stepOrder: 5,
    shortTitle: "远距引力偏离平方反比",
    fullTitle: "N5 · 公理修改分支：假设万有引力在 19 AU 以外衰减略快于严格平方反比",
    yearLabel: "1842",
    historicalFigureZh: "艾里早期引力律怀疑",
    status: "pruned",
    statusLabelZh: "已证伪",
    ilpStrategy: "rule_patch",
    ilpStrategyLabelZh: "公理修正（修改基础物理定律幂次 1/r^(2+ε)）",
    visits: 13,
    valueQ: 0.16,
    treeDepth: 1,
    treeRow: 5,
    verdictTitleZh: "假设被证伪：哈雷彗星深入 35.1 AU 仍严格服从牛顿平方反比律",
    explanationZh: "英国皇家天文学家艾里曾一度怀疑：牛顿万有引力定律或许只在土星以内精确，到了 19.2 AU 的天王星轨道处幂次发生轻微偏离。",
    whyNotOrBreakthroughZh: "为什么这里行不通：哈雷彗星远日点高达 35.1 AU（几乎是天王星距离的两倍），却在 1759 与 1835 年两次按牛顿平方反比积分准时回归。修改引力幂次与「平方反比自洽」直接冲突，且破坏全域普适性，分支剪枝。",
    nextActionSummaryZh: "守住牛顿平方反比公理，转向最具潜力的分支：在天王星外侧引入未知大质量行星隐变量（N6）。",
    focusNodeIds: ["n_nep_s5_modgrav", "nep_inv_square_verified"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_s5_modgrav",
        code: "hypothesis(modified_inverse_square_beyond_19au).\nintegrity_conflict(halley_35au_violation, inverse_square_verified_beyond_uranus) :- hypothesis(modified_inverse_square_beyond_19au), inverse_square_verified(au_range(0.4, 35.1)).",
        kind: "hypothesis",
        diff: "rejected",
        linkedNodeIds: ["n_nep_s5_modgrav", "nep_inv_square_verified"],
        summaryZh: "已证伪假设 · 远距修改引力幂次（与哈雷彗星 35.1 AU 准时回归直接冲突）。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      {
        id: "n_nep_s5_modgrav",
        label: "假设：19 AU 外引力偏离平方反比",
        shortLabel: "修改引力幂次",
        predicate: "hypothesis(modified_inverse_square_beyond_19au).",
        kind: "latent",
        layer: 3,
        x: 620,
        y: 120,
        isNew: true,
        isRejected: true,
        descriptionZh: "尝试通过在远日距离修正引力衰减指数来吸收天王星 133″ 残差。",
        physicalMeaningZh: "若 19 AU 外引力偏离 1/r²，所有更远天体（包括哈雷彗星）都将严重失准。",
        evidenceZh: "已被「平方反比自洽」（哈雷彗星 35.1 AU 回归实测）直接证伪。"
      }
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_s5_con", source: "nep_inv_square_verified", target: "n_nep_s5_modgrav", label: "35 AU 证伪", kind: "falsified", isNew: true },
      { id: "ne_s5_fail", source: "n_nep_s5_modgrav", target: "nep_anomaly", label: "公理代价过高", kind: "falsified", isNew: true }
    ]
  },
  // N6: Breakthrough — Introduce Trans-Uranian Latent Giant Planet
  // N6: Breakthrough — Introduce Trans-Uranian Latent Giant Planet
  {
    id: "N6",
    treeLabel: "未知行星",
    parentId: "N0",
    stepOrder: 6,
    shortTitle: "引入外轨道未知行星",
    fullTitle: "N6 · 隐变量构造突破：保留牛顿力学，在天王星外侧引入未知大质量行星",
    yearLabel: "1843",
    historicalFigureZh: "布瓦尔 / 贝塞尔外行星纲领",
    status: "partial",
    statusLabelZh: "主干突破",
    ilpStrategy: "latent_invention",
    ilpStrategyLabelZh: "隐变量谓词发明（在零冲突前提下构造天王星外未知引力源）",
    visits: 48,
    valueQ: 0.72,
    treeDepth: 1,
    treeRow: 6,
    verdictTitleZh: "逻辑相容突破：未知外行星隐变量首次无冲突桥接经典力学与 133″ 异常",
    explanationZh: "当观测误差、木土质量重估、以太阻尼与修改引力律全部被证伪后，系统在假设空间中发明全新实体谓词「天王星外侧未知巨行星」，将多体摄动方程从正演转为反演。",
    whyNotOrBreakthroughZh: "关键突破：该隐变量在不违反任何一条已有物理公理和观测约束的前提下，天然解释了 1822 年合相前后的加速-减速对称波形，成功在 Zone 02 首次搭通因果桥梁！下一步进入定量轨道反演求解（N7/N8）。",
    nextActionSummaryZh: "基于外行星隐变量展开定量轨道反演：对比亚当斯波得先验初解（N7）与勒维耶放宽半长轴反演（N8）。",
    focusNodeIds: ["n_nep_latent", "nep_anomaly"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_n6_latent",
        code: "latent_body(trans_uranian_giant, semi_major_band_au(30, 39), ecliptic_coplanar(true)).\nexplains_anomaly(uranus_longitude, external_planetary_perturbation) :- latent_body(trans_uranian_giant, _, _), predicted_uranus_longitude(_, _).",
        kind: "hypothesis",
        diff: "added",
        linkedNodeIds: ["n_nep_latent", "nep_anomaly"],
        summaryZh: "新增隐变量假说 · 天王星外侧未知巨行星（与既有 20 节点全套约束零冲突）。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      NODE_N6_LATENT
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_n6_k_l", source: "nep_perturbation_kernel", target: "n_nep_latent", label: "反演隐变量", kind: "induced", isNew: true },
      { id: "ne_n6_l_a", source: "n_nep_latent", target: "nep_anomaly", label: "两跳桥接", kind: "induced", isNew: true }
    ]
  },
  // N7: Pruned/Stalled — Adams 1845 Bode-Constrained Solution & Greenwich Delay
  // N7: Pruned/Stalled — Adams 1845 Bode-Constrained Solution & Greenwich Delay
  {
    id: "N7",
    treeLabel: "亚当斯初解",
    parentId: "N6",
    stepOrder: 7,
    shortTitle: "亚当斯初解与巡天延误",
    fullTitle: "N7 · 早期反演分支：亚当斯 1845 年采用波得 38.4 AU 初估求解与格林尼治搁置",
    yearLabel: "1845.10",
    historicalFigureZh: "约翰·柯西·亚当斯 / 艾里",
    status: "pruned",
    statusLabelZh: "探索受阻",
    ilpStrategy: "observational_refinement",
    ilpStrategyLabelZh: "参数初估反演（强绑定波得定则 38.4 AU 半长轴先验）",
    visits: 15,
    valueQ: 0.44,
    treeDepth: 2,
    treeRow: 7,
    verdictTitleZh: "推进受阻：波得 38.4 AU 先验导致向径偏差质疑，且未能及时触发光学巡天",
    explanationZh: "年轻的剑桥学者亚当斯在 1845 年 10 月率先完成摄动反演，给出黄经 ~323°–325° 的理论位置并送交格林尼治天文台；但他沿用了波得定则 38.4 AU 半长轴初估，使艾里对其向径残差解释提出质询。",
    whyNotOrBreakthroughZh: "为什么此分支未能直接闭环：尽管黄经方位已逼近真实海王星，但未进一步放宽半长轴并补充视星等/视圆面判据，加之格林尼治未即时启动星图核查，导致实证环节搁置。搜索转向勒维耶的系统反演主干（N8）。",
    nextActionSummaryZh: "回溯至 N6，放宽波得定则半长轴刚性绑定并执行全域误差界反演（N8）。",
    focusNodeIds: ["n_nep_s7_adams"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_n6_latent",
        code: "latent_body(trans_uranian_giant, semi_major_band_au(30, 39), ecliptic_coplanar(true)).",
        kind: "hypothesis",
        diff: "added",
        linkedNodeIds: ["n_nep_latent"],
        summaryZh: "已建立隐变量 · 天王星外侧未知巨行星。"
      },
      {
        id: "nc_n7_adams",
        code: "candidate_solution(adams_1845_10, fixed_bode_au(38.4), lon_deg(323.5)).\nstalled_verification(adams_1845_10, radius_vector_query_and_no_chart_search) :- candidate_solution(adams_1845_10, fixed_bode_au(38.4), _).",
        kind: "hypothesis",
        diff: "rejected",
        linkedNodeIds: ["n_nep_s7_adams"],
        summaryZh: "受阻分支 · 亚当斯 1845 初解（绑定波得 38.4 AU 且未及时启动星图验证）。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      { ...NODE_N6_LATENT, isNew: false },
      {
        id: "n_nep_s7_adams",
        label: "亚当斯 1845 波得 38.4 AU 初解",
        shortLabel: "亚当斯 38.4 AU 初解",
        predicate: "candidate_solution(adams_1845_10, fixed_bode_au(38.4), lon_deg(323.5)).",
        kind: "derived",
        layer: 4,
        x: 755,
        y: 350,
        isNew: true,
        isRejected: true,
        descriptionZh: "亚当斯率先算出外行星黄经约 323°–325°，但因沿用波得定则 38.4 AU 引发向径质疑且搁置搜寻。",
        physicalMeaningZh: "表明仅凭黄经方向还不够，必须放松经验半长轴假设并给出可操作的光学识别判据。",
        evidenceZh: "1845 年 10 月亚当斯致艾里手稿与剑桥档案"
      }
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_n6_k_l", source: "nep_perturbation_kernel", target: "n_nep_latent", label: "反演隐变量", kind: "induced" },
      { id: "ne_n7_bode", source: "nep_bode_scale", target: "n_nep_s7_adams", label: "强绑定波得律", kind: "constraint", isNew: true },
      { id: "ne_n7_l_a", source: "n_nep_latent", target: "n_nep_s7_adams", label: "初解反演", kind: "induced", isNew: true },
      { id: "ne_n7_stall", source: "n_nep_s7_adams", target: "nep_anomaly", label: "实证搁置", kind: "falsified", isNew: true }
    ]
  },
  // N8: Main Trunk — Le Verrier June 1846 Relaxed Inversion
  // N8: Main Trunk — Le Verrier June 1846 Relaxed Inversion
  {
    id: "N8",
    treeLabel: "勒维耶反演",
    parentId: "N6",
    stepOrder: 8,
    shortTitle: "勒维耶放宽半长轴反演",
    fullTitle: "N8 · 精密反演主干：勒维耶放宽波得先验并反演锁定宝瓶座黄经 325°",
    yearLabel: "1846.06",
    historicalFigureZh: "于尔班·勒维耶",
    status: "exploring",
    statusLabelZh: "定量收敛",
    ilpStrategy: "multi_hop_proof",
    ilpStrategyLabelZh: "多跳联立反演（微扰展开 + 155 年观测序列最小二乘求解）",
    visits: 42,
    valueQ: 0.84,
    treeDepth: 2,
    treeRow: 8,
    verdictTitleZh: "定量反演收敛：放宽半长轴至 36.15 AU，黄经位置收敛至 325° 窄窗",
    explanationZh: "勒维耶在 1846 年 6 月向法国科学院宣读论文，首先以严谨排除法证明木土摄动与古记录误差绝不可能解释 133″ 偏差，随后放宽半长轴自由度反演求出外行星在 1847 年初必位于黄经 325°±10° 区间。",
    whyNotOrBreakthroughZh: "关键进展：这一步把“定性存在一颗未知行星”升级为“带误差界的定量坐标解”，天王星 1690–1845 整段残差振幅立即下降逾九成，整个科学界开始确信第八行星真实存在。",
    nextActionSummaryZh: "继续联立光度定律与黄道共面约束，将误差窗进一步压缩至 ±1° 并给出视星等与视圆面判据（N9）。",
    focusNodeIds: ["n_nep_leverrier_inv", "nep_anomaly"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_n6_latent",
        code: "latent_body(trans_uranian_giant, semi_major_band_au(30, 39), ecliptic_coplanar(true)).",
        kind: "hypothesis",
        diff: "added",
        linkedNodeIds: ["n_nep_latent"],
        summaryZh: "核心隐变量 · 天王星外侧未知巨行星。"
      },
      {
        id: "nc_n8_leverrier",
        code: "inverted_orbit_solution(leverrier_1846_06, semi_major_au(36.15), mass_earth(32.0), lon_1846_deg(325.0)) :- latent_body(trans_uranian_giant, _, _), predicted_uranus_longitude(_, _).\nexplains_anomaly(uranus_longitude, leverrier_relaxed_inversion_36_15_au) :- inverted_orbit_solution(leverrier_1846_06, _, _, _).",
        kind: "rule",
        diff: "added",
        linkedNodeIds: ["n_nep_leverrier_inv", "nep_anomaly"],
        summaryZh: "新增定量反演 · 勒维耶放宽半长轴锁定黄经 325° 窄窗，消除逾 90% 轨道残差。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      { ...NODE_N6_LATENT, isNew: false },
      NODE_N8_LEVERRIER
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_n6_k_l", source: "nep_perturbation_kernel", target: "n_nep_latent", label: "反演隐变量", kind: "induced" },
      { id: "ne_n8_l_inv", source: "n_nep_latent", target: "n_nep_leverrier_inv", label: "定量反演", kind: "induced", isNew: true },
      { id: "ne_n8_inv_a", source: "n_nep_leverrier_inv", target: "nep_anomaly", label: "残差骤降 90%", kind: "induced", isNew: true }
    ]
  },
  // N9: Sharp Testable Prediction — Aug 31, 1846
  // N9: Sharp Testable Prediction — Aug 31, 1846
  {
    id: "N9",
    treeLabel: "巡天预言",
    parentId: "N8",
    stepOrder: 9,
    shortTitle: "326°00′ 定量巡天预言",
    fullTitle: "N9 · 可证伪预言生成：勒维耶锁定 1846.09 黄经 326°00′、8–9 等且具 3″ 视圆面",
    yearLabel: "1846.08",
    historicalFigureZh: "勒维耶精密预言",
    status: "partial",
    statusLabelZh: "待实验证伪",
    ilpStrategy: "observational_refinement",
    ilpStrategyLabelZh: "可检验预言演绎（动力学坐标 × 行星光度与视圆面判据）",
    visits: 55,
    valueQ: 0.91,
    treeDepth: 3,
    treeRow: 9,
    verdictTitleZh: "逻辑完全相容：演绎出 326°00′±1°、8–9 等、~3″ 视圆面的精确可证伪预言",
    explanationZh: "1846 年 8 月 31 日，勒维耶联立「搜寻天区约束」与「行星光度律」发表最终定量预言：新行星当前正位于宝瓶座黄经 326°00′（距摩羯座 δ 星以东约 5°），亮度 8–9 等，并应呈现约 3″ 的可分辨行星视圆面。",
    whyNotOrBreakthroughZh: "关键突破：到这一步为止，Prolog 校验器仍严格将其定性为「逻辑相容 · 待实验证伪」——因为纯纸面计算再优雅，也必须接受望远镜观测的判决！由此引出两种截然不同的观测执行路径：剑桥无星图盲扫（N10）与柏林星图定向核查（N11）。",
    nextActionSummaryZh: "将 326°00′ 定量预言交付天文台检验：对比剑桥盲扫漏检（N10）与柏林天文台当夜捕获（N11）。",
    focusNodeIds: ["n_nep_berlin_pred", "nep_anomaly"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_n6_latent",
        code: "latent_body(trans_uranian_giant, semi_major_band_au(30, 39), ecliptic_coplanar(true)).",
        kind: "hypothesis",
        diff: "added",
        linkedNodeIds: ["n_nep_latent"],
        summaryZh: "核心隐变量 · 天王星外侧未知巨行星。"
      },
      {
        id: "nc_n8_leverrier",
        code: "inverted_orbit_solution(leverrier_1846_06, semi_major_au(36.15), mass_earth(32.0), lon_1846_deg(325.0)).\nexplains_anomaly(uranus_longitude, leverrier_relaxed_inversion_36_15_au) :- inverted_orbit_solution(leverrier_1846_06, _, _, _).",
        kind: "rule",
        diff: "added",
        linkedNodeIds: ["n_nep_leverrier_inv"],
        summaryZh: "定量反演 · 勒维耶轨道要素与质量解。"
      },
      {
        id: "nc_n9_pred",
        code: "testable_prediction(trans_uranian_giant, aquarius_lon_deg(326.0), tol_deg(1.0), mag_range(8, 9), disk_arcsec(3.0)) :- inverted_orbit_solution(leverrier_1846_06, _, _, _), observable_outer_planet_window(band_ecliptic, mag_range(8, 9), disk_arcsec(3)).",
        kind: "rule",
        diff: "added",
        linkedNodeIds: ["n_nep_berlin_pred", "nep_anomaly"],
        summaryZh: "新增可证伪预言 · 宝瓶座 326°00′±1°、8–9 等亮度与 ~3″ 行星视圆面。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      { ...NODE_N6_LATENT, isNew: false },
      { ...NODE_N8_LEVERRIER, isNew: false },
      NODE_N9_PREDICTION
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_n6_k_l", source: "nep_perturbation_kernel", target: "n_nep_latent", label: "反演隐变量", kind: "induced" },
      { id: "ne_n8_l_inv", source: "n_nep_latent", target: "n_nep_leverrier_inv", label: "定量反演", kind: "induced" },
      { id: "ne_n9_band", source: "nep_search_band_constraint", target: "n_nep_berlin_pred", label: "光度视径判据", kind: "constraint", isNew: true },
      { id: "ne_n9_inv_p", source: "n_nep_leverrier_inv", target: "n_nep_berlin_pred", label: "坐标收敛", kind: "induced", isNew: true },
      { id: "ne_n9_p_a", source: "n_nep_berlin_pred", target: "nep_anomaly", label: "待实验验证", kind: "induced", isNew: true }
    ]
  },
  // N10: Pruned — Cambridge Challis Blind Sweep Miss (Instrument/Chart Bottleneck)
  // N10: Pruned — Cambridge Challis Blind Sweep Miss (Instrument/Chart Bottleneck)
  {
    id: "N10",
    treeLabel: "剑桥盲扫",
    parentId: "N9",
    stepOrder: 10,
    shortTitle: "剑桥无星图盲扫漏检",
    fullTitle: "N10 · 观测流程瓶颈：剑桥查利斯两度录得海王星却因缺少新版星图漏判",
    yearLabel: "1846.09",
    historicalFigureZh: "詹姆斯·查利斯（剑桥天文台）",
    status: "pruned",
    statusLabelZh: "流程瓶颈",
    ilpStrategy: "observational_refinement",
    ilpStrategyLabelZh: "观测验证诊断（识别假阴性漏检并非理论错误而是缺少参考星图）",
    visits: 16,
    valueQ: 0.62,
    treeDepth: 4,
    treeRow: 10,
    verdictTitleZh: "实证假阴性：缺乏 9–10 等精密星图导致两次拍到目标仍未能即时辨认",
    explanationZh: "1846 年 8–9 月间，剑桥天文台台长查利斯尝试地毯式记录预言天区数千颗暗星位置，事后核对才发现他在 8 月 4 日与 12 日其实两次观测到了海王星，却因没有当夜可比对的星图而错失首发现。",
    whyNotOrBreakthroughZh: "科学方法论启示：在神经符号发现闭环中，没有高信噪比判别工具（新版精密星图），即使理论预言完全正确也可能出现假阴性漏检。因此系统立刻转向拥有柏林科学院第 XXI 小时星图的柏林天文台执行定向比对（N11）。",
    nextActionSummaryZh: "改用柏林天文台布雷米克精密星图，对 326°00′ 天区执行逐星比对与次夜位移复核（N11）。",
    focusNodeIds: ["n_nep_s10_challis"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES,
      {
        id: "nc_n6_latent",
        code: "latent_body(trans_uranian_giant, semi_major_band_au(30, 39), ecliptic_coplanar(true)).",
        kind: "hypothesis",
        diff: "added",
        linkedNodeIds: ["n_nep_latent"],
        summaryZh: "核心隐变量 · 天王星外侧未知巨行星。"
      },
      {
        id: "nc_n8_leverrier",
        code: "inverted_orbit_solution(leverrier_1846_06, semi_major_au(36.15), mass_earth(32.0), lon_1846_deg(325.0)).",
        kind: "rule",
        diff: "added",
        linkedNodeIds: ["n_nep_leverrier_inv"],
        summaryZh: "定量反演 · 勒维耶轨道解。"
      },
      {
        id: "nc_n9_pred",
        code: "testable_prediction(trans_uranian_giant, aquarius_lon_deg(326.0), tol_deg(1.0), mag_range(8, 9), disk_arcsec(3.0)).",
        kind: "rule",
        diff: "added",
        linkedNodeIds: ["n_nep_berlin_pred"],
        summaryZh: "可证伪预言 · 宝瓶座 326°00′±1° 定向搜寻窗口。"
      },
      {
        id: "nc_n10_challis",
        code: "observational_bottleneck(cambridge_blind_sweep, false_negative(no_reference_star_chart)) :- testable_prediction(trans_uranian_giant, _, _, _, _).",
        kind: "observation",
        diff: "rejected",
        linkedNodeIds: ["n_nep_s10_challis"],
        summaryZh: "观测流程瓶颈 · 剑桥无星图盲扫导致两次录得目标却未能当夜识别。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES,
      { ...NODE_N6_LATENT, isNew: false },
      { ...NODE_N8_LEVERRIER, isNew: false },
      { ...NODE_N9_PREDICTION, isNew: false },
      {
        id: "n_nep_s10_challis",
        label: "剑桥无星图盲扫漏检（假阴性）",
        shortLabel: "剑桥盲扫漏检",
        predicate: "observational_bottleneck(cambridge_blind_sweep, false_negative(no_reference_star_chart)).",
        kind: "fact",
        layer: 4,
        x: 755,
        y: 370,
        isNew: true,
        isRejected: true,
        descriptionZh: "查利斯两次观测记录到海王星却未当夜核对星图，错失确认。",
        physicalMeaningZh: "验证了精密观测判别器（布雷米克星图）对实证闭环的决定性作用。",
        evidenceZh: "1846 年 8–9 月剑桥诺森伯兰望远镜观测日志"
      }
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_n6_k_l", source: "nep_perturbation_kernel", target: "n_nep_latent", label: "反演隐变量", kind: "induced" },
      { id: "ne_n8_l_inv", source: "n_nep_latent", target: "n_nep_leverrier_inv", label: "定量反演", kind: "induced" },
      { id: "ne_n9_band", source: "nep_search_band_constraint", target: "n_nep_berlin_pred", label: "光度视径判据", kind: "constraint" },
      { id: "ne_n9_inv_p", source: "n_nep_leverrier_inv", target: "n_nep_berlin_pred", label: "坐标收敛", kind: "induced" },
      { id: "ne_n10_miss", source: "n_nep_berlin_pred", target: "n_nep_s10_challis", label: "缺星图漏判", kind: "falsified", isNew: true },
      { id: "ne_n9_p_a", source: "n_nep_berlin_pred", target: "nep_anomaly", label: "待精密星图验证", kind: "induced" }
    ]
  },
  // N11: Empirical Closure — Berlin Observatory Sept 23, 1846 (326°52′)
  // N11: Empirical Closure — Berlin Observatory Sept 23, 1846 (326°52′)
  {
    id: "N11",
    treeLabel: "柏林观测",
    parentId: "N9",
    stepOrder: 11,
    shortTitle: "柏林天文台捕获海王星",
    fullTitle: "N11 · 实证发现闭环：1846.09.23 柏林天文台于 326°52′ 捕获海王星（误差仅 0°52′）",
    yearLabel: "1846.09.23",
    historicalFigureZh: "伽勒 / 达雷斯特（柏林天文台）",
    status: "discovered",
    statusLabelZh: "实证闭环",
    ilpStrategy: "multi_hop_proof",
    ilpStrategyLabelZh: "多跳实证闭环（笔尖反演预言 × 柏林星图捕获 × 次夜位移复核）",
    visits: 88,
    valueQ: 0.99,
    treeDepth: 4,
    treeRow: 11,
    verdictTitleZh: "实证发现闭环达成：海王星在距预言仅 0°52′ 处被当夜捕获，133″ 天王星异常彻底闭合",
    explanationZh: "1846 年 9 月 23 日夜，柏林天文台天文学家伽勒与助手达雷斯特收到勒维耶来信当晚，调出尚未公开发行的柏林科学院第 XXI 小时星图指向 326° 天区，不到一小时便在黄经 326°52′ 处发现一颗星图上不存在的 8 等星体；次夜复测确认其逆行位移与约 2.5″ 的行星视圆面。",
    whyNotOrBreakthroughZh: "完整科学发现闭环：从 20 节点经典天体力学公理与观测出发 → 识别 133″ 解释断层 → 依次证伪古星表、仪器、木土质量、以太阻尼与引力修正 5 条错误分支 → 反演预言 326°00′ → 柏林天文台 0°52′ 精度实证命中。海王星正式作为太阳系第八颗行星写入知识库，右侧孤立异常彻底闭合！",
    nextActionSummaryZh: "发现闭环已完整证明。可切换左侧「海王星轨道反演 · 交互体验」亲手通过对话复演全过程。",
    focusNodeIds: ["n_nep_discovered", "nep_anomaly"],
    clauses: [
      ...NEPTUNE_BASE_CLAUSES.filter((c) => c.id !== "nc_anomaly_main"),
      {
        id: "nc_n6_latent",
        code: "latent_body(trans_uranian_giant, semi_major_band_au(30, 39), ecliptic_coplanar(true)).",
        kind: "hypothesis",
        diff: "added",
        linkedNodeIds: ["n_nep_latent"],
        summaryZh: "核心隐变量 · 天王星外侧未知巨行星。"
      },
      {
        id: "nc_n9_pred",
        code: "testable_prediction(trans_uranian_giant, aquarius_lon_deg(326.0), tol_deg(1.0), mag_range(8, 9), disk_arcsec(3.0)).",
        kind: "rule",
        diff: "added",
        linkedNodeIds: ["n_nep_berlin_pred"],
        summaryZh: "定量预言 · 宝瓶座 326°00′±1°、8–9 等与 ~3″ 视圆面。"
      },
      {
        id: "nc_n11_berlin_obs",
        code: "observed(berlin_1846_09_23_detection, lon_deg(326.87), offset_arcmin(52), mag(8.0), disk_arcsec(2.5), retrograde_confirmed(true)).",
        kind: "observation",
        diff: "added",
        linkedNodeIds: ["n_nep_berlin_obs"],
        summaryZh: "决定性实证 · 1846.09.23 柏林天文台于 326°52′ 捕获 8 等天体并确认逆行与视圆面。"
      },
      {
        id: "nc_n11_closure",
        code: "empirically_verified(planet_neptune_1846, berlin_observatory_0_52_deg_match) :- latent_body(trans_uranian_giant, _, _), testable_prediction(trans_uranian_giant, _, _, _, _), observed(berlin_1846_09_23_detection, _, _, _, _, retrograde_confirmed(true)).",
        kind: "rule",
        diff: "added",
        linkedNodeIds: ["n_nep_discovered"],
        summaryZh: "实证发现闭环 · 海王星（30.07 AU · 17.15 M⊕）正式确立为太阳系第八大行星。"
      },
      {
        id: "nc_anomaly_closed",
        code: "explained_phenomenon(uranus_longitude_133_arcsec, explained_by(planet_neptune_1846)) :- empirically_verified(planet_neptune_1846, _), predicted_uranus_longitude(_, _).",
        kind: "rule",
        diff: "added",
        linkedNodeIds: ["nep_anomaly"],
        summaryZh: "异常闭合 · 天王星 133″ 轨道偏差由海王星引力摄动完全解释。"
      }
    ],
    nodes: [
      ...NEPTUNE_BASE_NODES.filter((n) => n.id !== "nep_anomaly"),
      { ...NODE_N6_LATENT, isNew: false },
      { ...NODE_N9_PREDICTION, layer: 3, isNew: false },
      {
        id: "n_nep_berlin_obs",
        label: "柏林天文台 326°52′ 实测捕获",
        shortLabel: "柏林 326°52′ 实测",
        predicate: "observed(berlin_1846_09_23_detection, lon_deg(326.87), offset_arcmin(52), mag(8.0), disk_arcsec(2.5), retrograde_confirmed(true)).",
        kind: "fact",
        layer: 3,
        x: 620,
        y: 445,
        isNew: true,
        descriptionZh: "伽勒与达雷斯特对照第 XXI 小时星图，在距预言仅 0°52′ 处当夜检出 8 等未编目天体并次夜确认逆行。",
        physicalMeaningZh: "以不到 1° 的惊人精度验证了牛顿力学与拉格朗日微扰反演预言。",
        evidenceZh: "1846 年 9 月 23–24 日柏林天文台 9 英寸折射镜观测记录"
      },
      {
        id: "n_nep_discovered",
        label: "实证发现：海王星（30.07 AU · 17.15 M⊕）",
        shortLabel: "海王星发现",
        predicate: "empirically_verified(planet_neptune_1846, berlin_observatory_0_52_deg_match).",
        kind: "explained",
        layer: 4,
        x: 755,
        y: 350,
        isNew: true,
        descriptionZh: "人类历史上首次纯凭数学力学反演预言、随后由望远镜定向实证捕获的新行星。",
        physicalMeaningZh: "纳入太阳系八大行星知识库后，天王星 1690–1845 全弧段 133″ 偏差迎刃而解。",
        evidenceZh: "勒维耶 / 亚当斯摄动反演 × 柏林天文台 1846.09.23 实测确认"
      },
      {
        id: "nep_anomaly",
        label: "已闭合现象：天王星 133″ 轨道偏差",
        shortLabel: "天王星 133″ 已解释",
        predicate: "explained_phenomenon(uranus_longitude_133_arcsec, explained_by(planet_neptune_1846)).",
        kind: "explained",
        layer: 5,
        x: 900,
        y: 390,
        isNew: true,
        descriptionZh: "纳入海王星引力摄动后，1690–1845 跨越一个半世纪的天王星轨道偏差实现高精度闭合。",
        physicalMeaningZh: "经典牛顿力学不仅未被推翻，反而在 30 AU 尺度上获得了最具说服力的实证胜利。",
        evidenceZh: "海王星实测轨道与天王星 1846 年后重算星历完全吻合"
      }
    ],
    edges: [
      ...NEPTUNE_BASE_EDGES,
      { id: "ne_n6_k_l", source: "nep_perturbation_kernel", target: "n_nep_latent", label: "反演隐变量", kind: "deductive" },
      { id: "ne_n9_band", source: "nep_search_band_constraint", target: "n_nep_berlin_pred", label: "光度视径判据", kind: "constraint" },
      { id: "ne_n11_l_p", source: "n_nep_latent", target: "n_nep_berlin_pred", label: "定量预言", kind: "deductive" },
      { id: "ne_n11_obs_d", source: "n_nep_berlin_obs", target: "n_nep_discovered", label: "0°52′ 实测命中", kind: "deductive", isNew: true },
      { id: "ne_n11_p_d", source: "n_nep_berlin_pred", target: "n_nep_discovered", label: "预言证认", kind: "deductive", isNew: true },
      { id: "ne_n11_d_a", source: "n_nep_discovered", target: "nep_anomaly", label: "实证闭环", kind: "deductive", isNew: true }
    ]
  }
];

const NEPTUNE_DEMO_SEQUENCE = [
  "N0",
  "N1",
  "N2",
  "N3",
  "N4",
  "N5",
  "N6",
  "N7",
  "N8",
  "N9",
  "N10",
  "N11"
];

// Adapt the source records to the same casebook schema as plutoCase.
const graphKinds = {
  axiom: 'knowledge',
  fact: 'observation',
  derived: 'result',
  rule: 'method',
  anomaly: 'observation',
  latent: 'hypothesis',
  explained: 'result',
};

function graphNode(node, focusNodeIds) {
  // The reference drawing assigns zones by layer, independently of x.
  const lane = node.layer <= 2 ? 0 : node.layer <= 4 ? 1 : 2;
  return {
    id: node.id,
    label: node.shortLabel,
    fullLabel: node.label,
    kind: graphKinds[node.kind],
    sourceKind: node.kind,
    lane,
    col: lane === 0 ? node.layer : lane === 1 ? node.layer - 3 : 0,
    order: node.y,
    sourcePosition: { x: node.x, y: node.y, layer: node.layer },
    accent: !node.isRejected && (focusNodeIds.includes(node.id) || !!node.isNew),
    detail: [node.descriptionZh, node.physicalMeaningZh, '案例所列依据：' + node.evidenceZh].join('\n'),
    formula: node.predicate,
    description: node.descriptionZh,
    physicalMeaning: node.physicalMeaningZh,
    evidence: node.evidenceZh,
    isNew: !!node.isNew,
    rejected: !!node.isRejected,
  };
}

function graphEdge(edge) {
  const rejected = edge.kind === 'falsified';
  return {
    id: edge.id,
    from: edge.source,
    to: edge.target,
    label: edge.label,
    type: edge.kind === 'constraint' ? 'context' : rejected ? 'evidence' : 'inference',
    sourceKind: edge.kind,
    accent: !!edge.isNew && !rejected,
    isNew: !!edge.isNew,
    rejected,
  };
}

function predicate(clause, graphNodeIds) {
  const nodeIds = [...clause.linkedNodeIds];
  const body = clause.code.replace(/%[^\n]*/g, '');
  return {
    id: clause.id,
    nodeId: nodeIds.find((id) => graphNodeIds.has(id)),
    nodeIds,
    linkedNodeIds: [...nodeIds],
    label: clause.summaryZh,
    kind: body.includes(':-') ? 'rule' : 'fact',
    code: clause.code,
    changed: clause.diff !== 'base',
    sourceKind: clause.kind,
    sourceDiff: clause.diff,
  };
}

function compareRecords(current, previous) {
  // Compare source fields, including labels, node memberships and graph flags.
  const signature = (record) => JSON.stringify(record, Object.keys(record).sort());
  const entries = (records) => new Map(records.map((record) => [record.id, signature(record)]));
  const before = entries(previous);
  const after = entries(current);
  return {
    added: [...after.keys()].filter((id) => !before.has(id)),
    removed: [...before.keys()].filter((id) => !after.has(id)),
    modified: [...after].filter(([id, value]) => before.has(id) && before.get(id) !== value)
      .map(([id]) => id),
  };
}

const statesById = new Map(NEPTUNE_MCTS_STATES.map((state) => [state.id, state]));

function snapshot(state) {
  const parent = statesById.get(state.parentId);
  const graphNodeIds = new Set(state.nodes.map(({ id }) => id));
  const predicates = state.clauses.map((clause) => predicate(clause, graphNodeIds));
  const marked = predicates.filter(({ changed }) => changed);
  return {
    id: state.id,
    parent: state.parentId,
    title: state.shortTitle,
    treeLabel: state.treeLabel,
    fullTitle: state.fullTitle,
    year: state.yearLabel,
    author: state.historicalFigureZh,
    status: state.statusLabelZh,
    sourceStatus: state.status,
    strategy: state.ilpStrategyLabelZh,
    strategyId: state.ilpStrategy,
    q: state.valueQ,
    visits: state.visits,
    order: state.stepOrder,
    treeDepth: state.treeDepth,
    treeRow: state.treeRow,
    focusNodeIds: [...state.focusNodeIds],
    assessment: state.verdictTitleZh,
    diagnosis: state.explanationZh,
    rationale: state.whyNotOrBreakthroughZh,
    nextAction: state.nextActionSummaryZh,
    delta: marked.length
      ? marked.map(({ label }) => label).join('\n')
      : '初始知识库，共 ' + predicates.length + ' 条谓词。',
    changes: parent ? {
      predicates: compareRecords(state.clauses, parent.clauses),
      nodes: compareRecords(state.nodes, parent.nodes),
      edges: compareRecords(state.edges, parent.edges),
    } : null,
    predicates,
    graph: {
      title: state.fullTitle,
      status: state.statusLabelZh,
      nodes: state.nodes.map((node) => graphNode(node, state.focusNodeIds)),
      edges: state.edges.map(graphEdge),
    },
  };
}

export const neptuneCase = {
  format: 'xiangli-casebook/1',
  id: 'neptune',
  title: '海王星发现案例（1821–1846）',
  question: '天王星轨道的 133″ 黄经偏差如何催生海王星假说，又如何转化为可检验的观测预言？',
  index: 0,
  walkthroughPath: [...NEPTUNE_DEMO_SEQUENCE],
  sourceTitle: 'Axioma 智弈科学发现平台（本地示例）',
  scienceNote: '这是参考项目对海王星发现史的案例重建。树上的 Q 值和访问次数为演示数据。',
  provenance: '状态、图谱、Prolog、Q 和访问次数均来自参考项目本地示例 src/data/neptuneDiscovery.ts。',
  dataNote: '演示顺序沿用源数据，包含证伪与观测受阻分支。部分谓词同时关联多个图节点。',
  isReference: true,
  states: NEPTUNE_MCTS_STATES.map(snapshot),
};

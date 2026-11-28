// Case data extracted from the embedded archive in uranus.html.
export const uranusCase = {
  "format": "xiangli-casebook/1",
  "title": "天王星黄经2.4角秒偏差",
  "index": 5,
  "states": [
    {
      "parent": null,
      "title": "明确问题与已知条件",
      "graph": {
        "title": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "status": "研究起点 · 待提出解释",
        "nodes": [
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "label": "计入海王星等已知行星的引力后，天王…",
            "lane": 2,
            "col": 1,
            "order": 0,
            "kind": "observation",
            "accent": true,
            "detail": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
            "scientificId": "study:question"
          }
        ],
        "edges": []
      },
      "assessment": "尚未提供独立观测资料。",
      "build": {
        "question": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "known": "",
        "hypothesis": "",
        "criterion": ""
      },
      "id": "S0",
      "predicates": [
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "label": "计入海王星等已知行星的引力后，天王…",
          "kind": "fact",
          "code": "target('计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。').",
          "changed": true
        }
      ],
      "created": 1795795845999,
      "delta": "新增 1 个节点"
    },
    {
      "parent": "S0",
      "title": "检验「未知行星摄动」",
      "graph": {
        "title": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "status": "已提出假说 · 等待检验",
        "nodes": [
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "label": "天王星黄经2.4角秒偏差",
            "lane": 2,
            "col": 1,
            "order": 0,
            "kind": "observation",
            "accent": true,
            "detail": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
            "scientificId": "study:question"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "label": "未知行星摄动",
            "lane": 1,
            "col": 0,
            "order": 1,
            "kind": "hypothesis",
            "accent": true,
            "detail": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
            "scientificId": "study:hypothesis"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "label": "本轮检验方法",
            "lane": 2,
            "col": 1,
            "order": 2,
            "kind": "method",
            "accent": true,
            "detail": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "scientificId": "study:criterion"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1",
            "label": "海王星质量误差",
            "lane": 1,
            "col": 0,
            "order": 3,
            "kind": "hypothesis",
            "accent": false,
            "detail": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。\n检验方法：基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "scientificId": "study:alternative:1"
          }
        ],
        "edges": [
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "context",
            "label": "另一种可能"
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "inference",
            "label": "尝试解释",
            "accent": true
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "type": "context",
            "label": "待检验",
            "accent": true
          }
        ]
      },
      "assessment": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。\n\n检验方式：基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
      "build": {
        "question": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "known": "",
        "hypothesis": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
        "criterion": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
        "targetLabel": "天王星黄经2.4角秒偏差",
        "routes": [
          {
            "label": "未知行星摄动",
            "hypothesis": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
            "criterion": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "need": "与观测时刻配对的黄经残差序列、候选行星轨道与质量约束"
          },
          {
            "label": "海王星质量误差",
            "hypothesis": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
            "criterion": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "need": "残差随海王星质量参数变化的敏感性数据"
          }
        ],
        "choice": 0,
        "edited": {},
        "draftId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e",
        "parent": null,
        "knownKey": "[null,\"计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。\",\"\"]",
        "knownState": "S0"
      },
      "focusNodeIds": [
        "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis"
      ],
      "id": "S1",
      "predicates": [
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "label": "天王星黄经2.4角秒偏差",
          "kind": "fact",
          "code": "target('计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
          "label": "未知行星摄动",
          "kind": "fact",
          "code": "hypothesis('海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。').",
          "changed": true
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
          "label": "本轮检验方法",
          "kind": "fact",
          "code": "criterion('基线：仅含太阳、已知行星引力的摄动模型 候选：在基线模型中加入一颗未知行星的摄动项 比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。').",
          "changed": true
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1",
          "label": "海王星质量误差",
          "kind": "fact",
          "code": "research_node('2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1', 'hypothesis', '已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。 检验方法：基线：采用现行海王星质量与轨道的摄动模型 候选：调整海王星质量参数后重算的摄动模型 用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。').",
          "changed": true
        }
      ],
      "created": 1795795848600,
      "delta": "新增 3 个节点"
    },
    {
      "parent": "S1",
      "title": "天王星黄经2.4角秒残差与未知外行星摄动假说的检验设计",
      "graph": {
        "title": "天王星黄经2.4角秒残差与未知外行星摄动假说的检验设计",
        "status": "待观测检验",
        "nodes": [
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "label": "天王星黄经2.4角秒偏差",
            "lane": 2,
            "col": 1,
            "order": 0,
            "kind": "observation",
            "accent": true,
            "detail": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
            "scientificId": "study:question"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "label": "未知行星摄动",
            "lane": 1,
            "col": 0,
            "order": 1,
            "kind": "hypothesis",
            "accent": true,
            "detail": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
            "scientificId": "study:hypothesis"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "label": "本轮检验方法",
            "lane": 2,
            "col": 1,
            "order": 2,
            "kind": "method",
            "accent": true,
            "detail": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "scientificId": "study:criterion"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1",
            "label": "海王星质量误差",
            "lane": 1,
            "col": 0,
            "order": 3,
            "kind": "hypothesis",
            "accent": false,
            "detail": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。\n检验方法：基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "scientificId": "study:alternative:1"
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
            "label": "仅已知行星摄动",
            "kind": "method",
            "lane": 0,
            "detail": "推演建议，待独立核验。以太阳和已知行星引力构成的摄动模型给出天王星预报黄经，作为对照残差序列。",
            "formula": "resid_base(t) = O(t) - C_known(t)",
            "scientificId": "investigation:baseline",
            "col": 1,
            "order": 0,
            "accent": false
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
            "label": "加入候选行星后残差下降",
            "kind": "hypothesis",
            "lane": 1,
            "detail": "推演建议，待独立核验。若未知外行星假说成立，加入其摄动项后残差幅值应明显小于基线残差，且残余周期性相位与候选行星位置关系一致。",
            "formula": "amp(resid_cand) < amp(resid_base), phase(resid_cand) ~ 0",
            "scientificId": "investigation:prediction",
            "col": 1,
            "order": 1,
            "accent": true
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2",
            "label": "待取得配对黄经残差",
            "kind": "observation",
            "lane": 2,
            "detail": "推演建议，待独立核验。需取得与观测时刻t配对的天王星观测黄经O(t)及基线预报C_known(t)，单位角秒，覆盖至少一个候选周期；并需给出候选行星轨道半长轴、偏心率和质量的允许区间。",
            "formula": "resid(t) = O(t) - C_known(t), 单位 arcsec",
            "scientificId": "investigation:measurement",
            "col": 0,
            "order": 2,
            "accent": false
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3",
            "label": "牛顿引力摄动",
            "kind": "knowledge",
            "lane": 0,
            "detail": "推演建议，待独立核验。行星间引力相互作用使轨道要素随时间变化，黄经残差可由摄动理论展开为周期项叠加。",
            "formula": "r_ddot = -G(M_sun+m) r / |r|^3 + sum_i F_i",
            "scientificId": "investigation:law0",
            "col": 0,
            "order": 3,
            "accent": false
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4",
            "label": "最小二乘残差比较",
            "kind": "knowledge",
            "lane": 0,
            "detail": "推演建议，待独立核验。用同一观测序列分别拟合基线与候选模型的残差，比较幅值与相位，作为模型取舍的统计依据。",
            "formula": "chi2 = sum_k (O_k - C_k)^2 / sigma_k^2",
            "scientificId": "investigation:law1",
            "col": 0,
            "order": 4,
            "accent": false
          }
        ],
        "edges": [
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "context",
            "label": "另一种可能"
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "inference",
            "label": "尝试解释",
            "accent": true
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "type": "context",
            "label": "待检验",
            "accent": true
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
            "to": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
            "type": "context",
            "label": "给出对照",
            "accent": false
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
            "type": "context",
            "label": "预言",
            "accent": true
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "type": "context",
            "label": "待比对",
            "accent": true
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "type": "context",
            "label": "需取得",
            "accent": true
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3",
            "to": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
            "type": "context",
            "label": "建模依据",
            "accent": false
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4",
            "to": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
            "type": "context",
            "label": "建模依据",
            "accent": false
          }
        ]
      },
      "assessment": "观测事实是：计入太阳与已知行星引力后，天王星黄经仍存在约2.4角秒、呈周期性的残差。该观测支持“已知引力源之外仍有未被建模的摄动”这一宽泛方向，但并不能单独确认“海王星外未知行星”这一具体解释；另一解释是已知海王星质量或轨道参数偏差导致摄动订正不足。要判定假说，需要与观测时刻配对的黄经残差序列，以及候选行星的轨道和质量约束，目前这些实测数据尚未取得，故本轮不给出可计算模型。\n\n待观测检验",
      "diagnosis": "待观测检验",
      "nextAction": "先收集与观测时刻配对的黄经残差序列，并用基线模型复算其幅值与相位，再据此约束候选行星的轨道与质量范围。",
      "build": {
        "question": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "known": "",
        "hypothesis": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
        "criterion": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
        "targetLabel": "天王星黄经2.4角秒偏差",
        "routes": [
          {
            "label": "未知行星摄动",
            "hypothesis": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
            "criterion": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "need": "与观测时刻配对的黄经残差序列、候选行星轨道与质量约束"
          },
          {
            "label": "海王星质量误差",
            "hypothesis": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
            "criterion": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "need": "残差随海王星质量参数变化的敏感性数据"
          }
        ],
        "choice": 0,
        "edited": {},
        "draftId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e",
        "parent": null,
        "knownKey": "[null,\"计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。\",\"\"]",
        "knownState": "S0"
      },
      "entryId": "1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf",
      "evaluationNamespace": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:",
      "overrides": {},
      "id": "S2",
      "predicates": [
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "label": "天王星黄经2.4角秒偏差",
          "kind": "fact",
          "code": "target('计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
          "label": "未知行星摄动",
          "kind": "fact",
          "code": "hypothesis('海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
          "label": "本轮检验方法",
          "kind": "fact",
          "code": "criterion('基线：仅含太阳、已知行星引力的摄动模型 候选：在基线模型中加入一颗未知行星的摄动项 比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1",
          "label": "海王星质量误差",
          "kind": "fact",
          "code": "research_node('2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:1', 'hypothesis', '已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。 检验方法：基线：采用现行海王星质量与轨道的摄动模型 候选：调整海王星质量参数后重算的摄动模型 用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。').",
          "changed": false
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
          "label": "仅已知行星摄动",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0', 'method', 'resid_base(t) = O(t) - C_known(t)').\nproposed_relation('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3', '建模依据', 'result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0').\nproposed_relation('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4', '建模依据', 'result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
          "label": "加入候选行星后残差下降",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1', 'hypothesis', 'amp(resid_cand) < amp(resid_base), phase(resid_cand) ~ 0').\nproposed_relation('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0', '给出对照', 'result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1').\nproposed_relation('2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis', '预言', 'result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2",
          "label": "待取得配对黄经残差",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2', 'observation', 'resid(t) = O(t) - C_known(t), 单位 arcsec').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3",
          "label": "牛顿引力摄动",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3', 'knowledge', 'r_ddot = -G(M_sun+m) r / |r|^3 + sum_i F_i').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4",
          "label": "最小二乘残差比较",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4', 'knowledge', 'chi2 = sum_k (O_k - C_k)^2 / sigma_k^2').",
          "changed": true
        }
      ],
      "created": 1795795859767,
      "delta": "新增 5 个节点"
    },
    {
      "parent": "S0",
      "title": "检验「海王星质量误差」",
      "graph": {
        "title": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "status": "已提出假说 · 等待检验",
        "nodes": [
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "label": "天王星黄经2.4角秒偏差",
            "lane": 2,
            "col": 1,
            "order": 0,
            "kind": "observation",
            "accent": true,
            "detail": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
            "scientificId": "study:question"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "label": "海王星质量误差",
            "lane": 1,
            "col": 0,
            "order": 1,
            "kind": "hypothesis",
            "accent": true,
            "detail": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
            "scientificId": "study:hypothesis"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "label": "本轮检验方法",
            "lane": 2,
            "col": 1,
            "order": 2,
            "kind": "method",
            "accent": true,
            "detail": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "scientificId": "study:criterion"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0",
            "label": "未知行星摄动",
            "lane": 1,
            "col": 0,
            "order": 3,
            "kind": "hypothesis",
            "accent": false,
            "detail": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。\n检验方法：基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "scientificId": "study:alternative:0"
          }
        ],
        "edges": [
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "context",
            "label": "另一种可能"
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "inference",
            "label": "尝试解释",
            "accent": true
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "type": "context",
            "label": "待检验",
            "accent": true
          }
        ]
      },
      "assessment": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。\n\n检验方式：基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
      "build": {
        "question": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "known": "",
        "hypothesis": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
        "criterion": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
        "targetLabel": "天王星黄经2.4角秒偏差",
        "routes": [
          {
            "label": "未知行星摄动",
            "hypothesis": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
            "criterion": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "need": "与观测时刻配对的黄经残差序列、候选行星轨道与质量约束"
          },
          {
            "label": "海王星质量误差",
            "hypothesis": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
            "criterion": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "need": "残差随海王星质量参数变化的敏感性数据"
          }
        ],
        "choice": 1,
        "edited": {},
        "draftId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e",
        "parent": null,
        "knownKey": "[null,\"计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。\",\"\"]",
        "knownState": "S0"
      },
      "focusNodeIds": [
        "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis"
      ],
      "id": "S3",
      "predicates": [
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "label": "天王星黄经2.4角秒偏差",
          "kind": "fact",
          "code": "target('计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
          "label": "海王星质量误差",
          "kind": "fact",
          "code": "hypothesis('已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。').",
          "changed": true
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
          "label": "本轮检验方法",
          "kind": "fact",
          "code": "criterion('基线：采用现行海王星质量与轨道的摄动模型 候选：调整海王星质量参数后重算的摄动模型 用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。').",
          "changed": true
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0",
          "label": "未知行星摄动",
          "kind": "fact",
          "code": "research_node('2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0', 'hypothesis', '海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。 检验方法：基线：仅含太阳、已知行星引力的摄动模型 候选：在基线模型中加入一颗未知行星的摄动项 比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。').",
          "changed": true
        }
      ],
      "created": 1795795867159,
      "delta": "新增 3 个节点"
    },
    {
      "parent": "S3",
      "title": "海王星质量参数偏差解释天王星2.4角秒残差的检验设计",
      "graph": {
        "title": "海王星质量参数偏差解释天王星2.4角秒残差的检验设计",
        "status": "待观测检验",
        "nodes": [
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "label": "天王星黄经2.4角秒偏差",
            "lane": 2,
            "col": 1,
            "order": 0,
            "kind": "observation",
            "accent": true,
            "detail": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
            "scientificId": "study:question"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "label": "海王星质量误差",
            "lane": 1,
            "col": 0,
            "order": 1,
            "kind": "hypothesis",
            "accent": true,
            "detail": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
            "scientificId": "study:hypothesis"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "label": "本轮检验方法",
            "lane": 2,
            "col": 1,
            "order": 2,
            "kind": "method",
            "accent": true,
            "detail": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "scientificId": "study:criterion"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0",
            "label": "未知行星摄动",
            "lane": 1,
            "col": 0,
            "order": 3,
            "kind": "hypothesis",
            "accent": false,
            "detail": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。\n检验方法：基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "scientificId": "study:alternative:0"
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
            "label": "现行海王星参数摄动",
            "kind": "method",
            "lane": 0,
            "detail": "推演建议，待独立核验。采用现行海王星质量与轨道参数的摄动模型给出天王星预报黄经，作为对照残差序列。",
            "formula": "resid_base(t) = O(t) - C(m_N0, a_N0, e_N0; t)",
            "scientificId": "investigation:baseline",
            "col": 1,
            "order": 0,
            "accent": false
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
            "label": "调整质量后残差显著减小",
            "kind": "hypothesis",
            "lane": 1,
            "detail": "推演建议，待独立核验。若参数偏差假说成立，在质量允许区间内应存在某取值使残差幅值明显小于基线残差，且残余周期性相位被解释；残差对质量的敏感性应与观测残差幅值同量级。",
            "formula": "exist m_N: amp(resid(m_N)) << amp(resid_base), |S| ~ amp(resid_base)/Delta m_N",
            "scientificId": "investigation:prediction",
            "col": 1,
            "order": 1,
            "accent": true
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2",
            "label": "待取得配对残差与质量扫描",
            "kind": "observation",
            "lane": 2,
            "detail": "推演建议，待独立核验。需取得与观测时刻t配对的天王星观测黄经O(t)与基线预报C(t)，单位角秒，覆盖至少一个残差周期；并需给出海王星质量与轨道参数的允许区间及重算预报的质量扫描结果。",
            "formula": "resid(t)=O(t)-C(t) arcsec; m_N in [m_min, m_max]",
            "scientificId": "investigation:measurement",
            "col": 0,
            "order": 2,
            "accent": false
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3",
            "label": "牛顿引力摄动",
            "kind": "knowledge",
            "lane": 0,
            "detail": "推演建议，待独立核验。行星间引力使轨道要素随时间变化，海王星对天王星的摄动强度与其质量成正比，黄经残差可展开为周期项叠加。",
            "formula": "r_ddot = -G(M_sun+m) r / |r|^3 + sum_i F_i, F_i ∝ m_i",
            "scientificId": "investigation:law0",
            "col": 0,
            "order": 3,
            "accent": false
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4",
            "label": "质量敏感性分析",
            "kind": "knowledge",
            "lane": 0,
            "detail": "推演建议，待独立核验。在参数允许区间内改变海王星质量，重算预报并统计残差幅值，用残差对质量的导数判断可解释性。",
            "formula": "S = d amp(resid) / d m_N",
            "scientificId": "investigation:law1",
            "col": 0,
            "order": 4,
            "accent": false
          }
        ],
        "edges": [
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "context",
            "label": "另一种可能"
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "inference",
            "label": "尝试解释",
            "accent": true
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "type": "context",
            "label": "待检验",
            "accent": true
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
            "to": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
            "type": "context",
            "label": "给出对照",
            "accent": false
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
            "to": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
            "type": "context",
            "label": "预言",
            "accent": true
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "type": "context",
            "label": "待比对",
            "accent": true
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
            "type": "context",
            "label": "需取得",
            "accent": true
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3",
            "to": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
            "type": "context",
            "label": "建模依据",
            "accent": false
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4",
            "to": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
            "type": "context",
            "label": "建模依据",
            "accent": false
          }
        ]
      },
      "assessment": "观测事实是：计入太阳与已知行星（含海王星）引力后，天王星黄经仍存在约2.4角秒的周期性残差。本假说将其归因于海王星质量（或轨道）参数取值偏差，使摄动订正不足。该解释与“海王星外未知行星”解释在现象上相容，但可通过残差对海王星质量的敏感性来区分：若按观测拟合得到的质量调整值能使残差显著减小且相位被解释，则支持参数偏差解释；若残差幅值对质量取值不敏感，则削弱。本轮缺少与观测时刻配对的黄经残差序列及质量扫描所需的实测数据，故不给出数值模型，不以示例参数代替测量。\n\n待观测检验",
      "diagnosis": "待观测检验",
      "nextAction": "先收集配对黄经残差序列，并在海王星质量允许区间内做质量扫描重算预报，绘制残差幅值随质量的敏感性曲线。",
      "build": {
        "question": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "known": "",
        "hypothesis": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
        "criterion": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
        "targetLabel": "天王星黄经2.4角秒偏差",
        "routes": [
          {
            "label": "未知行星摄动",
            "hypothesis": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
            "criterion": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "need": "与观测时刻配对的黄经残差序列、候选行星轨道与质量约束"
          },
          {
            "label": "海王星质量误差",
            "hypothesis": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
            "criterion": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "need": "残差随海王星质量参数变化的敏感性数据"
          }
        ],
        "choice": 1,
        "edited": {},
        "draftId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e",
        "parent": null,
        "knownKey": "[null,\"计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。\",\"\"]",
        "knownState": "S0"
      },
      "entryId": "92bc5ae3-75e9-4073-b394-22b5e4ba8ef3",
      "evaluationNamespace": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:",
      "overrides": {},
      "id": "S4",
      "predicates": [
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "label": "天王星黄经2.4角秒偏差",
          "kind": "fact",
          "code": "target('计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis",
          "label": "海王星质量误差",
          "kind": "fact",
          "code": "hypothesis('已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion",
          "label": "本轮检验方法",
          "kind": "fact",
          "code": "criterion('基线：采用现行海王星质量与轨道的摄动模型 候选：调整海王星质量参数后重算的摄动模型 用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0",
          "label": "未知行星摄动",
          "kind": "fact",
          "code": "research_node('2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:alternative:0', 'hypothesis', '海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。 检验方法：基线：仅含太阳、已知行星引力的摄动模型 候选：在基线模型中加入一颗未知行星的摄动项 比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。').",
          "changed": false
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
          "label": "现行海王星参数摄动",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0', 'method', 'resid_base(t) = O(t) - C(m_N0, a_N0, e_N0; t)').\nproposed_relation('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3', '建模依据', 'result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0').\nproposed_relation('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4', '建模依据', 'result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0').",
          "changed": true
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
          "label": "调整质量后残差显著减小",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1', 'hypothesis', 'exist m_N: amp(resid(m_N)) << amp(resid_base), |S| ~ amp(resid_base)/Delta m_N').\nproposed_relation('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0', '给出对照', 'result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1').\nproposed_relation('2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis', '预言', 'result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1').",
          "changed": true
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2",
          "label": "待取得配对残差与质量扫描",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2', 'observation', 'resid(t)=O(t)-C(t) arcsec; m_N in [m_min, m_max]').",
          "changed": true
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3",
          "label": "牛顿引力摄动",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3', 'knowledge', 'r_ddot = -G(M_sun+m) r / |r|^3 + sum_i F_i, F_i ∝ m_i').",
          "changed": true
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4",
          "label": "质量敏感性分析",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4', 'knowledge', 'S = d amp(resid) / d m_N').",
          "changed": true
        }
      ],
      "created": 1795795875870,
      "delta": "新增 5 个节点"
    },
    {
      "parent": "S4",
      "compared": [
        "S2",
        "S4"
      ],
      "title": "两种解释的对照图",
      "graph": {
        "title": "天王星黄经2.4角秒偏差",
        "nodes": [
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "label": "天王星黄经2.4角秒偏差",
            "lane": 2,
            "col": 1,
            "order": 0,
            "kind": "observation",
            "accent": true,
            "detail": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
            "scientificId": "study:question"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-0",
            "label": "未知行星摄动",
            "lane": 1,
            "col": 0,
            "order": 1,
            "kind": "hypothesis",
            "accent": true,
            "detail": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。\n检验方法：基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "scientificId": "study:hypothesis"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-0",
            "label": "未知行星摄动检验",
            "lane": 2,
            "col": 1,
            "order": 2,
            "kind": "method",
            "accent": true,
            "detail": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "scientificId": "study:criterion"
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
            "label": "仅已知行星摄动",
            "kind": "method",
            "lane": 0,
            "detail": "推演建议，待独立核验。以太阳和已知行星引力构成的摄动模型给出天王星预报黄经，作为对照残差序列。",
            "formula": "resid_base(t) = O(t) - C_known(t)",
            "scientificId": "investigation:baseline",
            "col": 1,
            "order": 0,
            "accent": false
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
            "label": "加入候选行星后残差下降",
            "kind": "hypothesis",
            "lane": 1,
            "detail": "推演建议，待独立核验。若未知外行星假说成立，加入其摄动项后残差幅值应明显小于基线残差，且残余周期性相位与候选行星位置关系一致。",
            "formula": "amp(resid_cand) < amp(resid_base), phase(resid_cand) ~ 0",
            "scientificId": "investigation:prediction",
            "col": 1,
            "order": 1,
            "accent": true
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2",
            "label": "待取得配对黄经残差",
            "kind": "observation",
            "lane": 2,
            "detail": "推演建议，待独立核验。需取得与观测时刻t配对的天王星观测黄经O(t)及基线预报C_known(t)，单位角秒，覆盖至少一个候选周期；并需给出候选行星轨道半长轴、偏心率和质量的允许区间。",
            "formula": "resid(t) = O(t) - C_known(t), 单位 arcsec",
            "scientificId": "investigation:measurement",
            "col": 0,
            "order": 2,
            "accent": false
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3",
            "label": "牛顿引力摄动",
            "kind": "knowledge",
            "lane": 0,
            "detail": "推演建议，待独立核验。行星间引力相互作用使轨道要素随时间变化，黄经残差可由摄动理论展开为周期项叠加。",
            "formula": "r_ddot = -G(M_sun+m) r / |r|^3 + sum_i F_i",
            "scientificId": "investigation:law0",
            "col": 0,
            "order": 3,
            "accent": false
          },
          {
            "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4",
            "label": "最小二乘残差比较",
            "kind": "knowledge",
            "lane": 0,
            "detail": "推演建议，待独立核验。用同一观测序列分别拟合基线与候选模型的残差，比较幅值与相位，作为模型取舍的统计依据。",
            "formula": "chi2 = sum_k (O_k - C_k)^2 / sigma_k^2",
            "scientificId": "investigation:law1",
            "col": 0,
            "order": 4,
            "accent": false
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-1",
            "label": "海王星质量误差",
            "lane": 1,
            "col": 0,
            "order": 1,
            "kind": "hypothesis",
            "accent": true,
            "detail": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。\n检验方法：基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "scientificId": "study:hypothesis"
          },
          {
            "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-1",
            "label": "海王星质量误差检验",
            "lane": 2,
            "col": 1,
            "order": 2,
            "kind": "method",
            "accent": true,
            "detail": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "scientificId": "study:criterion"
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
            "label": "现行海王星参数摄动",
            "kind": "method",
            "lane": 0,
            "detail": "推演建议，待独立核验。采用现行海王星质量与轨道参数的摄动模型给出天王星预报黄经，作为对照残差序列。",
            "formula": "resid_base(t) = O(t) - C(m_N0, a_N0, e_N0; t)",
            "scientificId": "investigation:baseline",
            "col": 1,
            "order": 0,
            "accent": false
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
            "label": "调整质量后残差显著减小",
            "kind": "hypothesis",
            "lane": 1,
            "detail": "推演建议，待独立核验。若参数偏差假说成立，在质量允许区间内应存在某取值使残差幅值明显小于基线残差，且残余周期性相位被解释；残差对质量的敏感性应与观测残差幅值同量级。",
            "formula": "exist m_N: amp(resid(m_N)) << amp(resid_base), |S| ~ amp(resid_base)/Delta m_N",
            "scientificId": "investigation:prediction",
            "col": 1,
            "order": 1,
            "accent": true
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2",
            "label": "待取得配对残差与质量扫描",
            "kind": "observation",
            "lane": 2,
            "detail": "推演建议，待独立核验。需取得与观测时刻t配对的天王星观测黄经O(t)与基线预报C(t)，单位角秒，覆盖至少一个残差周期；并需给出海王星质量与轨道参数的允许区间及重算预报的质量扫描结果。",
            "formula": "resid(t)=O(t)-C(t) arcsec; m_N in [m_min, m_max]",
            "scientificId": "investigation:measurement",
            "col": 0,
            "order": 2,
            "accent": false
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3",
            "label": "牛顿引力摄动",
            "kind": "knowledge",
            "lane": 0,
            "detail": "推演建议，待独立核验。行星间引力使轨道要素随时间变化，海王星对天王星的摄动强度与其质量成正比，黄经残差可展开为周期项叠加。",
            "formula": "r_ddot = -G(M_sun+m) r / |r|^3 + sum_i F_i, F_i ∝ m_i",
            "scientificId": "investigation:law0",
            "col": 0,
            "order": 3,
            "accent": false
          },
          {
            "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4",
            "label": "质量敏感性分析",
            "kind": "knowledge",
            "lane": 0,
            "detail": "推演建议，待独立核验。在参数允许区间内改变海王星质量，重算预报并统计残差幅值，用残差对质量的导数判断可解释性。",
            "formula": "S = d amp(resid) / d m_N",
            "scientificId": "investigation:law1",
            "col": 0,
            "order": 4,
            "accent": false
          }
        ],
        "edges": [
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-0",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "inference",
            "label": "尝试解释",
            "accent": true
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-0",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-0",
            "type": "context",
            "label": "待检验",
            "accent": true
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
            "to": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
            "type": "context",
            "label": "给出对照",
            "accent": false
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-0",
            "to": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
            "type": "context",
            "label": "预言",
            "accent": true
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-0",
            "type": "context",
            "label": "待比对",
            "accent": true
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-0",
            "type": "context",
            "label": "需取得",
            "accent": true
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3",
            "to": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
            "type": "context",
            "label": "建模依据",
            "accent": false
          },
          {
            "from": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4",
            "to": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
            "type": "context",
            "label": "建模依据",
            "accent": false
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-1",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
            "type": "inference",
            "label": "尝试解释",
            "accent": true
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-1",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-1",
            "type": "context",
            "label": "待检验",
            "accent": true
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
            "to": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
            "type": "context",
            "label": "给出对照",
            "accent": false
          },
          {
            "from": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-1",
            "to": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
            "type": "context",
            "label": "预言",
            "accent": true
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-1",
            "type": "context",
            "label": "待比对",
            "accent": true
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2",
            "to": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-1",
            "type": "context",
            "label": "需取得",
            "accent": true
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3",
            "to": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
            "type": "context",
            "label": "建模依据",
            "accent": false
          },
          {
            "from": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4",
            "to": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
            "type": "context",
            "label": "建模依据",
            "accent": false
          }
        ],
        "status": "两种解释 · 待观测检验"
      },
      "build": {
        "question": "计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。",
        "known": "",
        "hypothesis": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
        "criterion": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
        "targetLabel": "天王星黄经2.4角秒偏差",
        "routes": [
          {
            "label": "未知行星摄动",
            "hypothesis": "海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。",
            "criterion": "基线：仅含太阳、已知行星引力的摄动模型\n候选：在基线模型中加入一颗未知行星的摄动项\n比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。",
            "need": "与观测时刻配对的黄经残差序列、候选行星轨道与质量约束"
          },
          {
            "label": "海王星质量误差",
            "hypothesis": "已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。",
            "criterion": "基线：采用现行海王星质量与轨道的摄动模型\n候选：调整海王星质量参数后重算的摄动模型\n用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。",
            "need": "残差随海王星质量参数变化的敏感性数据"
          }
        ],
        "choice": 1,
        "edited": {},
        "draftId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e",
        "parent": null,
        "knownKey": "[null,\"计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。\",\"\"]",
        "knownState": "S0"
      },
      "assessment": "同一现象有两条候选解释：「未知行星摄动」与「海王星质量误差」。分别点击假说节点，可以查看预测与检验方法。",
      "rationale": "S2 · 未知行星摄动：观测事实是：计入太阳与已知行星引力后，天王星黄经仍存在约2.4角秒、呈周期性的残差。该观测支持“已知引力源之外仍有未被建模的摄动”这一宽泛方向，但并不能单独确认“海王星外未知行星”这一具体解释；另一解释是已知海王星质量或轨道参数偏差导致摄动订正不足。要判定假说，需要与观测时刻配对的黄经残差序列，以及候选行星的轨道和质量约束，目前这些实测数据尚未取得，故本轮不给出可计算模型。\n\n待观测检验\n\nS4 · 海王星质量误差：观测事实是：计入太阳与已知行星（含海王星）引力后，天王星黄经仍存在约2.4角秒的周期性残差。本假说将其归因于海王星质量（或轨道）参数取值偏差，使摄动订正不足。该解释与“海王星外未知行星”解释在现象上相容，但可通过残差对海王星质量的敏感性来区分：若按观测拟合得到的质量调整值能使残差显著减小且相位被解释，则支持参数偏差解释；若残差幅值对质量取值不敏感，则削弱。本轮缺少与观测时刻配对的黄经残差序列及质量扫描所需的实测数据，故不给出数值模型，不以示例参数代替测量。\n\n待观测检验",
      "nextAction": "与观测时刻配对的黄经残差序列、候选行星轨道与质量约束；残差随海王星质量参数变化的敏感性数据",
      "diagnosis": "两种解释 · 待观测检验",
      "id": "S5",
      "predicates": [
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:question",
          "label": "天王星黄经2.4角秒偏差",
          "kind": "fact",
          "code": "target('计入海王星等已知行星的引力后，天王星的观测黄经与星历预报之间仍有约 2.4 角秒的周期性偏差。').",
          "changed": false
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-0",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-0",
          "label": "未知行星摄动",
          "kind": "fact",
          "code": "hypothesis('海王星外存在质量未知的行星，其周期摄动使天王星黄经偏离仅计已知行星的预报。 检验方法：基线：仅含太阳、已知行星引力的摄动模型 候选：在基线模型中加入一颗未知行星的摄动项 比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。').",
          "changed": true
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-0",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-0",
          "label": "未知行星摄动检验",
          "kind": "fact",
          "code": "criterion('基线：仅含太阳、已知行星引力的摄动模型 候选：在基线模型中加入一颗未知行星的摄动项 比较加入候选行星后的残差序列与仅含已知行星的残差序列：若偏差幅值明显减小且相位被解释则支持，若残差幅值或相位不变则削弱。').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0",
          "label": "仅已知行星摄动",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0', 'method', 'resid_base(t) = O(t) - C_known(t)').\nproposed_relation('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3', '建模依据', 'result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0').\nproposed_relation('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4', '建模依据', 'result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1",
          "label": "加入候选行星后残差下降",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1', 'hypothesis', 'amp(resid_cand) < amp(resid_base), phase(resid_cand) ~ 0').\nproposed_relation('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m0', '给出对照', 'result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1').\nproposed_relation('2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-0', '预言', 'result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m1').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2",
          "label": "待取得配对黄经残差",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m2', 'observation', 'resid(t) = O(t) - C_known(t), 单位 arcsec').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3",
          "label": "牛顿引力摄动",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m3', 'knowledge', 'r_ddot = -G(M_sun+m) r / |r|^3 + sum_i F_i').",
          "changed": true
        },
        {
          "id": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4",
          "nodeId": "result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4",
          "label": "最小二乘残差比较",
          "kind": "fact",
          "code": "research_node('result:1c6db22c-3411-4f1d-a0f3-ae19fae1b4bf:m4', 'knowledge', 'chi2 = sum_k (O_k - C_k)^2 / sigma_k^2').",
          "changed": true
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-1",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-1",
          "label": "海王星质量误差",
          "kind": "fact",
          "code": "hypothesis('已知海王星质量或轨道参数偏差，使计入后的摄动订正不足，留下周期性黄经残差。 检验方法：基线：采用现行海王星质量与轨道的摄动模型 候选：调整海王星质量参数后重算的摄动模型 用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。').",
          "changed": true
        },
        {
          "id": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-1",
          "nodeId": "2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:criterion-1",
          "label": "海王星质量误差检验",
          "kind": "fact",
          "code": "criterion('基线：采用现行海王星质量与轨道的摄动模型 候选：调整海王星质量参数后重算的摄动模型 用不同海王星质量取值重算预报：若将质量调到某值后残差显著减小则支持，若残差对质量变化不敏感则削弱。').",
          "changed": true
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0",
          "label": "现行海王星参数摄动",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0', 'method', 'resid_base(t) = O(t) - C(m_N0, a_N0, e_N0; t)').\nproposed_relation('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3', '建模依据', 'result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0').\nproposed_relation('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4', '建模依据', 'result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0').",
          "changed": false
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1",
          "label": "调整质量后残差显著减小",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1', 'hypothesis', 'exist m_N: amp(resid(m_N)) << amp(resid_base), |S| ~ amp(resid_base)/Delta m_N').\nproposed_relation('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m0', '给出对照', 'result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1').\nproposed_relation('2f1689e6-73d2-4a14-90d5-4b3f6152460e:study:hypothesis-1', '预言', 'result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m1').",
          "changed": true
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2",
          "label": "待取得配对残差与质量扫描",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m2', 'observation', 'resid(t)=O(t)-C(t) arcsec; m_N in [m_min, m_max]').",
          "changed": false
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3",
          "label": "牛顿引力摄动",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m3', 'knowledge', 'r_ddot = -G(M_sun+m) r / |r|^3 + sum_i F_i, F_i ∝ m_i').",
          "changed": false
        },
        {
          "id": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4",
          "nodeId": "result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4",
          "label": "质量敏感性分析",
          "kind": "fact",
          "code": "research_node('result:92bc5ae3-75e9-4073-b394-22b5e4ba8ef3:m4', 'knowledge', 'S = d amp(resid) / d m_N').",
          "changed": false
        }
      ],
      "created": 1795795875870,
      "delta": "新增 9 个节点，移除 3 个节点"
    }
  ]
};

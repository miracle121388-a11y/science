export const examples = [
  {
    id: 'pendulum', category: '经典力学', title: '小角单摆的周期与能量',
    description: '积分摆角与角速度，对照解析轨迹，检查振幅和机械能。',
    prompt: '构建小角单摆模型。设摆长 1 m、初始偏角 0.1 rad、初始角速度为零，求周期，并在 8 s 内比较摆角的数值解和解析解，检验机械能守恒。',
    model: {
      title: '小角单摆的周期与能量',
      assumptions: ['质点由轻质不可伸长的摆线悬挂，支点固定，忽略阻尼。','采用小角近似 sin(θ) ≈ θ，弹性势能形式的二次项只在该近似下成立。','摆角以向右偏离竖直向下为正。'],
      parameters: [
        {id:'L', label:'摆长', value:1, min:0.2, max:3, unit:'m'},
        {id:'g', label:'重力加速度', value:9.81, min:1, max:20, unit:'m/s^2'},
        {id:'m', label:'摆锤质量', value:0.2, min:0.01, max:2, unit:'kg'},
        {id:'theta0', label:'初始摆角', value:0.1, min:0.01, max:0.2, unit:'rad'}
      ],
      axis: {id:'t', label:'时间', unit:'s', start:0, end:8, steps:800},
      states: [
        {id:'theta', label:'摆角', unit:'rad', initial:'theta0', derivative:'omega'},
        {id:'omega', label:'角速度', unit:'rad/s', initial:'0', derivative:'-g/L*theta'}
      ],
      outputs: [
        {id:'thetaExact', label:'解析摆角', unit:'rad', expression:'theta0*cos(sqrt(g/L)*t)'},
        {id:'period', label:'周期', unit:'s', expression:'2*pi*sqrt(L/g)'},
        {id:'energy', label:'近似机械能', unit:'J', expression:'m*(L*omega)^2/2 + m*g*L*theta^2/2'}
      ],
      checks: [
        {label:'积分轨迹与解析解吻合', left:'theta', right:'thetaExact', op:'==', at:'all', atol:2e-5, rtol:2e-5},
        {label:'机械能与初始势能相符', left:'energy', right:'m*g*L*theta0^2/2', op:'==', at:'all', atol:1e-8, rtol:2e-5},
        {label:'摆角绝对值未超过初始振幅', left:'abs(theta)', right:'theta0', op:'<=', at:'all', atol:1e-7, rtol:1e-6}
      ]
    }
  },
  {
    id:'rc', category:'电路理论', title:'RC 电路的放电曲线',
    description:'从电荷守恒计算电容电压，检查时间常数和电阻耗散的能量。',
    prompt:'模拟一个 5 V 电容通过 2 kΩ 电阻放电的过程，电容为 100 μF。计算时间常数和剩余电压，检验电容储能与电阻累计耗能之和是否守恒。',
    model:{
      title:'RC 电路的放电曲线', assumptions:['电容和电阻均为理想元件，阻值与电容值保持恒定。','t=0 时断开电源并接入电阻，放电电流以流出电容正极为正。'],
      parameters:[
        {id:'R',label:'电阻',unit:'kOhm',value:2,min:1,max:5},
        {id:'C',label:'电容',unit:'uF',value:100,min:50,max:200},
        {id:'V0',label:'初始电压',unit:'V',value:5,min:1,max:12}
      ],
      axis:{id:'t',label:'时间',unit:'s',start:0,end:1,steps:250},
      states:[
        {id:'v',label:'电容电压',unit:'V',initial:'V0',derivative:'-v/(R*C)'},
        {id:'heat',label:'累计耗能',unit:'mJ',initial:'0',derivative:'v^2/R'}
      ],
      outputs:[
        {id:'vExact',label:'解析电压',unit:'V',expression:'V0*exp(-t/(R*C))'},
        {id:'current',label:'放电电流',unit:'mA',expression:'v/R'},
        {id:'tau',label:'时间常数',unit:'s',expression:'R*C'},
        {id:'stored',label:'电容储能',unit:'mJ',expression:'C*v^2/2'}
      ],
      checks:[
        {label:'电压符合指数衰减律',left:'v',right:'vExact',op:'==',at:'all',atol:2e-5,rtol:2e-5},
        {label:'储能与焦耳热之和守恒',left:'stored+heat',right:'C*V0^2/2',op:'==',at:'all',atol:1e-8,rtol:1e-5},
        {label:'电容电压始终为正',left:'v',right:'0',op:'>',at:'all',atol:0,rtol:0}
      ]
    }
  },
  {
    id:'gas',category:'热力学',title:'理想气体的等温膨胀',
    description:'扫描气体体积，计算压强和可逆膨胀功，对照玻意耳定律。',
    prompt:'在恒温 300 K 下，将 1 mol 理想气体从 5 L 可逆膨胀到 20 L。扫描体积并求压强及对外做功，用初末状态检查玻意耳定律和功的符号。',
    model:{
      title:'理想气体的等温膨胀',assumptions:['气体服从理想气体状态方程，封闭系统内物质的量恒定。','过程等温、准静态且可逆，以气体对外做功为正。'],
      parameters:[
        {id:'n',label:'物质的量',unit:'mol',value:1,min:0.1,max:3},
        {id:'T',label:'绝对温度',unit:'K',value:300,min:200,max:500},
        {id:'R',label:'气体常数',unit:'J/(mol*K)',value:8.314462618,min:8.314462618,max:8.314462618},
        {id:'V0',label:'起始体积',unit:'L',value:5,min:5,max:5}
      ],
      axis:{id:'V',label:'体积',unit:'L',start:5,end:20,steps:150},
      states:[],
      outputs:[
        {id:'P',label:'压强',unit:'kPa',expression:'n*R*T/V'},
        {id:'work',label:'气体对外做功',unit:'kJ',expression:'n*R*T*ln(V/V0)'},
        {id:'P0',label:'初始压强',unit:'kPa',expression:'n*R*T/V0'}
      ],
      checks:[
        {label:'压强与体积乘积在各采样点保持不变',left:'P*V',right:'P0*V0',op:'==',at:'all',atol:1e-8,rtol:1e-12},
        {label:'体积增至四倍后压强降至四分之一',left:'P',right:'P0/4',op:'==',at:'last',atol:1e-7,rtol:1e-12},
        {label:'起始状态膨胀功为零',left:'work',right:'0',op:'==',at:'first',atol:1e-8,rtol:0},
        {label:'膨胀过程中对外做功非负',left:'work',right:'0',op:'>=',at:'all',atol:1e-9,rtol:0}
      ]
    }
  }
];

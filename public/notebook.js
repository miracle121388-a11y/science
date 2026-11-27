function base64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

// Both the Python and HTML templates are trusted static code. Exported data is separately encoded.
const pythonSolver = String.raw`import ast, math, re
from functools import lru_cache

U = (0,)*7  # length, mass, time, current, temperature, amount, luminosity
def dimop(a,b,sign):
    return tuple(x+sign*y for x,y in zip(a,b))
def powdim(a,n):
    return tuple(x*n for x in a)
def dims_equal(a,b):
    return all(abs(x-y)<1e-9 for x,y in zip(a,b))
def require(cond,message):
    if not cond: raise ValueError(message)
def number(value):
    require(type(value) in (int,float) and math.isfinite(value), '需要有限实数')
    return float(value)

UNITS = {name:(1.,tuple(int(j==i) for j in range(7))) for i,name in enumerate(('m','kg','s','A','K','mol','cd'))}
UNITS.update({
    'rad':(1,U), 'deg':(math.pi/180,U), 'Hz':(1,(0,0,-1,0,0,0,0)),
    'N':(1,(1,1,-2,0,0,0,0)), 'Pa':(1,(-1,1,-2,0,0,0,0)),
    'J':(1,(2,1,-2,0,0,0,0)), 'W':(1,(2,1,-3,0,0,0,0)),
    'V':(1,(2,1,-3,-1,0,0,0)), 'Ohm':(1,(2,1,-3,-2,0,0,0)),
    'F':(1,(-2,-1,4,2,0,0,0)), 'C':(1,(0,0,1,1,0,0,0)), 'H':(1,(2,1,-2,-2,0,0,0)),
    'L':(.001,(3,0,0,0,0,0,0)), 'g':(.001,(0,1,0,0,0,0,0)),
    'h':(3600,(0,0,1,0,0,0,0)), 'min':(60,(0,0,1,0,0,0,0))})
UNITS['ohm']=UNITS['Ohm']
PREFIX={'G':1e9,'M':1e6,'k':1e3,'c':.01,'m':.001,'u':1e-6,'n':1e-9,'p':1e-12}

def tree(source):
    source=str(source).strip()
    require(0<len(source)<=400, '表达式长度无效')
    # Prefix identifier tokens so Python keywords are accepted as model identifiers.
    token=r'(?P<num>(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)|(?P<id>[A-Za-z_][A-Za-z_0-9]*)|(?P<op>\*\*|[+*/^,()\-]|\s+)'
    parts=[]; end=0
    for m in re.finditer(token,source):
        require(m.start()==end, '表达式含有不支持的字符')
        end=m.end(); raw=m.group()
        parts.append('v_'+raw if m.lastgroup=='id' else '**' if raw=='^' else raw)
    require(end==len(source),'表达式含有不支持的字符')
    return ast.parse(''.join(parts),mode='eval').body

def literal(n):
    if isinstance(n,ast.Constant): return number(n.value)
    if isinstance(n,ast.UnaryOp) and isinstance(n.op,(ast.UAdd,ast.USub)):
        v=literal(n.operand)
        return -v if v is not None and isinstance(n.op,ast.USub) else v
    return None

@lru_cache(maxsize=256)
def unit(text):
    def walk(n):
        if isinstance(n,ast.Constant) and n.value==1: return (1,U)
        if isinstance(n,ast.Name):
            k=n.id[2:]
            if k in UNITS: return UNITS[k]
            require(k[:1] in PREFIX and k[1:] in UNITS and k[1:] not in ('kg','min','deg','h'),'未知单位 '+k)
            s,d=UNITS[k[1:]]; return (s*PREFIX[k[0]],d)
        require(isinstance(n,ast.BinOp),'不合法的单位')
        a,d=walk(n.left)
        if isinstance(n.op,ast.Pow):
            e=literal(n.right); require(e is not None and e.is_integer() and abs(e)<=12,'单位指数无效')
            return a**e,powdim(d,e)
        require(isinstance(n.op,(ast.Mult,ast.Div)), '单位只接受乘、除或整数次幂')
        b,f=walk(n.right); sign=-1 if isinstance(n.op,ast.Div) else 1
        return a*b**sign,dimop(d,f,sign)
    return walk(tree(text.replace('µ','u').replace('μ','u').replace('Ω','Ohm').replace('·','*')))

FUNCTIONS={k:getattr(math,k) for k in ('sin','cos','tan','asin','acos','atan','sqrt','exp','log','log10')}
FUNCTIONS.update(abs=abs,ln=math.log,min=min,max=max)
def compatible(a,b):
    require(a[2] or b[2] or dims_equal(a[1],b[1]),'检验两侧或加减项量纲不相容')
    return b[1] if a[2] else a[1]
def expression(text,symbols,expected=None):
    def walk(n):
        if isinstance(n,ast.Constant):
            k=number(n.value); return (lambda env:k,U,k==0)
        if isinstance(n,ast.Name):
            k=n.id[2:]
            if k in ('pi','e'): return (lambda env:getattr(math,k),U,False)
            require(k in symbols,'未定义符号 '+k)
            return (lambda env:env[k],symbols[k],False)
        if isinstance(n,ast.UnaryOp):
            require(isinstance(n.op,(ast.UAdd,ast.USub)),'无效的一元运算')
            f,d,z=walk(n.operand); sign=-1 if isinstance(n.op,ast.USub) else 1
            return (lambda env:sign*f(env),d,z)
        if isinstance(n,ast.Call):
            require(isinstance(n.func,ast.Name) and not n.keywords,'无效的函数调用')
            k=n.func.id[2:]; require(k in FUNCTIONS,'不支持函数 '+k); args=[walk(v) for v in n.args]
            if k in ('min','max'):
                require(len(args)>=2,'需要至少两个参数')
                a=args[0]
                for b in args[1:]: a=(None,compatible(a,b),a[2] and b[2])
                d=a[1]
            else:
                require(len(args)==1,'需要单个参数'); d=args[0][1]
                if k=='sqrt': d=powdim(d,.5)
                elif k!='abs': require(dims_equal(d,U),'函数输入必须无量纲'); d=U
            return (lambda env:FUNCTIONS[k](*[a[0](env) for a in args]),d,False)
        require(isinstance(n,ast.BinOp),'不支持的语法')
        a,b=walk(n.left),walk(n.right); f,g=a[0],b[0]
        if isinstance(n.op,(ast.Add,ast.Sub)):
            s=-1 if isinstance(n.op,ast.Sub) else 1
            return (lambda env:f(env)+s*g(env),compatible(a,b),a[2] and b[2])
        if isinstance(n.op,ast.Mult): return (lambda env:f(env)*g(env),dimop(a[1],b[1],1),False)
        if isinstance(n.op,ast.Div): return (lambda env:f(env)/g(env),dimop(a[1],b[1],-1),False)
        require(isinstance(n.op,ast.Pow) and dims_equal(b[1],U),'指数应无量纲')
        e=literal(n.right); require(e is not None or dims_equal(a[1],U),'有量纲底数要求常数指数')
        return (lambda env:f(env)**g(env),U if e is None else powdim(a[1],e),False)
    fn,d,z=walk(tree(text))
    require(expected is None or z or dims_equal(d,expected),'声明量纲与表达式不一致：'+str(text))
    return (lambda env:number(fn(env)),d,z)

def simulate(model,overrides):
    axis=model['axis']; params=model.get('parameters',[]); states=model.get('states',[]); outputs=model.get('outputs',[])
    require(len(params)<=32 and len(states)<=16 and len(outputs)<=32 and bool(states or outputs),'模型规模或输出无效')
    env={}; dims={}; used=set()
    def declare(item):
        k=item['id']; require(re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{0,39}',k) and k not in used and k not in FUNCTIONS and k not in ('pi','e','constructor','prototype','toString','valueOf'),'无效或重复符号：'+k)
        used.add(k); return unit(item['unit'])
    for p in params:
        k=p['id']; scale,dims[k]=declare(p); default=number(p['value']); val=number(overrides.get(k,default))
        lo,hi=p.get('min',-math.inf),p.get('max',math.inf)
        require(lo<=val<=hi and lo<=default<=hi,'参数超出范围：'+k); env[k]=val*scale
    require(set(overrides)<=used,'提供了未知参数')
    aid=axis['id']; aScale,dims[aid]=declare(axis); steps=axis['steps']
    require(type(steps) in (float,int) and int(steps)==steps and 1<=steps<=2000,'步数无效'); steps=int(steps)
    start,end=number(axis['start']),number(axis['end']); require(end>start,'扫描区间无效')
    env[aid]=start*aScale
    sUnits=[declare(s) for s in states]
    y=[expression(s['initial'],dims,u[1])[0](env) for s,u in zip(states,sUnits)]
    dims.update({s['id']:u[1] for s,u in zip(states,sUnits)})
    rates=[expression(s['derivative'],dims,dimop(u[1],dims[aid],-1))[0] for s,u in zip(states,sUnits)]
    calculated=[]
    for o in outputs:
        scale,d=declare(o); fn=expression(o['expression'],dims,d)[0]; dims[o['id']]=d
        calculated.append((o['id'],scale,fn))
    grid=[end if i==steps else start+(end-start)*i/steps for i in range(steps+1)]
    def point_index(target):
        target=number(target); require(start<=target<=end,'指定检验点超出采样区间')
        rounding=4*math.ulp(1.0)*max(abs(start),abs(end))
        tolerance=min(rounding,(end-start)/steps*1e-9)
        hits=[i for i,v in enumerate(grid) if abs(v-target)<=tolerance]
        require(len(hits)==1,'指定检验点未命中唯一采样点，请调整采样网格')
        return hits[0]
    tests=[]
    for c in model.get('checks',[]):
        a,b=expression(c['left'],dims),expression(c['right'],dims); compatible(a,b)
        op=c.get('op','=='); at=c.get('at','all')
        require(op in ('==','<=','>=','<','>') and at in ('all','first','last','point'),'非法检验条件')
        require(at=='point' or 'x' not in c,'指定 x 时应使用 at="point"')
        index=point_index(c.get('x')) if at=='point' else 0 if at=='first' else steps if at=='last' else None
        atol,rtol=number(c.get('atol',1e-9)),number(c.get('rtol',1e-6)); require(min(atol,rtol)>=0,'容差不能为负')
        result={'label':c.get('label',str(c['left'])+' '+op+' '+str(c['right'])),'samples':0,'passed':True}
        if at=='point': result['point']={aid:grid[index],'unit':axis['unit']}
        tests.append((a[0],b[0],op,index,atol,rtol,result))
    def rhs(t,ys):
        env[aid]=t; env.update({s['id']:v for s,v in zip(states,ys)})
        return [fn(env) for fn in rates]
    h=(end-start)*aScale/steps; rows=[]
    for i,val in enumerate(grid):
        x=val*aScale
        env[aid]=x; row={aid:val}
        for s,u,v in zip(states,sUnits,y):
            env[s['id']]=number(v); row[s['id']]=number(v/u[0])
        for k,scale,fn in calculated:
            env[k]=fn(env); row[k]=number(env[k]/scale)
        rows.append(row)
        for f,g,op,index,atol,rtol,r in tests:
            if index is not None and i!=index: continue
            l,v=f(env),g(env); delta=l-v; tol=atol+rtol*max(abs(l),abs(v))
            ok={'==':abs(delta)<=tol,'<=':delta<=tol,'>=':delta>=-tol,'<':l<v,'>':l>v}[op]
            r['samples']+=1
            if not ok and r['passed']:
                r['passed']=False; r['counterexample']={'index':i,'x':val,'left':l,'right':v,'delta':delta,'差值（SI）':format(delta,'.6e')}
        if states and i<steps:
            def stage(rate,step): return [v+step*r for v,r in zip(y,rate)]
            k1=rhs(x,y); k2=rhs(x+h/2,stage(k1,h/2)); k3=rhs(x+h/2,stage(k2,h/2)); k4=rhs(x+h,stage(k3,h))
            y=[v+h*(a+2*b+2*c+d)/6 for v,a,b,c,d in zip(y,k1,k2,k3,k4)]
    return rows,[entry[-1] for entry in tests]
`;

const methodology = String.raw`from fractions import Fraction

def check_identity(left,right):
    # Canonical sparse polynomials. Keys store sorted variable factors.
    def merge(a,b,factor=1):
        p=dict(a)
        for k,v in b.items():
            p[k]=p.get(k,0)+factor*v
            if not p[k]: del p[k]
        return p
    def mul(a,b):
        require(len(a)*len(b)<=4000,'多项式展开超出预算'); p={}
        for k,x in a.items():
            for j,y in b.items():
                key=tuple(sorted(k+j)); require(len(key)<=48,'多项式次数超限')
                p[key]=p.get(key,0)+x*y
        return {k:v for k,v in p.items() if v}
    def polynomial(src):
        require(isinstance(src,str) and len(src)<=700,'多项式长度无效')
        tokens=re.findall(r'[A-Za-z][A-Za-z0-9_]*|\d+(?:\.\d+)?|[^\s]',src); i=0
        def take():
            nonlocal i
            require(i<len(tokens),'多项式不完整'); i+=1; return tokens[i-1]
        def peek(): return tokens[i] if i<len(tokens) else None
        def unary():
            if peek() in ('-','+'):
                sign=take(); p=unary(); return merge({},p,-1 if sign=='-' else 1)
            x=take()
            if x=='(':
                p=add(); require(take()==')','缺少括号')
            elif re.fullmatch('[A-Za-z][A-Za-z0-9_]*',x): p={(x,):Fraction(1)}
            else:
                require(re.fullmatch(r'\d+(?:\.\d+)?',x),'不支持的多项式项')
                k=Fraction(x); p={():k} if k else {}
            if peek()=='^':
                take(); n=take(); require(n.isdigit() and int(n)<=24,'幂次超限')
                v={():Fraction(1)}
                for _ in range(int(n)): v=mul(v,p)
                p=v
            return p
        def prod():
            p=unary()
            while peek() in ('*','/'):
                op=take(); b=unary()
                if op=='/':
                    require(set(b)=={()} and b[()]!=0,'只支持常数分母'); b={():Fraction(1)/b[()]}
                p=mul(p,b)
            return p
        def add():
            p=prod()
            while peek() in ('+','-'):
                op=take(); p=merge(p,prod(),1 if op=='+' else -1)
            return p
        p=add(); require(i==len(tokens),'无效多项式'); return p
    diff=merge(polynomial(left),polynomial(right),-1)
    return {'proved':not diff,'residual':{'*'.join(k) or '1':str(v) for k,v in diff.items()}}

def derive(program):
    arities={}
    def atom(text,ground=False):
        m=re.fullmatch(r'([A-Za-z_]\w*)\(\s*(\??[\w\u3400-\u9fff]+(?:\s*,\s*\??[\w\u3400-\u9fff]+)*)\s*\)',text.strip())
        require(m is not None,'谓词格式错误'); name=m.group(1); args=tuple(v.strip() for v in m.group(2).split(','))
        require(1<=len(args)<=8 and arities.setdefault(name,len(args))==len(args),'谓词元数不一致')
        require(not ground or not any(v.startswith('?') for v in args),'事实和查询需要闭合项')
        return name,args
    facts={atom(f,True) for f in program['facts']}; rules=[]
    for r in program['rules']:
        body=[atom(p) for p in r['if']]; head=atom(r['then'])
        require(1<=len(body)<=6 and all(not x.startswith('?') or any(x in a for _,a in body) for x in head[1]),'规则的变量未绑定')
        rules.append((body,head))
    qs=[(s,atom(s,True)) for s in program['queries']]; changed=True; visits=0
    while changed:
        changed=False
        for body,head in rules:
            matches=[{}]
            for pred,args in body:
                new=[]
                for binding in matches:
                    for name,values in facts:
                        visits+=1; require(visits<=200000,'逻辑推理超出预算')
                        if name!=pred: continue
                        row=dict(binding)
                        if all((row.setdefault(k,v)==v if k.startswith('?') else k==v) for k,v in zip(args,values)): new.append(row)
                matches=new
            for row in matches:
                f=(head[0],tuple(row.get(k,k) for k in head[1]))
                if f not in facts: facts.add(f); changed=True
                require(len(facts)<=2000,'派生事实超限')
    return [{'query':s,'derived':a in facts} for s,a in qs]`;

function lines(source) {
  return source
    .trim()
    .split('\n')
    .map((s, i, arr) => (i === arr.length - 1 ? s : s + '\n'));
}

export function notebook(result, overrides = {}) {
  const data = base64(JSON.stringify({result, overrides}));
  const cells = [];
  function cell(type, text) {
    const item = {
      cell_type: type,
      id: 'section-' + (cells.length + 1),
      metadata: {},
      source: lines(text),
    };
    if (type === 'code') Object.assign(item, {execution_count: null, outputs: []});
    cells.push(item);
  }
  cell(
    'markdown',
    '# 科学计算报告\n\n从上到下执行各单元。数值计算、量纲检查和规则检验使用 Python 标准库。可选图表使用 Matplotlib。',
  );
  cell(
    'code',
    `import base64, json\npayload = json.loads(base64.b64decode('${data}'))\nresult = payload['result']\nprint(result.get('title','科学计算报告'))\nprint(result.get('answer',''))\nfor item in result.get('limits') or []: print('适用边界：', item)\nfor item in result.get('evidence') or []: print('来源：', item)\nfor item in (result.get('model') or {}).get('assumptions') or []: print('模型假设：',item)`,
  );
  if (result.model) {
    cell(
      'markdown',
      '## 可执行模型\n\n参数值采用各自声明的单位，公式在 SI 制中计算。编辑下列 overrides 后重新运行后续单元。',
    );
    cell(
      'code',
      `model = result['model']\noverrides = dict(payload['overrides'])\nfor p in model.get('parameters',[]):\n    print(p['id'], p.get('label',p['id']), overrides.get(p['id'],p['value']), p['unit'])\n# 例如 overrides['L'] = 1.5 可改变包含摆长 L 的模型。`,
    );
    cell('code', pythonSolver);
    cell(
      'code',
      `rows, checks = simulate(model,overrides)\nprint('采样点数',len(rows))\nprint('首点',rows[0])\nprint('末点',rows[-1])\nfor item in checks: print('通过' if item['passed'] else '未通过',item)\nif not checks: print('模型没有声明采样检验。')`,
    );
    cell(
      'code',
      `try:\n    import matplotlib.pyplot as plt\nexcept ImportError:\n    print('当前环境没有 Matplotlib。全部计算数据位于 rows。')\nelse:\n    axis = model['axis']\n    fields = (model.get('states') or []) + (model.get('outputs') or [])\n    field = fields[0]  # 可替换为 fields 中的其他输出量。\n    plt.plot([r[axis['id']] for r in rows],[r[field['id']] for r in rows])\n    plt.xlabel(axis['id']+' ['+axis['unit']+']'); plt.ylabel(field['id']+' ['+field['unit']+']')\n    plt.grid(); plt.show()`,
    );
  }
  if (result.logic || result.algebra?.length) {
    cell('markdown', '## 符号检验\n\n对规则取有限正 Horn 闭包，对有理系数多项式比较精确系数。');
    if (!result.model)
      cell(
        'code',
        'import re\ndef require(cond,message):\n    if not cond: raise ValueError(message)',
      );
    cell('code', methodology);
    cell(
      'code',
      `if result.get('logic'):\n    print('逻辑程序',result['logic'])\n    logic_checks=derive(result['logic'])\n    for item in logic_checks: print(item)\nalgebra_checks=[]\nfor eq in result.get('algebra') or []:\n    item=check_identity(eq['left'],eq['right']); algebra_checks.append(item); print(eq.get('label','恒等式'),item)`,
    );
  }
  return {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {name: 'python3', display_name: 'Python 3', language: 'python'},
      language_info: {name: 'python'},
    },
    cells,
  };
}

function renderOffline(payload, evaluate, infer, identity) {
  const {result, overrides} = payload;
  const main = document.querySelector('main');
  function add(tag, parent, txt) {
    const el = document.createElement(tag);
    if (txt !== undefined) el.textContent = String(txt);
    parent.append(el);
    return el;
  }
  function section(title) {
    const sec = add('section', main);
    add('h2', sec, title);
    return sec;
  }
  document.title = result.title || '象理科学报告';
  add('h1', main, document.title);
  if (result.answer) add('p', main, result.answer);
  if (result.model) {
    const model = result.model,
      sec = section('可执行模型');
    for (const assumption of model.assumptions || []) add('p', sec, assumption);
    const forms = add('form', sec),
      fields = [];
    const controls = add('div', forms);
    controls.className = 'controls';
    for (const p of model.parameters || []) {
      const label = add('label', controls, (p.label || p.id) + ' · ' + p.unit);
      const field = add('input', label);
      field.type = 'number';
      field.step = 'any';
      field.required = true;
      field.value = overrides[p.id] ?? p.value;
      if (p.min !== undefined) field.min = String(p.min);
      if (p.max !== undefined) field.max = String(p.max);
      fields.push([p.id, field]);
    }
    add('button', forms, '重新计算').type = 'submit';
    const display = add('div', sec);
    const run = () => {
      display.replaceChildren();
      const values = Object.fromEntries(fields.map(([id, el]) => [id, el.valueAsNumber]));
      const r = evaluate(model, values);
      if (!r.ok) {
        add('p', display, r.errors.join('\n'));
        return;
      }
      add('h3', display, '计算曲线');
      const label = add('label', display, '纵轴变量'),
        choose = add('select', label);
      const [x, ...ys] = r.columns;
      for (const y of ys) {
        const opt = add('option', choose, y.label + ' · ' + y.unit);
        opt.value = y.id;
      }
      const chart = add('div', display);
      function draw() {
        chart.replaceChildren();
        const ns = 'http://www.w3.org/2000/svg',
          node = (tag, attrs, parent) => {
            const el = document.createElementNS(ns, tag);
            for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, String(val));
            parent.append(el);
            return el;
          };
        const y = ys.find((q) => q.id === choose.value),
          xs = r.rows.map((v) => v[x.id]),
          vals = r.rows.map((v) => v[y.id]);
        const xmin = xs[0],
          xmax = xs.at(-1),
          ymin = Math.min(...vals),
          ymax = Math.max(...vals);
        const svg = node(
          'svg',
          {
            viewBox: '0 0 720 270',
            role: 'img',
            'aria-label': y.label + ' 在 ' + x.label + ' 上的变化',
          },
          chart,
        );
        for (let i = 0; i < 5; i++) {
          const yy = 24 + i * 46;
          node('line', {x1: 80, x2: 690, y1: yy, y2: yy, stroke: '#dce4de'}, svg);
          const t = node('text', {x: 72, y: yy + 4, 'text-anchor': 'end'}, svg);
          t.textContent = Number((ymax - ((ymax - ymin) * i) / 4).toPrecision(4));
        }
        const pts = xs
          .map(
            (v, i) =>
              80 +
              ((v - xmin) / (xmax - xmin)) * 610 +
              ',' +
              (ymax === ymin ? 116 : 208 - ((vals[i] - ymin) / (ymax - ymin)) * 184),
          )
          .join(' ');
        node('polyline', {points: pts, fill: 'none', stroke: '#236844', 'stroke-width': 2.5}, svg);
        node('text', {x: 80, y: 231}, svg).textContent = String(xmin);
        node('text', {x: 690, y: 231, 'text-anchor': 'end'}, svg).textContent = String(xmax);
        node('text', {x: 385, y: 252, 'text-anchor': 'middle'}, svg).textContent =
          x.label + ' [' + x.unit + ']';
        add(
          'p',
          chart,
          '共 ' +
            r.rows.length +
            ' 个采样点。' +
            y.label +
            '的末值为 ' +
            r.rows.at(-1)[y.id].toPrecision(7) +
            ' ' +
            y.unit +
            '。',
        );
      }
      choose.addEventListener('change', draw);
      draw();
      add('h3', display, '采样检验');
      if (!r.checks.length) add('p', display, '模型没有声明采样检验。');
      for (const c of r.checks)
        add('p', display, (c.passed ? '通过 · ' : '未通过 · ') + c.label + '\n' + c.detail);
      const details = add('details', display);
      add('summary', details, '查看当前参数和方程');
      add('pre', details, JSON.stringify({model, overrides: values}, null, 2));
    };
    forms.addEventListener('submit', (event) => {
      event.preventDefault();
      run();
    });
    run();
  }
  if (result.logic) {
    const sec = section('逻辑推理');
    try {
      const r = infer(result.logic);
      for (const q of r.queries) add('p', sec, (q.derived ? '已推出 · ' : '未推出 · ') + q.query);
      const details = add('details', sec);
      add('summary', details, '查看事实、规则与推导依据');
      add('pre', details, JSON.stringify({program: result.logic, facts: r.facts}, null, 2));
    } catch (e) {
      add('p', sec, e.message);
    }
  }
  if (result.algebra?.length) {
    const sec = section('多项式恒等检验');
    for (const eq of result.algebra) {
      try {
        const c = identity(eq.left, eq.right);
        add(
          'p',
          sec,
          (c.proved ? '恒等式成立 · ' : '有非零余项 · ') +
            (eq.label || '恒等式') +
            '\n' +
            eq.left +
            ' = ' +
            eq.right +
            '\n差式：' +
            c.residual,
        );
      } catch (e) {
        add('p', sec, e.message);
      }
    }
  }
  if (result.evidence?.length) {
    const sec = section('来源与原文');
    for (const ev of result.evidence) {
      add('h3', sec, ev.file);
      add('blockquote', sec, ev.quote);
      if (ev.note) add('p', sec, ev.note);
    }
  }
  if (result.limits?.length) {
    const sec = section('适用边界');
    for (const note of result.limits) add('p', sec, note);
  }
}

export async function portableReport(result, overrides = {}) {
  const assets = [
    ['engine', 'evaluate'],
    ['logic', 'infer'],
    ['algebra', 'identity'],
  ];
  const code = await Promise.all(
    assets.map(async ([file, entry]) => {
      const response = await fetch('/' + file + '.js');
      if (!response.ok) throw Error('报告打包时无法读取 ' + file);
      const source = await response.text();
      if (!source.includes('export function ' + entry + '(') || /<\/script\b/i.test(source))
        throw Error('计算模块校验失败：' + file);
      return (
        'const ' +
        entry +
        '=(()=>{\n' +
        source.replace('export function ' + entry + '(', 'function ' + entry + '(') +
        '\nreturn ' +
        entry +
        ';})();'
      );
    }),
  );
  const data = base64(JSON.stringify({result, overrides}));
  const styles =
    '*{box-sizing:border-box}body{background:#f4f6f3;color:#1d3025;font:16px/1.7 system-ui,sans-serif;margin:0}main{max-width:880px;margin:24px auto;background:white;padding:32px 44px;border:1px solid #dce4de;border-radius:16px}h1{font-size:clamp(24px,4vw,38px)}section{border-top:1px solid #dce4de;margin-top:24px}h2{font-size:23px}h3{font-size:17px}p,blockquote,pre{white-space:pre-wrap;overflow-wrap:anywhere}.controls{display:flex;flex-wrap:wrap;gap:12px}label{display:grid;gap:4px;font-size:14px}input,button,select{font:inherit;padding:7px 10px;border:1px solid #a9b4ac;border-radius:6px}input{width:135px}button{margin:14px 0;background:#20563a;color:white;cursor:pointer}svg{width:100%;height:auto;display:block}svg text{font:14px system-ui;fill:#344d3b}summary{cursor:pointer}blockquote{border-left:3px solid #559567;padding-left:12px;margin-left:0}pre{background:#f2f5f1;padding:12px}@media(max-width:640px){main{margin:0;padding:20px;border:none;border-radius:0}}';
  return (
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>象理科学报告</title><style>' +
    styles +
    '</style><main></main><script>' +
    code.join('\n') +
    '\n(' +
    renderOffline.toString() +
    ')(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("' +
    data +
    '"),c=>c.charCodeAt(0)))),evaluate,infer,identity);<\/script></html>'
  );
}

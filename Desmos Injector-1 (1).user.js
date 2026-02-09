// ==UserScript==
// @name         Desmos Injector
// @match        https://www.desmos.com/calculator*
// @grant        none
// @version      1
// @description  Desmos Injector
// @run-at       document-idle
// ==/UserScript==

const a = document.createElement("textarea");
a.style.position = 'fixed';
a.style.bottom = '20px';
a.style.right = '20px';
a.style.zIndex = '999999';
a.style.background = 'white';
a.style.padding = '10px';
a.style.border = '1px solid black';
a.style.fontSize = '10px';
a.style.width = '300px';
a.style.height = '400px';
a.style.overflow = 'auto';
a.style.whiteSpace = 'nowrap';
a.addEventListener("keyup", (e) => {
    console.clear();
    window.clearState();
    window.expr = {}
    window.vars = {}
    let text = a.value.split(";");
    for (const q in text) {
        window.interpret(text[q].replace(/#.*?#/g, ""), q)};
    window.compile();
});
let toggle = 1;
a.addEventListener("dblclick", (e) => {
    toggle = 1 - toggle

    if (toggle == 1) {
        a.style.width = '300px';
        a.style.height = '400px';
    } else {
        a.style.width = '200px';
        a.style.height = '100px';
    }
});
a.id = "code-box"
a.style.zIndex = "999"
document.body.appendChild(a);



window.expr = {}
window.vars = {}

window.T = function T(line, text) {
    console.log(`Line ${line}: ${text}`)
};
window.zeros = function zeros(func, l, u, steps = 1000) {
    console.log(func);
    let zeros = []
    let dx = (u - l) / steps

    let x1 = l
    let y1 = func(x1)

    for (let i = 1; i <= (u-l)/dx; i++) {
        let x2 = l + i * dx
        let y2 = func(x2)

        if (y1 === 0 || y1 * y2 < 0) {
            zeros.push(Math.round((x1 + x2) / 2 * 1e6)/1e6)
        }

        x1 = x2
        y1 = y2
    }

    return zeros
}
window.interpret = function interpret(text, line) {
    function splitByLastColon(str) {
        const index = str.lastIndexOf(':');

        if (index === -1) {
            return [str]; // no colon found
        }

        return [
            str.slice(0, index),
            str.slice(index + 1)
        ];
    }
    text = text.replace(/%([^%]+)%/g, (_, expr) => {
    try {
      return new Function(`return (${expr})`)();
    } catch (e) {
      console.error("Eval error:", expr, e);
      return `%${expr}%`;
    }})

    let k = text.replace(/\n/g, "");
    if (k.length > 0) {
        let j = splitByLastColon(k);
        if (j.length > 1) {
            window.s(j[0], j[1]);
        } else {
            window.T(line, `Expression ID not given - defaulting to ID ${line}`)
            window.s(j[0], line);};
    }
};
window.clearState = function clearState() {
    const expressions = window.Calc.getState().expressions.list;

    for (const expr of expressions.slice()) {
        window.Calc.removeExpression({ id: expr.id });
    }
};
window.input = function input(id) {
    return window.Calc.getState().expressions.list.filter(el => el.id === id)[0].latex;
};
window.s = function s(exp, id=window.getMaxId()) {
    window.Calc.setExpression({id:`${id}`, latex:`${exp}`});
    return window.Calc.getState().expressions.list.filter(elem => elem.id === id);
};
window.LCU = function LCU(val) {

    val = val
            .replace(/(\d)([a-zA-Z(])/g, "$1*$2")
            .replace(/([a-zA-Z)])(\d)/g, "$1*$2")
            .replace("^", "**");
        for (const a in window.vars) {
            val = val.replace(a, window.vars[a])
        };

        val = val.replace(/([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^()]*)\)/g, (match, fname, fargs) => {
            if (!window.expr[fname]) {
                window.LTJS(window.Calc.getState().expressions.list.filter(elem => elem.id === fname))
            }
            return `window.expr["${fname}"](${fargs})`;
        });
    return val
};
window.LTJS = function LTJS(func_latex) {
    if (!func_latex) {return null}
    let x = func_latex.trim()
        .replace(/\\left/g, "")
        .replace(/\\right/g, "")
        .replace(String.raw`\cdot `, "*")
        .replace("\\pi", "%Math.PI%")
        .replace("\\sin", String.raw`Math.sin`)
        .split("=");
    if (x[0].indexOf("(") > 0) {
        let name = x[0].split("(")[0].trim();
        let vars = x[0].split("(")[1].split(")")[0].split(",").map(v => v.trim());
        let funcdef = x[1].trim();

        funcdef = window.LCU(funcdef);

        try {
            window.expr[name] = new Function(...vars, `return ${funcdef}`);
        } catch(e) {
            return e;};
    } else if (!Number.isNaN(x[0])) {
        let name = x[0];
        let val = x[1];

        val = window.LCU(val);

        try {
            window.vars[name] = val;
        } catch(e) {
            return e;};
    } else {
        return `Function Latex (${func_latex}) is not a function or variable`};
};
window.compile = function compile() {
    window.expr = {}
    for (let q = 0; q < window.Calc.getState().expressions.list.length; q++) {
        let i = window.Calc.getState().expressions.list[q];
        let g = window.LTJS(i.latex);
        if (g) {window.T(q+1, g)}
    };
    return ""
};
window.evaluate = function evaluate(func, val) {
    return window.expr[func](val);
};
window.getMaxId = function getMaxId() {
    return window.getState().length;
};
(function () {
    const waitForCalc = setInterval(() => {
        if (window.Calc) {
            clearInterval(waitForCalc);
        }
    }, 100);
})();

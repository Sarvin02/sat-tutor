"""Checks the arithmetic INSIDE the worked solutions.

A template can have the right final answer and still teach a wrong or rushed step on the way. The v2
model copied our rushed steps and got worse at solving, so every numeric equation in a solution is
recomputed here, and jumps that are too big to do in one go are flagged.
"""
from __future__ import annotations

import ast
import math
import re
from fractions import Fraction

PI = Fraction(1000003, 7)  # stands in for pi: any two expressions that agree with it agree with pi


def _to_python(s: str) -> str | None:
    """'\\frac{3}{4}(8) - 2^2' -> '((3)/(4))*(8)-2**2'. None if it isn't pure arithmetic."""
    s = s.replace("\\$", "").replace("\\%", "")
    s = re.sub(r"(?<=\d),(?=\d{3})", "", s)
    s = s.replace("\\pi", "P").replace("\\times", "*").replace("\\cdot", "*").replace("\\div", "/")
    while True:
        t = re.sub(r"\\frac\{([^{}]*)\}\{([^{}]*)\}", r"((\1)/(\2))", s)
        t = re.sub(r"\\sqrt\{([^{}]*)\}", r"R(\1)", t)
        t = re.sub(r"\^\{([^{}]*)\}", r"**(\1)", t)
        if t == s:
            break
        s = t
    s = s.replace("^", "**")
    s = re.sub(r"\s+", "", s)
    if not s or re.search(r"[^\d.+\-*/()PR]", s):
        return None
    s = re.sub(r"(?<=[\d)P])(?=[(PR])", "*", s)
    return re.sub(r"(?<=[)P])(?=\d)", "*", s)


def _value(node):
    if isinstance(node, ast.Expression):
        return _value(node.body)
    if isinstance(node, ast.Constant):
        return Fraction(str(node.value))
    if isinstance(node, ast.Name):
        return PI
    if isinstance(node, ast.UnaryOp):
        return -_value(node.operand) if isinstance(node.op, ast.USub) else _value(node.operand)
    if isinstance(node, ast.Call):
        x = _value(node.args[0])
        a, b = math.isqrt(x.numerator), math.isqrt(x.denominator)
        if a * a != x.numerator or b * b != x.denominator:
            raise ValueError("not a perfect square")
        return Fraction(a, b)
    a, b = _value(node.left), _value(node.right)
    return {ast.Add: lambda: a + b, ast.Sub: lambda: a - b, ast.Mult: lambda: a * b,
            ast.Div: lambda: a / b, ast.Pow: lambda: a ** int(b)}[type(node.op)]()


def _parse(s: str):
    code = _to_python(s)
    if code is None:
        return None
    try:
        return ast.parse(code, mode="eval")
    except SyntaxError:
        return None


def _digits(x: Fraction) -> str:
    return str(abs(x.numerator)).strip("0") if x.denominator == 1 else str(float(abs(x))).replace(".", "").strip("0")


def _operations(node) -> int:
    """How many calculations it takes to work this out. Writing a fraction or a minus sign isn't one."""
    n = 0
    for x in ast.walk(node):
        if isinstance(x, ast.BinOp):
            plain_fraction = isinstance(x.op, ast.Div) and all(not isinstance(k, ast.BinOp) for k in (x.left, x.right))
            n += not plain_fraction
    return n


def _hard_product(node) -> bool:
    """Is there a product like 27 x 14, where neither number is easy to multiply by?"""
    for x in ast.walk(node):
        if isinstance(x, ast.BinOp) and isinstance(x.op, ast.Mult):
            a, b = _value(x.left), _value(x.right)
            if PI in (a, b):
                continue
            if min(len(_digits(a)), len(_digits(b))) >= 2 and min(int(_digits(a)), int(_digits(b))) > 12:
                return True
    return False


def problems(steps: list[str]) -> list[str]:
    """Every wrong equation, and every jump that skips work, in a list of solution steps."""
    out = []
    for step in steps:
        for span in re.findall(r"(?<!\\)\$(.+?)(?<!\\)\$", step):
            if re.search(r"\\(le|ge|ne|approx|Rightarrow)", span):
                continue
            nodes = [_parse(side) for side in span.split("=")]
            for a, b in zip(nodes, nodes[1:]):
                if a is None or b is None:
                    continue
                try:
                    same = _value(a) == _value(b)
                except ValueError:
                    continue
                if not same:
                    out.append(f"wrong: {span}")
                elif _operations(a) - _operations(b) > 2:
                    out.append(f"skips steps: {span}")
                elif _operations(b) == 0 and _hard_product(a):
                    out.append(f"hard product in one jump: {span}")
    return out

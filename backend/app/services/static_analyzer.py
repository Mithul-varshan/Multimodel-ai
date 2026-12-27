import ast
import re
from typing import Any


SECURITY_PATTERNS = [
    (r"\beval\s*\(", "Avoid eval() due to arbitrary code execution risk."),
    (r"\bexec\s*\(", "Avoid exec() due to arbitrary code execution risk."),
    (r"os\.system\s*\(", "Avoid os.system(); prefer safer parameterized APIs."),
    (r"subprocess\.(Popen|call|run)\s*\(.*shell\s*=\s*True", "Avoid shell=True in subprocess calls."),
    (r"(password|secret|api_key|token)\s*=\s*['\"][^'\"]{6,}['\"]", "Possible hardcoded secret or credential detected."),
    (r"SELECT\s+.*\+\s*", "Possible string concatenation in SQL query; use parameterized queries."),
    (r"innerHTML\s*=", "Direct innerHTML assignment may introduce XSS risks if input is unsanitized."),
]


def analyze_code_statically(code: str, language: str = "python") -> dict[str, Any]:
    lines = code.splitlines()
    line_count = len(lines)
    blank_lines = sum(1 for ln in lines if not ln.strip())
    comment_lines = sum(
        1 for ln in lines if ln.strip().startswith(("#", "//", "/*", "*"))
    )

    syntax_valid = True
    syntax_error = None
    functions_count = 0
    classes_count = 0

    lang = language.lower().strip()
    if lang == "python":
        try:
            tree = ast.parse(code)
            functions_count = sum(
                isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
                for node in ast.walk(tree)
            )
            classes_count = sum(isinstance(node, ast.ClassDef) for node in ast.walk(tree))
        except SyntaxError as exc:
            syntax_valid = False
            syntax_error = f"Line {exc.lineno}: {exc.msg}"
    else:
        functions_count = len(re.findall(r"\b(function|def|fn|const\s+\w+\s*=\s*\()", code))
        classes_count = len(re.findall(r"\bclass\s+\w+", code))
        if code.count("{") != code.count("}"):
            syntax_valid = False
            syntax_error = "Unbalanced curly braces '{' and '}' detected."

    security_warnings: list[str] = []
    for pattern, message in SECURITY_PATTERNS:
        if re.search(pattern, code, flags=re.IGNORECASE):
            security_warnings.append(message)

    long_lines = sum(1 for ln in lines if len(ln) > 120)
    has_docstrings_or_comments = comment_lines > 0 or '"""' in code or "'''" in code

    base_quality = 78.0
    if not syntax_valid:
        base_quality -= 25.0
    if line_count < 5:
        base_quality -= 10.0
    if has_docstrings_or_comments:
        base_quality += 7.0
    if functions_count > 0:
        base_quality += 5.0
    if long_lines > 3:
        base_quality -= 5.0
    base_quality -= min(len(security_warnings) * 8.0, 24.0)
    heuristic_score = max(25.0, min(98.0, round(base_quality, 1)))

    return {
        "language": language,
        "line_count": line_count,
        "blank_lines": blank_lines,
        "comment_lines": comment_lines,
        "functions_count": functions_count,
        "classes_count": classes_count,
        "syntax_valid": syntax_valid,
        "syntax_error": syntax_error,
        "long_lines_over_120": long_lines,
        "security_warnings": security_warnings,
        "heuristic_score": heuristic_score,
    }

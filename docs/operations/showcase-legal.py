"""Render the two bilingual iOS documents as static, script-free reading pages."""
from html import escape
from pathlib import Path
import re
import sys

DOCS = Path(__file__).resolve().parents[1]


def link(match, language):
    label, target = match.groups()
    if target in ("ios-privacy.md", "ios-support.md"):
        target = "./" + target[4:-3] + ".html" + language
    elif not target.startswith("https://"):
        raise ValueError(target)
    return f'<a href="{target}">{label}</a>'


def render(source):
    title, *paragraphs = escape(source.strip()).split("\n\n")
    title = title.removeprefix("# ")
    body = []
    fragment = ""
    for paragraph in paragraphs:
        if paragraph == "---":
            fragment = "#en"
            body.append('</section>\n<section id="en" lang="en">')
            continue
        tag = "h2" if paragraph.startswith("## ") else "p"
        text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda m: link(m, fragment), paragraph.removeprefix("## "))
        body.append(f"<{tag}>{text}</{tag}>")
    content = "\n".join(body)
    return f"""<!doctype html>
<!-- Generated from docs/legal by docs/operations/showcase-legal.py -->
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{title}</title>
  <link rel="icon" href="./daypage.png">
  <link rel="stylesheet" href="./journal.css">
</head>
<body class="reading">
<header>
  <a href="./" class="wordmark"><img src="./daypage.png" alt="" width="42" height="42">DayPage</a>
  <nav aria-label="Language"><a href="#zh">中文</a><a href="#en" lang="en">English</a></nav>
</header>
<main>
<h1 id="zh">{title}</h1>
<section>
{content}
</section>
<a href="./" class="get">← DayPage</a>
</main>
</body>
</html>
"""


if __name__ == "__main__":
    for name in ("privacy", "support"):
        html = render((DOCS / "legal" / f"ios-{name}.md").read_text(encoding="utf-8"))
        target = DOCS / "showcase" / f"{name}.html"
        if "--check" in sys.argv:
            if target.read_text(encoding="utf-8") != html:
                sys.exit(f"Stale page: {target.name}")
        else:
            target.write_text(html, encoding="utf-8")

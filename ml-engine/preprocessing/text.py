from html import unescape
from html.parser import HTMLParser
import re


class _VisibleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.hidden_depth = 0

    def handle_starttag(self, tag: str, attrs):
        if tag.lower() in {"script", "style", "head"}:
            self.hidden_depth += 1

    def handle_endtag(self, tag: str):
        if tag.lower() in {"script", "style", "head"} and self.hidden_depth:
            self.hidden_depth -= 1

    def handle_data(self, data: str):
        if not self.hidden_depth:
            self.parts.append(data)


def clean_text(value: str) -> str:
    parser = _VisibleText()
    try:
        parser.feed(value[:200_000])
        parser.close()
        visible = " ".join(parser.parts)
    except Exception:
        visible = re.sub(r"<[^>]*>", " ", value[:200_000])
    visible = unescape(visible).lower()
    visible = re.sub(r"[\x00-\x1f\x7f]", " ", visible)
    visible = re.sub(r"\s+", " ", visible)
    return visible.strip()

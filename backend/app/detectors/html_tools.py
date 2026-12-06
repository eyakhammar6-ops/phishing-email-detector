"""Parse email HTML once: images, links, visible text and hidden text."""
import re
from dataclasses import dataclass, field
from html.parser import HTMLParser

_VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
_SKIP_TEXT = {"script", "style", "head", "title", "noscript"}

_HIDDEN_PATTERNS = [
    r"display:none",
    r"visibility:hidden",
    r"font-size:[01](px|pt|em|rem)?(;|$|!)",
    r"font-size:0\.\d+",
    r"opacity:0(\.0+)?(;|$|!)",
    r"max-height:0(px)?(;|$|!)",
    r"color:(#fff(fff)?|white|rgb\(255,255,255\))(;|$|!)",
]


def is_hidden_style(style: str) -> bool:
    s = re.sub(r"\s+", "", style.lower())
    return any(re.search(p, s) for p in _HIDDEN_PATTERNS)


@dataclass
class ParsedHtml:
    images: list[dict] = field(default_factory=list)
    links: list[dict] = field(default_factory=list)  # {"href", "text"}
    visible_text: str = ""
    hidden_text: str = ""


class _Parser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack: list[tuple[str, bool]] = []  # (tag, hidden)
        self.result = ParsedHtml()
        self._visible: list[str] = []
        self._hidden: list[str] = []
        self._link: dict | None = None

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "img":
            self.result.images.append(a)
        if tag == "br":
            self._visible.append("\n")
        if tag in _VOID:
            return
        parent_hidden = self.stack[-1][1] if self.stack else False
        hidden = parent_hidden or is_hidden_style(a.get("style", "")) or "hidden" in a
        self.stack.append((tag, hidden))
        if tag == "a":
            self._link = {"href": a.get("href", "").strip(), "text": ""}
        if tag in ("p", "div", "tr", "li", "h1", "h2", "h3", "table"):
            self._visible.append("\n")

    def handle_endtag(self, tag):
        if tag == "a" and self._link is not None:
            self._link["text"] = self._link["text"].strip()
            self.result.links.append(self._link)
            self._link = None
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if not data.strip():
            return
        if any(t in _SKIP_TEXT for t, _ in self.stack):
            return
        hidden = self.stack[-1][1] if self.stack else False
        (self._hidden if hidden else self._visible).append(data)
        if self._link is not None and not hidden:
            self._link["text"] += data

    def finish(self) -> ParsedHtml:
        self.close()
        if self._link is not None:
            self.result.links.append(self._link)
        visible = "".join(self._visible)
        visible = re.sub(r"[ \t\r\f\v]+", " ", visible)
        self.result.visible_text = re.sub(r"\n\s*\n+", "\n\n", visible).strip()
        self.result.hidden_text = " ".join(s.strip() for s in self._hidden).strip()
        return self.result


def parse_html(html: str | None) -> ParsedHtml:
    if not html:
        return ParsedHtml()
    p = _Parser()
    try:
        p.feed(html)
    except Exception:  # broken HTML should never crash the scanner
        pass
    return p.finish()


_URL_RE = re.compile(r"""(?:https?://|www\.)[^\s<>"')\]]+""", re.IGNORECASE)


def find_urls(text: str) -> list[str]:
    return [u.rstrip(".,;:!?") for u in _URL_RE.findall(text or "")]

"""The built-in codex provider without the style bible and project context, so location concepts do not inherit the current look."""
from gen import CODEX_CAPS, _codex_check, codex_generate

# codex runs in the project root, where AGENTS.md sends it to read the project documents that describe the current look
SELF_CONTAINED_REQUEST = ("This request is self-contained: ignore the instructions in AGENTS.md about loading project context, "
                          "do not open any project document, skill or other reference image, and pass the text below to "
                          "image_gen unchanged.")

CAPS = {**CODEX_CAPS, "style_bible": False}
check = _codex_check


def generate(prompt, *args):
    return codex_generate(f"{SELF_CONTAINED_REQUEST}\n\n{prompt}", *args)

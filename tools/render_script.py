#!/usr/bin/env python3
"""Write data/script.json out as a page a person can read, with one student's numbers filled in.

    python3 tools/render_script.py            # print the script at seed 0
    python3 tools/render_script.py --seed 42  # print it for another seed
    python3 tools/render_script.py --write    # rewrite docs/script.md (seed 0)
"""
import argparse
import json
import os
import re

import mission_values as mv

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "..", "data", "script.json")
OUT = os.path.join(HERE, "..", "docs", "script.md")
PLACEHOLDER = re.compile(r"\{([A-Za-z0-9_.\-]+)\|(\d+)(,?)\}")


def lookup(mission, path):
    value = mission
    for part in path.split("."):
        value = value[part]
    return value


def fill(text, mission):
    """Replace every {section.name|d} in text with the student's value."""
    def one(match):
        value = lookup(mission, match.group(1))
        decimals = int(match.group(2))
        return f"{value:,.{decimals}f}" if match.group(3) else f"{value:.{decimals}f}"
    return PLACEHOLDER.sub(one, text)


def placeholders(text):
    return [m.group(1) for m in PLACEHOLDER.finditer(text)]


def all_texts(node):
    """Every string in the script, wherever it sits."""
    if isinstance(node, str):
        yield node
    elif isinstance(node, list):
        for item in node:
            yield from all_texts(item)
    elif isinstance(node, dict):
        for item in node.values():
            yield from all_texts(item)


def render(seed=0):
    with open(SCRIPT, encoding="utf-8") as fh:
        s = json.load(fh)
    m = mv.mission(seed)
    f = lambda text: fill(text, m)
    out = []
    add = out.append
    add("# Triplet: radio script, mission cards and evidence cards")
    add("")
    add(f"Written out from `data/script.json` with the numbers of seed {seed}"
        + (" (the storyboard run)." if seed == 0 else "."))
    add("Do not edit this page. Edit `data/script.json`, then run `python3 tools/render_script.py --write`.")
    add("The wording is a draft for the author to rewrite. Where a number changes with each student, this page shows the value for this seed.")
    add("")
    add("## The mission question")
    add("")
    add(f"> {s['mission_question']}")
    add("")
    add("## Title screen")
    add("")
    add(f"- {s['title_screen']['name_prompt']}")
    add(f"- {s['title_screen']['note']}")
    add("")
    add("## Voices")
    add("")
    for key in ("A", "B"):
        add(f"- **Voice {key}.** {s['voices'][key]['role']} {s['voices'][key]['voice']}")
    add(f"- **Why no line is live after departure.** {s['voices']['why_no_live_radio']}")
    add("")
    add("## Radio lines")
    add("")
    add("Each line is recorded, and its words are shown as a caption.")
    add("")
    for line in s["radio"]:
        add(f"**{line['id']} · {line['beat']} · voice {line['voice']} · {line['kind']}**")
        add("")
        add(f"When: {line['when']}")
        add("")
        add(f"> {f(line['text'])}")
        add("")
        if line.get("recording_note"):
            add(f"Recording note: {line['recording_note']}")
            add("")
    add("## Console lines added by the play addendum")
    add("")
    add("These are text on a screen or visor, not recorded.")
    add("")
    add("| Beat | Where | Text |")
    add("| --- | --- | --- |")
    for line in s["console_lines"]:
        add(f"| {line['beat']} | {line['where']} | {f(line['text'])} |")
    add("")
    add("## Mission cards")
    add("")
    for card in s["mission_cards"]:
        add(f"### {card['title']} ({card['beat']})")
        add("")
        add(f(card["body"]))
        add("")
        if card.get("credit"):
            add(f"Credit: {card['credit']}")
            add("")
        if card.get("update_after"):
            add(f"Update this card after {card['update_after']}.")
            add("")
        for url in card["links"]:
            add(f"- {url}")
        add("")
    add("## Evidence cards")
    add("")
    for card in s["evidence_cards"]:
        strongest = " (the strongest card)" if card.get("strongest") else ""
        add(f"### Card {card['stop']}: {card['title']}{strongest}")
        add("")
        add(f"- **Front shows:** {f(card['front_shows'])}")
        add(f"- **Front text:** {f(card['front_text'])}")
        add(f"- **What it says about the question:** {f(card['says'])}")
        add("- **Back:**")
        for paragraph in card["back"]:
            add(f"  - {f(paragraph)}")
        if card.get("back_animation"):
            add(f"  - Animation: {card['back_animation']}")
        if card.get("back_question"):
            q = card["back_question"]
            add(f"  - Question: {q['prompt']} Choices: {'; '.join(q['choices'])}. Answer: {q['answer']}. {q['rule']}")
        add("")
    v = s["verdict"]
    add("## The verdict")
    add("")
    add(v["prompt"])
    add("")
    for st in v["statements"]:
        mark = " (expected)" if st["n"] == v["expected"] else ""
        add(f"{st['n']}. {st['text']}{mark}")
    add("")
    add("| Chosen | Response |")
    add("| --- | --- |")
    for st in v["statements"]:
        add(f"| {st['n']} | {v['responses'][str(st['n'])]} |")
    add("")
    add(f"Then: {v['support_prompt']}")
    add("")
    add(f"- If cards {v['supporting_cards'][0]} and {v['supporting_cards'][1]} are picked: {v['support_responses']['right']}")
    add(f"- Otherwise: {v['support_responses']['other']}")
    add(f"- {v['rule']}")
    add("")
    add("## Rating in the mission log")
    add("")
    for name in ("Clean", "Recovered", "Rough"):
        add(f"- **{name}:** {s['rating'][name]}")
    add(f"- {s['rating']['rule']}")
    add("")
    return "\n".join(out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    if args.write:
        with open(OUT, "w", encoding="utf-8") as fh:
            fh.write(render(0))
        print("wrote docs/script.md")
    else:
        print(render(args.seed))

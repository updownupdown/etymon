"""Writes the development sample bundle (public/data/bundle.json).

Hand-written for development until the Wiktionary pipeline exists. Every
value is sourced to "etymon" (written for the app), never to Wiktionary,
and the bundle is flagged `sample` so the app shows a banner.
"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "bundle.json"
SRC = {"source": "etymon"}


def s(value):
    return {"value": value, "from": SRC}


def P(text, kind, gloss, root=None):
    part = {"text": text, "kind": kind, "gloss": gloss}
    if root:
        part["rootId"] = root
    return part


def word(id, ipa, pos, definition, parts, literal, etym, example=None, zipf=None):
    return {
        "id": id,
        "ipa": s(ipa),
        "parts": s(parts),
        "literal": literal,
        "senses": [{
            "partOfSpeech": pos,
            "definition": s(definition),
            "examples": [s(example)] if example else [],
        }],
        "etymology": s(etym + [{"language": "English", "form": id}]),
        "zipf": zipf,
        "review": "reviewed",
    }


L = lambda form, gloss=None, note=None: {k: v for k, v in
    {"language": "Latin", "form": form, "gloss": gloss, "note": note}.items() if v}
LOQU = P("loqu", "root", "speak", "loqu")
LOCUT = P("locut", "root", "speak", "loqu")
SOL = P("sol", "root", "alone", "sol")

words = [
    word("eloquent", "/ˈɛləkwənt/", "adjective", "Speaking or writing clearly, fluently and persuasively.",
         [P("e", "prefix", "out", "ex"), LOQU, P("ent", "suffix", "-ing")], "speaking out",
         [L("ēloquēns", "speaking out", "present participle of ēloquī")],
         "She gave an eloquent defence of the library.", 3.6),
    word("loquacious", "/ləʊˈkweɪʃəs/", "adjective", "Talking a great deal; talkative.",
         [LOQU, P("acious", "suffix", "inclined to")], "inclined to speak",
         [L("loquāx", "talkative")], "Our loquacious guide never paused for breath.", 2.5),
    word("colloquial", "/kəˈləʊkwiəl/", "adjective",
         "Used in ordinary, informal conversation rather than formal writing.",
         [P("col", "prefix", "together", "com"), LOQU, P("ial", "suffix", "relating to")],
         "relating to speaking together", [L("colloquium", "conversation")],
         "\"Gonna\" is a colloquial form of \"going to\".", 3.0),
    word("soliloquy", "/səˈlɪləkwi/", "noun",
         "A speech in which a character in a play speaks their thoughts aloud, alone.",
         [P("soli", "root", "alone", "sol"), LOQU, P("y", "suffix", "act of")], "speaking alone",
         [L("sōliloquium", "talking to oneself", "Late Latin, from sōlus + loquī")],
         "Hamlet's most famous soliloquy begins \"To be, or not to be\".", 2.6),
    word("interlocutor", "/ˌɪntəˈlɒkjʊtə/", "noun", "A person taking part in a conversation.",
         [P("inter", "prefix", "between", "inter"), LOCUT, P("or", "suffix", "one who")],
         "one who speaks between", [L("interloquī", "to speak between, interrupt")],
         "He was a patient interlocutor, happy to let others finish.", 2.4),
    word("circumlocution", "/ˌsɜːkəmləˈkjuːʃən/", "noun",
         "Using many words where fewer would do, especially to avoid saying something directly.",
         [P("circum", "prefix", "around", "circum"), LOCUT, P("ion", "suffix", "the act of")],
         "speaking around",
         [{"language": "Ancient Greek", "form": "periphrasis", "gloss": "talking around"},
          L("circumlocūtiō", None, "built to translate the Greek word")],
         "After much circumlocution, he admitted he'd lost the keys.", 2.1),
    word("elocution", "/ˌɛləˈkjuːʃən/", "noun", "The skill of clear, expressive speech.",
         [P("e", "prefix", "out", "ex"), LOCUT, P("ion", "suffix", "the act of")], "speaking out",
         [L("ēlocūtiō", "way of speaking")], "She took elocution lessons as a child.", 2.3),
    word("ventriloquist", "/vɛnˈtrɪləkwɪst/", "noun",
         "A performer who makes their voice seem to come from somewhere else, often a puppet.",
         [P("ventri", "root", "belly", "ventr"), LOQU, P("ist", "suffix", "one who")],
         "belly speaker", [L("ventriloquus", "belly speaker")], None, 2.4),
    word("obloquy", "/ˈɒbləkwi/", "noun", "Strong public criticism or abuse; disgrace.",
         [P("ob", "prefix", "against", "ob"), LOQU, P("y", "suffix", "act of")], "speaking against",
         [L("obloquium", "contradiction", "Late Latin")], None, 1.6),
    word("solitary", "/ˈsɒlɪtəri/", "adjective", "Done or existing alone.",
         [SOL, P("itary", "suffix", "relating to")], "relating to being alone",
         [L("sōlitārius", "alone")], "A solitary walker crossed the field.", 3.4),
    word("solitude", "/ˈsɒlɪtjuːd/", "noun", "The state of being alone, especially by choice.",
         [SOL, P("itude", "suffix", "state of")], "state of being alone",
         [L("sōlitūdō", "loneliness")], "He wrote best in the solitude of the cabin.", 3.2),
    word("desolate", "/ˈdɛsələt/", "adjective", "Empty, bleak and without people; also, very unhappy and alone.",
         [P("de", "prefix", "completely"), SOL, P("ate", "suffix", "made")], "made completely alone",
         [L("dēsōlātus", "abandoned", "past participle of dēsōlāre")],
         "The village was desolate after the mine closed.", 3.0),
]

def root(id, forms, meaning, origin, kind, family, note=None, complete_at=None):
    r = {"id": id, "forms": forms, "meaning": meaning, "origin": origin, "kind": kind,
         "family": family, "completeAt": complete_at or len(family), "review": "reviewed"}
    if note:
        r["note"] = s(note)
    return r

roots = [
    root("loqu", ["loqu", "locut"], "speak", "latin", "root",
         ["eloquent", "colloquial", "loquacious", "soliloquy", "interlocutor", "ventriloquist",
          "elocution", "circumlocution", "obloquy"],
         "From Latin loquī \"to speak\" and its past participle locūtus.", 6),
    root("sol", ["sol", "soli"], "alone", "latin", "root",
         ["solitary", "solitude", "desolate", "soliloquy"], "From Latin sōlus \"alone\".", 3),
    root("circum", ["circum"], "around", "latin", "prefix", ["circumlocution"]),
    root("ex", ["ex", "e"], "out", "latin", "prefix", ["eloquent", "elocution"]),
    root("com", ["com", "col", "con", "cor", "co"], "together, with", "latin", "prefix", ["colloquial"]),
    root("inter", ["inter"], "between", "latin", "prefix", ["interlocutor"]),
    root("ob", ["ob"], "against, toward", "latin", "prefix", ["obloquy"]),
    root("ventr", ["ventr", "ventri"], "belly", "latin", "root", ["ventriloquist"]),
]

bundle = {"version": 1, "generated": "sample", "sample": True, "roots": roots, "words": words}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(bundle, ensure_ascii=False, indent=1) + "\n")
print(f"wrote {len(words)} words, {len(roots)} roots to {OUT}")

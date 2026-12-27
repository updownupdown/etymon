"""Meanings of English prefixes and suffixes, used only when the note names the affix but gives no meaning.

Kept short on purpose. An affix with more than one common meaning (in-, a-, -y, -er, be-, for-, -ate ...)
is left out: the app then shows it without a meaning instead of picking one.
"""

AFFIX_MEANINGS: dict[str, str] = {
    # prefixes
    "un-": "not; reverse of", "re-": "again; back", "non-": "not", "mis-": "wrongly", "pre-": "before",
    "post-": "after", "anti-": "against", "counter-": "against", "contra-": "against", "inter-": "between",
    "intra-": "within", "hyper-": "over, excessive", "hypo-": "under", "micro-": "small", "macro-": "large",
    "multi-": "many", "poly-": "many", "mono-": "one", "bi-": "two", "tri-": "three", "tetra-": "four",
    "penta-": "five", "hexa-": "six", "octo-": "eight", "deca-": "ten", "semi-": "half", "demi-": "half",
    "hemi-": "half", "pseudo-": "false", "proto-": "first", "neo-": "new", "paleo-": "ancient",
    "auto-": "self", "hetero-": "other, different", "homo-": "same", "iso-": "equal", "omni-": "all",
    "pan-": "all", "tele-": "far", "trans-": "across", "ultra-": "beyond", "super-": "above, beyond",
    "sub-": "under", "ex-": "out of; former", "fore-": "before, in front", "over-": "over, too much",
    "under-": "under, too little", "mid-": "middle", "bio-": "life", "geo-": "earth", "hydro-": "water",
    "thermo-": "heat", "photo-": "light", "phono-": "sound", "chrono-": "time", "crypto-": "hidden",
    "psycho-": "mind", "neuro-": "nerve", "cardio-": "heart", "gastro-": "stomach", "hepato-": "liver",
    "osteo-": "bone", "derma-": "skin", "dermato-": "skin", "haemo-": "blood", "hemo-": "blood",
    "hemato-": "blood", "cyto-": "cell", "litho-": "stone", "pyro-": "fire", "cryo-": "cold",
    "xeno-": "foreign", "theo-": "god", "anthropo-": "human", "biblio-": "book", "astro-": "star",
    "cosmo-": "universe", "morpho-": "shape", "ortho-": "straight, correct", "patho-": "disease",
    "zoo-": "animal", "helio-": "sun", "chromo-": "colour", "circum-": "around", "peri-": "around",
    "endo-": "inside", "exo-": "outside", "ecto-": "outside", "meso-": "middle", "mega-": "great; million",
    "kilo-": "thousand", "milli-": "thousandth", "centi-": "hundredth", "nano-": "billionth",
    "equi-": "equal", "ambi-": "both", "amphi-": "both", "retro-": "backwards", "extra-": "outside, beyond",
    "vice-": "deputy", "arch-": "chief", "mal-": "bad", "dys-": "bad, difficult", "eu-": "good",
    "philo-": "loving", "miso-": "hating", "ante-": "before", "co-": "together", "electro-": "electric",
    "socio-": "society", "ethno-": "people, nation", "etymo-": "true sense", "lexico-": "word",
    # suffixes
    "-less": "without", "-ness": "state of being", "-ful": "full of", "-hood": "state or group",
    "-ship": "state or position", "-dom": "state or realm", "-ward": "towards", "-wards": "towards",
    "-wise": "in the manner of", "-like": "like", "-ish": "somewhat, like", "-esque": "in the style of",
    "-able": "able to be", "-ible": "able to be", "-ability": "being able to be", "-ibility": "being able to be",
    "-ity": "state or quality", "-ism": "doctrine or practice", "-ist": "person who practises or believes",
    "-ize": "make or become", "-ise": "make or become", "-ify": "make", "-ification": "making",
    "-ization": "making", "-ation": "action or result", "-ment": "action or result", "-ous": "full of, having",
    "-logy": "study of", "-ology": "study of", "-logist": "person who studies", "-graphy": "writing, describing",
    "-graph": "something written or recorded", "-gram": "something written", "-meter": "measuring device",
    "-metry": "measuring", "-scope": "viewing device", "-scopy": "viewing", "-phobia": "fear of",
    "-phobe": "person who fears", "-phile": "lover of", "-philia": "love of", "-cide": "killing or killer",
    "-cracy": "rule by", "-crat": "supporter of a kind of rule", "-archy": "rule by", "-vore": "eater of",
    "-vorous": "eating", "-itis": "inflammation", "-ectomy": "surgical removal", "-tomy": "cutting",
    "-algia": "pain", "-emia": "condition of the blood", "-genesis": "origin", "-lysis": "breaking down",
    "-oid": "resembling", "-ster": "person connected with", "-fold": "times as much",
    "-ling": "small or young", "-let": "small", "-ette": "small; female", "-some": "tending to",
    "-mancy": "divination by", "-nomy": "laws or system of", "-onym": "name", "-morph": "shape",
    "-phone": "sound; speaker", "-proof": "resisting", "-worthy": "deserving", "-ly": "in that way; like",
    "-ing": "act of, or doing", "-most": "furthest", "-ic": "relating to", "-ical": "relating to",
    "-al": "relating to; act of", "-ary": "relating to", "-ance": "state or action", "-ence": "state or action",
}

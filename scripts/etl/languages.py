"""Language names as English Wiktionary writes them in its origin notes.

`match_language` reads a name at the start of a piece of text. Names are matched
whole, longest first, so "Middle Low German" is never read as "Middle" + "Low German".
"""

from __future__ import annotations

import re

# Names that already have a code elsewhere in the app keep that code: root page
# addresses (#root/la:...) are built from it.
CODES: dict[str, str] = {
    "Proto-Indo-European": "ine-pro", "Proto-Germanic": "gem-pro", "Proto-West Germanic": "gmw-pro",
    "Proto-Italic": "itc-pro", "Proto-Celtic": "cel-pro", "Proto-Hellenic": "grk-pro",
    "Proto-Slavic": "sla-pro", "Proto-Indo-Iranian": "iir-pro", "Proto-Semitic": "sem-pro",
    "Latin": "la", "Late Latin": "la-lat", "Medieval Latin": "la-med", "Vulgar Latin": "la-vul",
    "New Latin": "la-new", "Ecclesiastical Latin": "la-ecc", "Ancient Greek": "grc", "Greek": "el",
    "Old English": "ang", "Middle English": "enm", "Old Norse": "non", "Old French": "fro",
    "Middle French": "frm", "French": "fr", "Anglo-Norman": "xno", "Italian": "it", "Spanish": "es",
    "Portuguese": "pt", "Catalan": "ca", "Old Occitan": "pro", "German": "de", "Middle High German": "gmh",
    "Old High German": "goh", "Dutch": "nl", "Middle Dutch": "dum", "Old Dutch": "odt", "Old Saxon": "osx",
    "Old Frisian": "ofs", "Gothic": "got", "Danish": "da", "Swedish": "sv", "Norwegian": "no",
    "Icelandic": "is", "Arabic": "ar", "Sanskrit": "sa", "Persian": "fa", "Hebrew": "he", "Turkish": "tr",
    "Hindi": "hi", "Urdu": "ur", "Tamil": "ta", "Malay": "ms", "Japanese": "ja", "Chinese": "zh",
    "Russian": "ru", "Polish": "pl", "Czech": "cs", "Hungarian": "hu", "Finnish": "fi", "Irish": "ga",
    "Old Irish": "sga", "Scottish Gaelic": "gd", "Welsh": "cy", "Nahuatl": "nah", "Quechua": "qu",
    "Swahili": "sw", "Aramaic": "arc", "Old Swedish": "gmq-osw", "Frankish": "frk", "Scots": "sco",
    "Occitan": "oc", "Yiddish": "yi", "Low German": "nds", "Middle Low German": "gml",
    "Old Northern French": "fro-nor", "Classical Persian": "fa-cls", "Ottoman Turkish": "ota",
    "Koine Greek": "grc-koi", "Medieval Greek": "gkm", "Old Italian": "roa-oit", "Hindustani": "inc-hnd",
    "Egyptian": "egy", "Akkadian": "akk", "Afrikaans": "af", "Gaulish": "cel-gau",
}

_PLAIN = """
Proto-Algonquian|Proto-Turkic|Proto-Dravidian|Proto-Iranian|Proto-Polynesian|Proto-Indo-Aryan|Proto-Arawak
Proto-Cariban|Proto-Bantu|Proto-Nahuan|Proto-Brythonic|Proto-Norse|Proto-Oceanic|Proto-Sami|Proto-Sino-Tibetan
Proto-Romance|Proto-Uto-Aztecan|Proto-Mon-Khmer|Proto-Malayo-Polynesian|Proto-Berber|Proto-Eskimo
Proto-Balto-Slavic|Proto-Austronesian|Proto-Finnic|Proto-Uralic|Proto-Mongolic|Proto-Athabaskan|Proto-Iroquoian
Proto-Siouan|Proto-Mayan|Proto-Salish|Proto-Afroasiatic|Proto-Tupi-Guarani|Proto-Baltic|Proto-Anatolian
Proto-Armenian|Proto-Tai|Proto-Japonic|Proto-Koreanic|Proto-Kartvelian|Proto-Philippine|Proto-Balto-Finnic
Proto-Eastern Polynesian|Proto-Central Pacific|Proto-Nuclear Polynesian|Proto-Central Algonquian|Proto-Inuit
Proto-Western Malayo-Polynesian|Proto-Pama-Nyungan|Proto-Basque|Proto-Tocharian|Proto-Scandinavian|Proto-Quechuan
Late Middle English|Early Middle English|Northern Middle English|Scottish Middle English|West Midland Middle English
Southern Middle English|Midland Middle English|Kentish Middle English|Middle English|Late Old English|Early Old English
Anglian Old English|Northumbrian Old English|West Saxon Old English|Mercian Old English|Kentish Old English
Early Modern English|Early New English|Modern English|English|British English|American English|Scottish English
Northern English|Indian English|Australian English|Hiberno-English|Chinese Pidgin English|Australian Aboriginal English
African American Vernacular English|African-American Vernacular English|Middle Scots|Early Scots|Old Scots|Ulster Scots
Yola|Norn|Polari|Shelta|Angloromani|Romani|Welsh Romani|Sinte Romani|Vlax Romani|Gullah|Krio|Tok Pisin|Bislama
Pennsylvania German|Pennsylvania Dutch|Plautdietsch|Swiss German|Alemannic German|Austrian German|Bavarian|Cimbrian
Mòcheno|Luxembourgish|Central Franconian|Ripuarian|Ripuarian Central Franconian|Rhine Franconian|Kölsch|Early New High German
New High German|High German|Early Modern High German|Early Modern German|Middle German|Old Low German|German Low German|Dutch Low Saxon|Low Saxon|Saterland Frisian|West Frisian|North Frisian|Frisian
Old Frankish|Old Low Frankish|Old Low Franconian|Low Franconian|Lombardic|Langobardic|Vandalic|Burgundian|Old Danish|Old Icelandic|Old East Norse|Old West Norse|Old Norwegian|Old Gutnish|Early Modern Swedish|Middle Swedish|Middle Danish|Middle Norwegian
Norwegian Bokmål|Norwegian Nynorsk|Faroese|Elfdalian|Limburgish|West Flemish|Flemish|Zealandic|Early Modern Dutch|Early Dutch|Modern Dutch|South African Dutch|Surinamese Dutch
Classical Latin|Old Latin|Archaic Latin|Early Medieval Latin|Anglo-Latin|Renaissance Latin|Middle Latin|Post-Classical Latin|Early Modern Latin|Contemporary Latin|Post-classical Latin|British Latin|Gallo-Latin
Popular Latin|Low Latin|Modern Latin|Scientific Latin|Humanist Latin|Neo-Latin|Pseudo-Latin|Law Latin|Scholastic Latin|Church Latin|Hiberno-Latin|British Medieval Latin|British Vulgar Latin|Gallo-Roman|Gallo-Romance|Old Gallo-Romance|Faliscan|Oscan|Umbrian|Sabine|Etruscan
Attic Greek|Doric Greek|Ionic Greek|Aeolic Greek|Epic Greek|Homeric Greek|Hellenistic Greek|Hellenistic Ancient Greek|Byzantine Greek|Late Greek|Modern Greek|Mycenaean Greek|Pre-Greek|Ecclesiastical Greek|Attic Ancient Greek|Late Ancient Greek|Biblical Greek|New Testament Greek
Early Modern French|Modern French|Late Middle French|Late Old French|Canadian French|Louisiana French|Cajun French|Swiss French|Belgian French|Norman French|Norman|Old Norman|Picard|Walloon|Lorrain|Gallo|Franco-Provençal|Old Franco-Provençal|Angevin|Law French|Anglo-French|Old Anglo-Norman|Early Old French|Acadian French|Burgundian French|Champenois|Quebec French|Québec French|Parisian French|Middle Anglo-Norman|Haitian Creole|Louisiana Creole|Antillean Creole|Jamaican Creole|Guyanese Creole English|Mauritian Creole|Seychellois Creole|Sranan Tongo|Sranan|Papiamentu|Saramaccan
Occitan|Provençal|Old Provençal|Gascon|Old Gascon|Auvergnat|Limousin|Romansh|Friulian|Ladin|Venetan|Old Venetan|Venetian|Lombard|Old Lombard|Piedmontese|Ligurian|Genoese|Old Genoese|Emilian|Romagnol|Tuscan|Old Tuscan|Neapolitan|Sicilian|Old Sicilian|Corsican|Sardinian|Dalmatian|Istriot|Swiss Italian
Mexican Spanish|Latin American Spanish|American Spanish|Old Spanish|Early Modern Spanish|Cuban Spanish|Puerto Rican Spanish|Caribbean Spanish|Rioplatense Spanish|Philippine Spanish|United States Spanish|Peruvian Spanish|Chilean Spanish|Argentine Spanish|Argentinian Spanish|European Spanish|Louisiana Spanish|Lunfardo|Ladino|Judaeo-Spanish|Judeo-Spanish|Caló|Asturian|Old Leonese|Leonese|Aragonese|Old Aragonese|Mozarabic|Galician|Old Galician-Portuguese|Galician-Portuguese|Old Portuguese|Brazilian Portuguese|European Portuguese|Early Modern Portuguese|Old Catalan|Valencian|Basque|Aquitanian|Iberian|Celtiberian
Romanian|Old Romanian|Aromanian|Albanian|Armenian|Old Armenian|Middle Armenian|Lithuanian|Latvian|Old Prussian|Old Church Slavonic|Church Slavonic|Old East Slavic|Old Ruthenian|Ruthenian|Old Polish|Old Czech|Ukrainian|Belarusian|Slovak|Slovene|Serbo-Croatian|Croatian|Serbian|Bosnian|Bulgarian|Macedonian|Old Bulgarian|Silesian|Kashubian|Rusyn|Polabian|Upper Sorbian|Lower Sorbian|Old Novgorodian
Estonian|Karelian|Livonian|Sami|Northern Sami|Southern Sami|Lule Sami|Skolt Sami|Kildin Sami|Lappish|Old Hungarian|Mari|Komi|Komi-Zyrian|Udmurt|Khanty|Mansi|Nenets|Tundra Nenets
Middle Irish|Classical Gaelic|Early Irish|Primitive Irish|Old Welsh|Middle Welsh|Cornish|Old Cornish|Middle Cornish|Breton|Old Breton|Middle Breton|Manx|Gaelic|Common Brittonic|Brythonic|Brittonic|British|Pictish|Transalpine Gaulish|Cisalpine Gaulish|Galatian
Andalusian Arabic|Andalusi Arabic|Egyptian Arabic|Moroccan Arabic|Maghrebi Arabic|Levantine Arabic|North Levantine Arabic|South Levantine Arabic|Hijazi Arabic|Iraqi Arabic|Gulf Arabic|Sudanese Arabic|Yemeni Arabic|Tunisian Arabic|Algerian Arabic|Libyan Arabic|Classical Arabic|Modern Standard Arabic|Judeo-Arabic|Siculo-Arabic|Maltese|Biblical Hebrew|Modern Hebrew|Mishnaic Hebrew|Medieval Hebrew|Ashkenazi Hebrew|Late Hebrew|Ancient Hebrew|Tiberian Hebrew|Classical Hebrew|Imperial Aramaic|Jewish Babylonian Aramaic|Jewish Palestinian Aramaic|Classical Syriac|Syriac|Phoenician|Punic|Ugaritic|Eblaite|Canaanite|Sumerian|Old Akkadian|Assyrian|Babylonian|Old Babylonian|Elamite|Hittite|Luwian|Hurrian|Urartian|Lydian|Lycian|Phrygian|Old South Arabian|Sabaean|Ge'ez|Amharic|Tigrinya|Tigre|Oromo|Somali|Hausa|Afar|Beja|Saho
Late Egyptian|Demotic Egyptian|Demotic|Coptic|Sahidic Coptic|Bohairic Coptic|Old Nubian|Nobiin|Berber|Tachelhit|Tashelhit|Central Atlas Tamazight|Kabyle|Tuareg|Zenaga
Old Persian|Middle Persian|Iranian Persian|New Persian|Early New Persian|Tajik|Dari|Judeo-Persian|Avestan|Younger Avestan|Old Avestan|Parthian|Sogdian|Bactrian|Khotanese|Khotan-Saka|Scythian|Sarmatian|Sarmato-Scythian|Ossetian|Kurdish|Central Kurdish|Northern Kurdish|Pashto|Balochi|Baluchi|Old Median|Median|Middle Iranian|Old Iranian|Tocharian A|Tocharian B|Kamkata-viri|Khwarezmian
Vedic Sanskrit|Classical Sanskrit|Buddhist Hybrid Sanskrit|Epic Sanskrit|Prakrit|Sauraseni Prakrit|Ashokan Prakrit|Maharastri Prakrit|Magadhi Prakrit|Ardhamagadhi Prakrit|Gandhari|Apabhramsa|Pali|Old Hindi|Old Awadhi|Awadhi|Bhojpuri|Maithili|Bengali|Middle Bengali|Old Bengali|Assamese|Odia|Oriya|Marathi|Old Marathi|Konkani|Gujarati|Middle Gujarati|Old Gujarati|Rajasthani|Marwari|Old Western Rajasthani|Sindhi|Punjabi|Old Punjabi|Kashmiri|Nepali|Sinhalese|Sinhala|Dhivehi|Maldivian|Newar|Newari|Sylheti|Magahi|Kachchi|Kumaoni|Garhwali|Romani
Malayalam|Kannada|Old Kannada|Telugu|Old Tamil|Middle Tamil|Tulu|Brahui|Toda|Gondi|Kodava|Santali|Mundari|Ho
Old Turkic|Old Uyghur|Karakhanid|Chagatai|Old Anatolian Turkish|Kipchak|Cuman|Tatar|Crimean Tatar|Bashkir|Chuvash|Kazakh|Kyrgyz|Uzbek|Uyghur|Turkmen|Azerbaijani|Yakut|Bulgar|Khalaj|Volga Bulgar|Turkic
Mongolian|Classical Mongolian|Middle Mongol|Middle Mongolian|Kalmyk|Buryat|Manchu|Evenki|Tungusic|Korean|Middle Korean|Old Japanese|Middle Japanese|Early Middle Japanese|Late Middle Japanese|Classical Japanese|Okinawan|Ainu
Old Chinese|Middle Chinese|Mandarin|Mandarin Chinese|Cantonese|Hokkien|Min Nan|Teochew|Hakka|Hakka Chinese|Shanghainese|Wu Chinese|Taishanese|Beijing Mandarin|Tibetan|Classical Tibetan|Old Tibetan|Sherpa|Dzongkha|Burmese|Old Burmese|Mon|Thai|Lao|Shan|Khmer|Old Khmer|Vietnamese|Lepcha|Ladakhi|Meitei|Karen|Hmong|White Hmong|Lushootseed
Classical Malay|Old Malay|Baba Malay|Brunei Malay|Indonesian|Javanese|Old Javanese|Balinese|Sundanese|Madurese|Acehnese|Minangkabau|Batak|Toba Batak|Buginese|Makasar|Makassarese|Moluccan Malay|Ternate|Dayak|Iban|Ngaju|Malagasy|Tagalog|Cebuano|Ilocano|Ilokano|Waray-Waray|Hiligaynon|Kapampangan|Bikol|Bikol Central|Maranao|Tausug|Chamorro|Palauan
Māori|Maori|Hawaiian|Samoan|Tongan|Tahitian|Rapa Nui|Fijian|Rarotongan|Marquesan|Tuamotuan|Tuvaluan|Tokelauan|Niuean|Marshallese|Gilbertese|Chuukese|Kiribati|Motu|Tolai|Hiri Motu|Kuman|Fore
Guugu Yimidhirr|Dharug|Wiradjuri|Gamilaraay|Kamilaroi|Noongar|Nyunga|Nyungar|Yolngu|Yindjibarndi|Pitjantjatjara|Western Desert|Arrernte|Warlpiri|Kaurna|Woiwurrung|Wathawurrung|Wathaurong|Wemba-Wemba|Bundjalung|Yagara|Kabi Kabi|Kabi|Gabi-Gabi|Dyirbal|Diyari|Panyjima|Martuthunira|Ngunnawal|Yuwaalaraay|Paakantyi|Gumbaynggir|Gathang|Awabakal|Dhurga|Tharawal|Jagara|Barngarla|Kuku-Yalanji|Mayi-Kutuna|Wangaaybuwan|Ngiyambaa
Zulu|Xhosa|Swazi|Sotho|Southern Sotho|Northern Sotho|Tswana|Tsonga|Venda|Shona|Ndebele|Southern Ndebele|Northern Ndebele|Chichewa|Nyanja|Bemba|Lingala|Kongo|Kikongo|Kimbundu|Umbundu|Luba-Katanga|Tshiluba|Kikuyu|Luganda|Rwanda-Rundi|Kinyarwanda|Kamba|Meru|Chaga|Makonde|Yao|Tumbuka|Herero|Kwanyama|Fang|Bube|Duala|Ewondo|Mpongwe|Myene|Yoruba|Igbo|Efik|Ibibio|Edo|Ewe|Fon|Ga|Akan|Twi|Fante|Ashanti|Wolof|Fula|Fulani|Serer|Mandinka|Mandingo|Bambara|Maninka|Mende|Temne|Vai|Kru|Bassa|Songhay|Kanuri|Luo|Maasai|Dinka|Nuer|Acholi|Khoekhoe|Khoi|Khoikhoi|Nama|San|ǃKung|ǃXóõ|Sandawe|Gbe|Bantu
Abenaki|Western Abenaki|Eastern Abenaki|Penobscot|Massachusett|Narragansett|Mohegan-Pequot|Mohegan|Quiripi|Mahican|Munsee|Unami|Delaware|Lenape|Nanticoke|Powhatan|Virginia Algonquian|Carolina Algonquian|Southern New England Algonquian|Mi'kmaq|Micmac|Malecite-Passamaquoddy|Maliseet|Passamaquoddy|Algonquin|Ojibwe|Ojibwa|Ottawa|Potawatomi|Menominee|Fox|Shawnee|Miami|Illinois|Miami-Illinois|Cree|Plains Cree|Swampy Cree|Woods Cree|Montagnais|Innu|Naskapi|Blackfoot|Arapaho|Cheyenne|Mohawk|Oneida|Onondaga|Cayuga|Seneca|Tuscarora|Wyandot|Huron|Laurentian|Cherokee|Choctaw|Chickasaw|Creek|Muscogee|Alabama|Koasati|Mobilian|Mobilian Jargon|Seminole|Natchez|Timucua|Catawba|Lakota|Dakota|Sioux|Assiniboine|Omaha|Omaha-Ponca|Osage|Kansa|Quapaw|Winnebago|Ho-Chunk|Crow|Hidatsa|Mandan|Pawnee|Arikara|Caddo|Wichita|Kiowa|Comanche|Shoshone|Shoshoni|Paiute|Northern Paiute|Southern Paiute|Ute|Hopi|O'odham|Pima|Papago|Navajo|Western Apache|Apache|Zuni|Tewa|Keres|Mojave|Yuma|Chinook Jargon|Chinook|Lower Chinook|Nootka|Nuu-chah-nulth|Kwak'wala|Haida|Tlingit|Tsimshian|Nisga'a|Halkomelem|Squamish|Klallam|Salish|Coast Salish|Shuswap|Okanagan|Nez Perce|Sahaptin|Klamath|Klamath-Modoc|Karuk|Hupa|Miwok|Pomo|Chumash|Carrier|Chipewyan|Gwich'in|Koyukon|Inuktitut|Inuit|Inupiaq|Iñupiaq|Yup'ik|Central Alaskan Yup'ik|Central Siberian Yupik|Greenlandic|Aleut|Beothuk|Eskimo|Alutiiq
Classical Nahuatl|Central Nahuatl|Pipil|Mayan|Yucatec Maya|Classical Maya|K'iche'|Quiché|Tzotzil|Tzeltal|Mixtec|Zapotec|Purepecha|Tarascan|Otomi|Totonac|Yaqui|Tarahumara|Miskito|Garifuna
Taíno|Taino|Arawak|Lokono|Kari'na|Carib|Island Carib|Kalinago|Galibi|Macushi|Pemon|Akawaio|Wayuu|Goajiro|Warao|Yaruro|Cumanagoto|Tamanaku|Cariban|Old Tupi|Tupi|Tupinambá|Tupian|Guarani|Guaraní|Paraguayan Guarani|Paraguayan Guaraní|Old Guarani|Nheengatu|Classical Quechua|Cusco Quechua|Southern Quechua|Ayacucho Quechua|Kichwa|Aymara|Mapudungun|Mapuche|Araucanian|Chibcha|Muisca|Tehuelche|Puelche|Yámana|Yahgan|Selk'nam|Shuar|Witoto|Ticuna|Kuna|Emerillon|Wayampi
Georgian|Old Georgian|Mingrelian|Svan|Laz|Chechen|Circassian|Kabardian|Abkhaz|Adyghe|Avar|Lezgi|Esperanto|Volapük|Interlingua|Ido|Sabir|Lingua Franca|Mediterranean Lingua Franca|Macanese|Kristang|Indo-Portuguese|Chavacano|Cockney|Geordie|Shetland|Shetland Scots|Orkney|Hawaiian Pidgin|Hawaiian Creole|Nigerian Pidgin|Cape Verdean Creole|Kabuverdianu|Guinea-Bissau Creole
Balti|Toki Pona|Hellenistic Koine Greek|Low Frankish|Old Milanese Lombard|Savoyard Italian|Late Anglo-Norman|East Anglian English|Jamaican English
Middle Russian|Old Russian|Switzerland German|Swiss Standard German|Viennese German|Mediaeval Latin|Classic Latin|Pidgin Delaware|Tavringer Romani|Macau Pidgin Portuguese
Proto-Greek|Lower Chehalis|Belizean Creole|Middle Flemish|Trinidadian Creole English|Michif|Algerian Arabic|American Yiddish|Cumbric|Nyakyusa|Mvuba
Proto-Tungusic|Proto-Malayic|Proto-Vietic|Proto-Eastern Malayo-Polynesian|Proto-South Dravidian|Proto-West Semitic|Proto-Gorokan|Pre-Proto-Germanic|Singapore Hokkien|Fanti Akan|Poitevin-Saintongeais
"""

PLAIN_NAMES = sorted({n.strip() for line in _PLAIN.strip().splitlines() for n in line.split("|") if n.strip()})
ALL_NAMES = sorted(set(PLAIN_NAMES) | set(CODES), key=len, reverse=True)

# Families: a note that says "of Germanic origin" names no word, so it can never be a step.
FAMILIES = {
    "Germanic", "North Germanic", "West Germanic", "East Germanic", "Celtic", "Romance", "Slavic", "Semitic",
    "Scandinavian", "Italic", "Iranian", "Indo-Aryan", "Dravidian", "Algonquian", "Turkic", "Indo-European",
    "Austronesian", "Polynesian", "Bantu", "Oriental", "Eastern Algonquian", "Pre-Germanic",
}

_QUALIFIER_WORD = re.compile(
    r"(?:the|a|an|either|earlier|later|late|early|older|dialectal|dialect|obsolete|archaic|regional|colloquial|"
    r"slang|northern|southern|western|eastern|modern|contemporary|substrate|unattested|reconstructed|post-classical|"
    r"unrecorded|hypothetical|corresponding|nautical|medical|military|legal|contracted|vernacular|poetic|informal|"
    r"rare|non-standard|nonstandard|standard|child|student|thieves'|criminal|scientific|international|"
    r"British|Northern|Southern|Western|Eastern|North|South|West|East|Scottish|Swiss|Austrian|Belgian|Canadian|"
    r"Brazilian|Mexican|Parisian|Upper|Classical)\s+(?!\+)"
)

_ALT = "|".join(re.escape(n) for n in ALL_NAMES)
_LANG_RX = re.compile(rf"({_ALT})(?![\w'’-])")


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


CODE_TO_NAME = {c: n for n, c in CODES.items()}
_BASE_NAME = {
    "Late Middle English": "Middle English", "Early Middle English": "Middle English",
    "Northern Middle English": "Middle English", "Scottish Middle English": "Middle English",
    "West Midland Middle English": "Middle English", "Southern Middle English": "Middle English",
    "Late Old English": "Old English", "Early Old English": "Old English", "Anglian Old English": "Old English",
    "Northumbrian Old English": "Old English", "West Saxon Old English": "Old English",
    "Mercian Old English": "Old English", "Old Frankish": "Frankish", "Classical Latin": "Latin", "Mediaeval Latin": "Medieval Latin", "Classic Latin": "Latin", "Low Frankish": "Frankish", "Proto-Greek": "Proto-Hellenic",
    "Late Ancient Greek": "Ancient Greek", "Attic Greek": "Ancient Greek", "Late Old French": "Old French",
    "Late Middle French": "Middle French", "Modern French": "French", "Neo-Latin": "New Latin",
    "Modern Latin": "New Latin", "Scientific Latin": "New Latin", "Church Latin": "Ecclesiastical Latin",
    "Hellenistic Ancient Greek": "Ancient Greek", "Modern Dutch": "Dutch", "Modern Greek": "Greek",
}


def lang_code(name: str) -> str:
    """Stable short code. Spelled-out variants share the code of the language they belong to."""
    if name in CODES:
        return CODES[name]
    base = _BASE_NAME.get(name)
    if base:
        return CODES[base]
    return "x-" + slug(name)


def match_language(text: str, pos: int = 0) -> tuple[str, int] | None:
    """Return (name, end) when a known language name starts at `pos`."""
    m = _LANG_RX.match(text, pos)
    return (m.group(1), m.end()) if m else None


class _Qualifier:
    """Words such as "earlier" or "northern" before a language name. Never eats part of a name."""

    class Match:
        def __init__(self, text: str, start: int, end: int):
            self._t, self._s, self._e = text, start, end

        def end(self) -> int:
            return self._e

        def group(self, _n: int = 0) -> str:
            return self._t[self._s : self._e]

    def match(self, text: str, pos: int = 0) -> "_Qualifier.Match":
        i = pos
        while not _LANG_RX.match(text, i):
            m = _QUALIFIER_WORD.match(text, i)
            if not m:
                break
            i = m.end()
        return self.Match(text, pos, i)


QUALIFIER = _Qualifier()

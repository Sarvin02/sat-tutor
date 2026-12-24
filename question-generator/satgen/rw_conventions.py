"""Reading and Writing domain: Standard English Conventions (about 26% of SAT R&W).

These are rule-based, so a template CAN guarantee exactly one correct answer:
the correct choice follows the rule, and every distractor breaks it in a
specific, nameable way. All sentences below are original.
"""
from .core import RW, build_mcq, ensure, mcq_q, register

D = "Standard English Conventions"
STEM = "Which choice completes the text so that it conforms to the conventions of Standard English?"

# (first independent clause, second independent clause). Both must be able to stand alone.
CLAUSE_PAIRS = [
    ("Parts of Chile's Atacama Desert receive almost no rain in a typical year", "its soil is so dry that engineers have used it to test equipment designed for Mars"),
    ("The composer Florence Price wrote more than three hundred works", "many of her manuscripts were rediscovered in an abandoned house in 2009"),
    ("Octopuses have about five hundred million neurons", "two-thirds of those neurons are located in the animals' arms rather than in their brains"),
    ("The Great Library of Alexandria is often imagined as a single building", "historians now think its collection was spread across several sites in the city"),
    ("Honeybees communicate the location of food through a movement called the waggle dance", "the angle of the dance indicates the direction of the food relative to the sun"),
    ("The novelist Chinua Achebe published Things Fall Apart in 1958", "the book has since been translated into more than fifty languages"),
    ("Tardigrades can survive temperatures near absolute zero", "they can also endure doses of radiation that would kill most other animals"),
    ("The Inca road system stretched for roughly forty thousand kilometers", "runners used it to carry messages across the empire in relays"),
    ("Economists at the time predicted that the policy would raise prices", "prices actually fell slightly during the following year"),
    ("The painter Amrita Sher-Gil trained in Paris during the early 1930s", "she later developed a style that combined European techniques with Indian subjects"),
    ("Mangrove forests grow along tropical coastlines", "their tangled roots slow incoming waves and reduce erosion during storms"),
    ("The first transcontinental telegraph line was completed in 1861", "the Pony Express shut down just two days later"),
    ("Some desert plants open their pores only at night", "this strategy reduces the amount of water they lose to evaporation"),
    ("The architect Zaha Hadid was known for buildings with sweeping curves", "few of her early designs were actually constructed"),
    ("Sea otters use rocks to crack open shellfish", "researchers have found piles of broken shells that reveal where otters ate for generations"),
    ("The poet Gabriela Mistral worked as a schoolteacher for many years", "she became the first Latin American author to win the Nobel Prize in Literature"),
    ("Ice cores from Antarctica contain tiny bubbles of ancient air", "scientists analyze these bubbles to reconstruct past levels of carbon dioxide"),
    ("The city's first public library opened with only a few hundred books", "within a decade its collection had grown to more than twenty thousand volumes"),
    ("Monarch butterflies migrate thousands of kilometers each fall", "no single butterfly completes the entire round trip"),
    ("The engineer Emily Roebling took over much of the daily work on the Brooklyn Bridge", "her husband, the chief engineer, had become too ill to visit the site"),
    ("Most comets spend the majority of their orbits far from the sun", "they become visible only when solar heat vaporizes their ice"),
    ("The researchers surveyed more than two thousand households", "the results suggested that commuting time strongly predicted reported stress"),
    ("Coral reefs cover less than one percent of the ocean floor", "they support about a quarter of all known marine species"),
    ("The playwright Lorraine Hansberry was twenty-nine when A Raisin in the Sun opened on Broadway", "the play ran for more than five hundred performances"),
    ("Some species of bamboo can grow nearly a meter in a single day", "this rapid growth makes the plant a promising building material"),
    ("Early photographers needed subjects to stay still for several minutes", "portraits from that era rarely show people smiling"),
    ("The team's first prototype weighed nearly forty kilograms", "the final version of the device fit easily in a backpack"),
    ("Arctic terns travel from the Arctic to the Antarctic and back each year", "over a lifetime, a single tern may fly the equivalent of several trips to the Moon"),
    ("The ancient city of Petra was carved directly into sandstone cliffs", "its buildings glow pink and orange in the late afternoon light"),
    ("Venus rotates on its axis extremely slowly", "a single day there lasts longer than its entire year"),
    ("The violinist practiced the concerto for eight months", "she performed it without sheet music at her debut"),
    ("Beavers build dams from branches and mud", "the ponds behind those dams create habitat for fish, frogs, and birds"),
    ("The museum's oldest map dates to the fifteenth century", "it shows the coastline of Africa in surprising detail"),
    ("Fireflies produce light through a chemical reaction", "almost none of the energy from that reaction is lost as heat"),
    ("The novel was rejected by eleven publishers", "the twelfth publisher printed only a thousand copies"),
    ("Cheetahs can reach their top speed in just a few seconds", "they can keep up that pace for only a short distance"),
    ("The town's annual festival began as a small harvest market", "it now draws visitors from across the country"),
    ("Desert locusts usually live alone", "crowding can trigger changes that cause them to form enormous swarms"),
    ("The engineers tested the bridge design in a wind tunnel", "the tests revealed a dangerous vibration at high wind speeds"),
    ("Saturn's rings are made mostly of ice", "some pieces are as small as grains of sand, while others are as large as houses"),
    ("The historian spent years reading letters written by factory workers", "her book offers a rare view of daily life in the early 1900s"),
    ("Kelp can grow up to half a meter in a single day", "underwater kelp forests change shape quickly from season to season"),
    ("The choir recorded its first album in a church", "the building's high ceilings gave the songs a natural echo"),
    ("Polar bears have black skin under their white fur", "the dark skin helps them absorb heat from the sun"),
]


def _split_last(clause: str):
    words = clause.split(" ")
    return " ".join(words[:-1]), words[-1]


def _split_first(clause: str):
    words = clause.split(" ")
    return words[0], " ".join(words[1:])


def _cap(w: str) -> str:
    return w[0].upper() + w[1:]


@register(RW, D, "Boundaries")
def independent_clauses(rng, diff):
    c1, c2 = rng.choice(CLAUSE_PAIRS)
    head, last = _split_last(c1)
    first, tail = _split_first(c2)
    style = rng.choice(["semicolon", "period"])
    correct = f"{last}; {first}" if style == "semicolon" else f"{last}. {_cap(first)}"
    wrong = [(f"{last}, {first}", "Comma splice: a comma alone can't join two independent clauses."),
             (f"{last} {first}", "Run-on sentence: two independent clauses with no punctuation between them."),
             (f"{last} and, {first}", "The comma is misplaced; it belongs before the conjunction, not after it."),
             (f"{last}, {first}," if diff == "hard" else f"{last}: and {first}", "Comma splice, plus an unnecessary comma after the subject." if diff == "hard" else "A colon followed by a conjunction is not a standard way to join clauses.")]
    passage = f"{head} ______ {tail}."
    steps = [f"\"{c1}\" is a complete sentence (independent clause), and so is \"{c2}.\"",
             "Two independent clauses must be separated by a period or a semicolon, or joined with a comma plus a conjunction such as \"and\" or \"but.\"",
             f"Only \"{correct}\" does this correctly."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, passage=passage, stem=STEM, solution_steps=steps,
                 hint="Can the words on each side of the blank stand alone as a sentence?")


# (subject before the interrupter, interrupter, verb phrase after). The interrupter is nonessential.
SUPPLEMENTS = [
    ("The chemist Rosalind Franklin", "whose X-ray images revealed the helical structure of DNA", "died in 1958 at the age of thirty-seven"),
    ("Lake Baikal", "the deepest lake on Earth", "holds about a fifth of the world's unfrozen fresh water"),
    ("The Rosetta Stone", "a granite slab inscribed in three scripts", "helped scholars decipher Egyptian hieroglyphs"),
    ("Ada Lovelace", "who wrote detailed notes on a proposed mechanical computer", "is often described as the first computer programmer"),
    ("The axolotl", "a salamander native to lakes near Mexico City", "can regrow entire limbs"),
    ("Zora Neale Hurston's novel Their Eyes Were Watching God", "which was largely ignored for decades", "is now widely taught in literature courses"),
    ("The James Webb Space Telescope", "launched in December 2021", "observes the universe mainly in infrared light"),
    ("The city of Timbuktu", "once a major center of scholarship in West Africa", "housed hundreds of thousands of manuscripts"),
    ("The economist Elinor Ostrom", "the first woman to receive the Nobel Prize in Economic Sciences", "studied how communities manage shared resources"),
    ("Mount Everest", "known in Nepal as Sagarmatha", "grows a few millimeters taller each year"),
    ("The sculptor Edmonia Lewis", "who was of African American and Ojibwe descent", "established a successful studio in Rome"),
    ("The platypus", "one of only a few mammals that lay eggs", "detects prey using electrical signals"),
    ("The Silk Road", "a network of trade routes linking East Asia and the Mediterranean", "carried ideas as well as goods"),
    ("The mathematician Srinivasa Ramanujan", "who had little formal training", "produced thousands of original results"),
    ("The Svalbard Global Seed Vault", "built deep inside a mountain in Norway", "stores backup copies of seeds from around the world"),
    ("The novelist Kazuo Ishiguro", "who moved from Japan to England as a child", "won the Nobel Prize in Literature in 2017"),
    ("The Amazon River", "which carries more water than any other river", "empties into the Atlantic Ocean"),
    ("The poet Pablo Neruda", "born Ricardo Eliécer Neftalí Reyes Basoalto", "adopted his pen name as a teenager"),
    ("The coelacanth", "a fish once thought to have gone extinct millions of years ago", "was found alive off the coast of South Africa in 1938"),
    ("The Great Wall of China", "built and rebuilt over many centuries", "stretches across mountains, deserts, and grasslands"),
    ("The physicist Chien-Shiung Wu", "whose experiments overturned a long-accepted law of physics", "taught at Columbia University for decades"),
    ("The Venus flytrap", "a plant native to the wetlands of the Carolinas", "snaps shut when insects touch its trigger hairs"),
    ("The Hubble Space Telescope", "which orbits about 540 kilometers above Earth", "has made more than a million observations"),
    ("The author Octavia Butler", "known for her science fiction novels", "received a MacArthur Fellowship in 1995"),
]


@register(RW, D, "Boundaries")
def supplementary_element(rng, diff):
    subj, extra, pred = rng.choice(SUPPLEMENTS)
    body, last = _split_last(extra)
    vfirst, vrest = _split_first(pred)
    mark = rng.choice([",", "\u2014"])  # comma or em dash
    open_text = f"{subj}{mark}{' ' if mark == ',' else ''}{body}"
    correct = f"{last}{mark}{' ' if mark == ',' else ''}{vfirst}"
    other = "\u2014" if mark == "," else ","
    wrong = [(f"{last}{other}{' ' if other == ',' else ''}{vfirst}", "The element was opened with one kind of punctuation, so it must be closed with the same kind."),
             (f"{last} {vfirst}", "The nonessential element was opened but never closed."),
             (f"{last}; {vfirst}", "A semicolon separates independent clauses; it can't close an interrupting phrase."),
             (f"{last}: {vfirst}", "A colon can't close an interrupting phrase or separate a subject from its verb.")]
    passage = f"{open_text} ______ {vrest}."
    name = "comma" if mark == "," else "dash"
    steps = [f"\"{extra}\" is extra information inserted between the subject ({subj}) and its verb ({vfirst}).",
             f"It is opened with a {name}, so it must be closed with a matching {name}.",
             f"\"{correct}\" closes it correctly."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, passage=passage, stem=STEM, solution_steps=steps,
                 hint="Look for where the extra information began and how it was punctuated there.")


# (sentence with {} for the blank, head noun, number, correct form, opposite-number forms, intervening noun)
SV_ITEMS = [
    ("The collection of ancient coins donated to the museum {} displayed in the east wing.", "collection", "sg", "is", ["are", "were", "have been"], "coins"),
    ("The results of the survey {} that most commuters would use a new rail line.", "results", "pl", "suggest", ["suggests", "has suggested", "is suggesting"], "survey"),
    ("A series of short films by students {} shown at the festival each spring.", "series", "sg", "is", ["are", "were", "have been"], "films"),
    ("The bridges that connect the island to the mainland {} built in the 1930s.", "bridges", "pl", "were", ["was", "is", "has been"], "island"),
    ("The flock of migrating geese {} north when the days grow longer.", "flock", "sg", "flies", ["fly", "have flown", "are flying"], "geese"),
    ("The paintings in the artist's final exhibition {} a shift toward brighter colors.", "paintings", "pl", "show", ["shows", "has shown", "is showing"], "exhibition"),
    ("The list of species protected under the agreement {} grown every decade.", "list", "sg", "has", ["have", "are", "were"], "species"),
    ("The researchers studying the coral reef {} that water temperature is the main threat.", "researchers", "pl", "argue", ["argues", "has argued", "is arguing"], "reef"),
    ("Each of the novel's three narrators {} a different version of the same events.", "Each", "sg", "tells", ["tell", "have told", "are telling"], "narrators"),
    ("The fossils found near the riverbank {} more than ten thousand years old.", "fossils", "pl", "are", ["is", "was", "has been"], "riverbank"),
    ("The quality of the recordings {} improved dramatically after the studio was renovated.", "quality", "sg", "has", ["have", "were", "are"], "recordings"),
    ("Several of the scientist's early hypotheses {} later confirmed by other labs.", "Several", "pl", "were", ["was", "has been", "is"], "scientist"),
    ("The number of visitors to the national parks {} risen sharply since 2010.", "number", "sg", "has", ["have", "were", "are"], "visitors"),
    ("The letters that the poet wrote to her sister {} insight into her creative process.", "letters", "pl", "offer", ["offers", "has offered", "is offering"], "sister"),
    ("The team of engineers responsible for the bridge designs {} reviewing the plans this week.", "team", "sg", "is", ["are", "were", "have been"], "engineers"),
    ("The tools discovered at the ancient campsite {} that people lived there year-round.", "tools", "pl", "indicate", ["indicates", "has indicated", "is indicating"], "campsite"),
    ("The sound of the waves against the rocks {} audible from the top of the cliff.", "sound", "sg", "is", ["are", "were", "have been"], "waves"),
    ("The students in the robotics club {} built a machine that sorts recycling.", "students", "pl", "have", ["has", "is", "was"], "club"),
    ("The cost of the new textbooks {} expected to rise next year.", "cost", "sg", "is", ["are", "were", "have been"], "textbooks"),
    ("The murals painted on the side of the library {} the history of the neighborhood.", "murals", "pl", "depict", ["depicts", "has depicted", "is depicting"], "library"),
    ("A box of old photographs {} discovered in the attic last week.", "box", "sg", "was", ["were", "are", "have been"], "photographs"),
    ("The volunteers who organize the food drive {} more donations every year.", "volunteers", "pl", "collect", ["collects", "has collected", "is collecting"], "drive"),
    ("The population of wild tigers in the region {} grown for the first time in decades.", "population", "sg", "has", ["have", "are", "were"], "tigers"),
    ("The stories in the author's latest collection {} set in small coastal towns.", "stories", "pl", "are", ["is", "was", "has been"], "collection"),
]


@register(RW, D, "Form, Structure, and Sense")
def subject_verb_agreement(rng, diff):
    text, head, num, correct, opposite, distract = rng.choice(SV_ITEMS)
    passage = text.format("______")
    numw = "singular" if num == "sg" else "plural"
    wrong = [(w, f"\"{w}\" is {'plural' if num == 'sg' else 'singular'}, but the subject \"{head}\" is {numw}. "
                 f"It may sound right because \"{distract}\" is close to the blank.") for w in opposite]
    steps = [f"Find the subject: \"{head}\" (\"{distract}\" is part of a phrase that describes it and is not the subject).",
             f"\"{head}\" is {numw}, so the verb must be {numw}.",
             f"\"{correct}\" is the only {numw} verb."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, passage=passage, stem=STEM, solution_steps=steps,
                 hint="Cross out the describing phrase between the subject and the blank. What is the subject?")


# (sentence with blank, antecedent, number)
PRONOUN_ITEMS = [
    ("The museum reopened last spring, and ______ new wing now holds the city's textile collection.", "museum", "sg"),
    ("Hummingbirds can beat ______ wings more than fifty times per second.", "Hummingbirds", "pl"),
    ("The committee announced that ______ final report would be released in June.", "committee", "sg"),
    ("The twins founded a bakery, and ______ sourdough soon became famous across the region.", "twins", "pl"),
    ("The river changes course every few decades, so ______ banks are mapped regularly.", "river", "sg"),
    ("Sea turtles return to the beaches where ______ were born to lay eggs.", "Sea turtles", "pl_subj"),
    ("The orchestra will tour Asia next year to celebrate ______ hundredth anniversary.", "orchestra", "sg"),
    ("The volunteers cleaned the park, and the city thanked them for ______ work.", "volunteers", "pl"),
    ("The company redesigned ______ logo after receiving feedback from customers.", "company", "sg"),
    ("Glaciers carve valleys as ______ slowly move downhill.", "Glaciers", "pl_subj"),
    ("The tree loses ______ leaves earlier than other species in the area.", "tree", "sg"),
    ("Early astronomers recorded ______ observations on clay tablets.", "astronomers", "pl"),
    ("The library extended ______ hours during final exams.", "library", "sg"),
    ("The scientists published ______ findings in a leading journal.", "scientists", "pl"),
    ("The city council postponed ______ vote on the new budget.", "council", "sg"),
    ("Penguins huddle together to protect ______ chicks from the cold.", "Penguins", "pl"),
    ("Each spring, the river floods ______ banks and enriches the surrounding soil.", "river", "sg"),
    ("The athletes thanked ______ coach after the final game of the season.", "athletes", "pl"),
]


@register(RW, D, "Form, Structure, and Sense")
def pronoun_agreement(rng, diff):
    text, ante, kind = rng.choice(PRONOUN_ITEMS)
    if kind == "pl_subj":
        correct = "they"
        wrong = [("it", f"\"{ante}\" is plural, so it needs a plural pronoun."),
                 ("they're", "\"They're\" means \"they are,\" which doesn't fit the sentence."),
                 ("its", "\"Its\" is a singular possessive; the blank needs a plural subject pronoun."),
                 ("their", "\"Their\" is possessive; the blank needs a subject pronoun.")]
    elif kind == "sg":
        correct = "its"
        wrong = [("their", f"\"{ante}\" is a singular noun, so it takes the singular possessive \"its.\""),
                 ("it's", "\"It's\" means \"it is\"; the blank needs a possessive."),
                 ("they're", "\"They're\" means \"they are\" and is plural."),
                 ("its'", "\"Its'\" is not a word.")]
    else:
        correct = "their"
        wrong = [("its", f"\"{ante}\" is plural, so it takes the plural possessive \"their.\""),
                 ("they're", "\"They're\" means \"they are\"; the blank needs a possessive."),
                 ("there", "\"There\" refers to a place, not possession."),
                 ("it's", "\"It's\" means \"it is\" and is singular.")]
    steps = [f"The pronoun refers to \"{ante}.\"",
             f"\"{ante}\" is {'singular' if kind == 'sg' else 'plural'}, and the sentence needs a {'possessive' if kind != 'pl_subj' else 'subject'} pronoun.",
             f"So the answer is \"{correct}.\""]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, passage=text, stem=STEM, solution_steps=steps,
                 hint="What noun does the pronoun refer to? Is it singular or plural?")


# (sentence with blank, correct, [wrong forms], time clue, tense name)
TENSE_ITEMS = [
    ("In 1928, Alexander Fleming ______ that mold had killed the bacteria in one of his dishes.", "noticed", ["notices", "will notice", "has noticed"], "In 1928", "simple past"),
    ("Next year, the observatory ______ a telescope that can detect much fainter galaxies.", "will install", ["installed", "has installed", "had installed"], "Next year", "future"),
    ("When the dam was completed in 1936, it ______ the largest concrete structure in the world.", "was", ["is", "will be", "has been"], "in 1936", "simple past"),
    ("By the time the rescue team arrived, the storm ______ most of the trail.", "had washed away", ["washes away", "will wash away", "has washed away"], "By the time the rescue team arrived", "past perfect"),
    ("In 2015, the council voted to expand the park, and construction ______ the following spring.", "began", ["begins", "will begin", "has begun"], "In 2015 ... the following spring", "simple past"),
    ("Starting next semester, students ______ able to borrow laptops from the library.", "will be", ["were", "have been", "had been"], "Starting next semester", "future"),
    ("During the 1600s, Dutch merchants ______ spices from ports across the Indian Ocean.", "imported", ["import", "will import", "have imported"], "During the 1600s", "simple past"),
    ("Before she published her first novel, the author ______ as a journalist for ten years.", "had worked", ["works", "will work", "has worked"], "Before she published", "past perfect"),
    ("Later this month, the museum ______ an exhibit on early photography.", "will open", ["opened", "has opened", "had opened"], "Later this month", "future"),
    ("In 1953, Edmund Hillary and Tenzing Norgay ______ the summit of Mount Everest.", "reached", ["reach", "will reach", "have reached"], "In 1953", "simple past"),
    ("In 1990, the Hubble Space Telescope ______ into orbit aboard the space shuttle Discovery.", "was launched", ["is launched", "will be launched", "has been launched"], "In 1990", "simple past"),
    ("Next spring, the city ______ a new bike lane along the river.", "will build", ["built", "has built", "had built"], "Next spring", "future"),
    ("By the time the firefighters arrived, the neighbors ______ the fire with garden hoses.", "had put out", ["puts out", "will put out", "have put out"], "By the time the firefighters arrived", "past perfect"),
    ("In 1879, Thomas Edison ______ a long-lasting electric light bulb.", "demonstrated", ["demonstrates", "will demonstrate", "has demonstrated"], "In 1879", "simple past"),
    ("Tomorrow, the students ______ their science projects to a panel of judges.", "will present", ["presented", "have presented", "had presented"], "Tomorrow", "future"),
]


@register(RW, D, "Form, Structure, and Sense")
def verb_tense(rng, diff):
    text, correct, wrongs, clue, tense = rng.choice(TENSE_ITEMS)
    notes_for = {
        "has": "Present perfect can't be used with a specific completed past time.",
        "have": "Present perfect can't be used with a specific completed past time.",
        "will": "Future tense doesn't match the time the sentence describes.",
        "had": "Past perfect is for an action before another past action; this one is in the future.",
    }
    wrong = []
    for w in wrongs:
        why = notes_for.get(w.split()[0], "Present tense doesn't match the time the sentence describes.")
        if w.split()[0] in ("has", "have") and tense == "future":
            why = "Present perfect describes something already done; the sentence is about the future."
        if w.split()[0] in ("has", "have") and tense == "past perfect":
            why = "Present perfect doesn't fit; the action finished before another past event."
        if w.split()[0] not in notes_for and not w.startswith("will") and tense == "future":
            why = "Past tense doesn't match the future time clue."
        wrong.append((w, why))
    steps = [f"The time clue is \"{clue}.\"", f"That calls for the {tense} tense.", f"\"{correct}\" is in the {tense} tense."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, passage=text, stem=STEM, solution_steps=steps,
                 hint="Look for words that tell you when the action happens.")


# (sentence with blank, correct, wrongs) for possessives and plurals
POSSESSIVE_ITEMS = [
    ("Researchers from four universities pooled their data, and the ______ combined results revealed a clear pattern.", "universities'", ["university's", "universities", "universitys'"]),
    ("The museum announced that the ______ newest exhibit would focus on ancient textiles.", "museum's", ["museums'", "museums", "museum"]),
    ("Both ______ proposals for the new library included a rooftop garden.", "architects'", ["architect's", "architects", "architects's"]),
    ("The ______ final chapter was written decades after the rest of the book.", "novel's", ["novels'", "novels", "novel"]),
    ("The three ______ reports agreed that the bridge needed repairs.", "inspectors'", ["inspector's", "inspectors", "inspectors's"]),
    ("A single ______ nest can contain more than a hundred thousand ants.", "colony's", ["colonies'", "colonies", "colonys'"]),
    ("All five ______ recordings were later released as a single album.", "musicians'", ["musician's", "musicians", "musicians's"]),
    ("The ______ main argument is that cities should invest in public transit.", "author's", ["authors'", "authors", "author"]),
    ("The two ______ experiments produced nearly identical results.", "laboratories'", ["laboratory's", "laboratories", "laboratorys'"]),
    ("The ______ newest recruit had trained as an engineer.", "team's", ["teams'", "teams", "team"]),
    ("All four ______ entries were displayed in the lobby.", "students'", ["student's", "students", "students's"]),
    ("The ______ thick fur helps it survive winters in the mountains.", "animal's", ["animals'", "animals", "animal"]),
]


@register(RW, D, "Form, Structure, and Sense")
def possessives(rng, diff):
    text, correct, wrongs = rng.choice(POSSESSIVE_ITEMS)
    plural_owner = correct.endswith("s'")
    wrong = []
    for w in wrongs:
        if not ("'" in w):
            why = "The word needs an apostrophe to show possession; without one it is just a plural (or singular) noun."
        elif w.endswith("s's"):
            why = "A plural noun ending in s takes only an apostrophe, not apostrophe + s."
        elif w.endswith("ys'"):
            why = "That is not a correct spelling of the plural possessive."
        elif plural_owner:
            why = "This is the singular possessive, but the sentence refers to more than one owner."
        else:
            why = "This is the plural possessive, but the sentence refers to only one owner."
        wrong.append((w, why))
    steps = ["The noun in the blank owns the thing that follows, so it must be possessive.",
             f"The sentence refers to {'more than one' if plural_owner else 'one'} owner, so use the {'plural' if plural_owner else 'singular'} possessive.",
             f"\"{correct}\" is correct."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    ensure(correct in ch)
    return mcq_q(ch, letter, notes, passage=text, stem=STEM, solution_steps=steps,
                 hint="Does the word show ownership? How many owners are there?")

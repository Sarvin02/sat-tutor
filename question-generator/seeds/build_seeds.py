"""Hand-written, original Reading & Writing items for the passage-based skills a
template can't verify. They serve three jobs:
  1. gold examples for the teacher-model prompts (rw_llm.py uses them as few-shot),
  2. part of the held-out eval set (never trained on, see generate.py --seed-items),
  3. a style reference for the hand-checked sample review.

Run:  python seeds/build_seeds.py   -> writes seeds/rw_seed_items.jsonl
Add your own items here as you write them; aim for a few per skill per difficulty.
"""
import json
from pathlib import Path

RW = "Reading and Writing"
WIC_STEM = "Which choice completes the text with the most logical and precise word or phrase?"

ITEMS = [
    # ---------------- Craft and Structure: Words in Context ----------------
    dict(domain="Craft and Structure", skill="Words in Context", difficulty="medium",
         passage=("In her study of rural libraries, sociologist Mara Okafor found that the buildings served functions far beyond "
                  "lending books. Residents used them to apply for jobs, attend tax workshops, and cool off during heat waves. "
                  "For many towns, Okafor concluded, the library had become ______ to daily life, a place whose absence would be felt immediately."),
         stem=WIC_STEM, choices=["incidental", "integral", "adjacent", "antagonistic"], answer="B",
         solution_steps=["The text lists many essential uses and says the library's absence \"would be felt immediately.\"",
                         "So the blank needs a word meaning essential or central.",
                         "\"Integral\" means essential to the whole."],
         distractor_notes={"A": "\"Incidental\" means minor or secondary, the opposite of what the text describes.",
                           "C": "\"Adjacent\" means physically next to; the text is about importance, not location.",
                           "D": "\"Antagonistic\" means hostile; nothing suggests the library works against daily life."}),
    dict(domain="Craft and Structure", skill="Words in Context", difficulty="hard",
         passage=("Although the committee's report ran to nearly two hundred pages, its recommendations were notably ______: "
                  "each one named a specific agency, a deadline, and a budget, leaving little room for differing interpretations."),
         stem=WIC_STEM, choices=["ambiguous", "tentative", "concrete", "lavish"], answer="C",
         solution_steps=["The colon introduces an explanation of the blank: each recommendation names an agency, a deadline and a budget.",
                         "That describes recommendations that are specific and definite.",
                         "\"Concrete\" means specific and definite."],
         distractor_notes={"A": "\"Ambiguous\" means open to more than one interpretation; the text says the opposite.",
                           "B": "\"Tentative\" means not certain; naming deadlines and budgets shows commitment, not hesitation.",
                           "D": "\"Lavish\" means extravagant; the text is about precision, not generosity. The contrast with the report's length is a trap."}),
    # ---------------- Craft and Structure: Text Structure and Purpose ----------------
    dict(domain="Craft and Structure", skill="Text Structure and Purpose", difficulty="easy",
         passage=("Many people picture glaciers as unmoving masses of ice. In fact, glaciers flow. Under the pressure of their own weight, "
                  "the ice slowly deforms and slides downhill, carrying rocks and soil with it. Some glaciers in Greenland move more than "
                  "thirty meters per day, fast enough that researchers can see markers on the ice shift over a single afternoon."),
         stem="Which choice best describes the overall structure of the text?",
         choices=["It presents a common belief about glaciers and then offers information that corrects it.",
                  "It describes how glaciers form and then explains why they melt.",
                  "It introduces a debate among researchers and then argues for one side.",
                  "It lists several features of glaciers in Greenland in order of importance."],
         answer="A",
         solution_steps=["The first sentence gives a common belief (glaciers don't move).",
                         "\"In fact, glaciers flow\" corrects it, and the rest of the text supports the correction with how and how fast they move.",
                         "So the structure is belief, then correction."],
         distractor_notes={"B": "The text doesn't discuss how glaciers form or why they melt.",
                           "C": "No debate among researchers is described; the researchers simply observe movement.",
                           "D": "Greenland appears only as one example of speed; there is no ranked list."}),
    dict(domain="Craft and Structure", skill="Text Structure and Purpose", difficulty="medium",
         passage=("When the town of Harlow replaced its streetlights with LED bulbs in 2019, officials expected only lower energy bills. "
                  "They did not anticipate that residents would report sleeping better, or that local amateur astronomers would complain that "
                  "the new lights scattered more blue light into the night sky. The project's effects, it turned out, reached well beyond the electric bill."),
         stem="Which choice best states the main purpose of the text?",
         choices=["To argue that towns should not replace older streetlights with LED bulbs",
                  "To explain how LED bulbs use less energy than older bulbs",
                  "To show that a change had consequences beyond those that were planned",
                  "To describe complaints that astronomers in many cities have made about light pollution"],
         answer="C",
         solution_steps=["Officials expected one outcome (lower bills).",
                         "The text then lists two unexpected outcomes, one good and one bad, and ends by saying the effects reached \"well beyond the electric bill.\"",
                         "The purpose is to show unplanned consequences of a change."],
         distractor_notes={"A": "The text mentions both a benefit and a drawback and takes no side on whether towns should switch.",
                           "B": "Energy savings are mentioned only as the expectation; the text never explains how LEDs save energy.",
                           "D": "Only Harlow's local astronomers are mentioned, as one of several effects; it's a detail, not the purpose."}),
    # ---------------- Craft and Structure: Cross-Text Connections ----------------
    dict(domain="Craft and Structure", skill="Cross-Text Connections", difficulty="medium",
         passage=("Text 1\nSome economists argue that raising the minimum wage reduces employment, because businesses facing higher labor costs "
                  "will hire fewer workers. In this view, the workers the policy is meant to help may end up losing hours or jobs.\n\n"
                  "Text 2\nEconomist Lena Varga compared pairs of neighboring counties on opposite sides of state borders, where one state had raised "
                  "its minimum wage and the other had not. Varga found no significant difference in employment between the paired counties, "
                  "suggesting that businesses adjusted in other ways, such as slightly raising prices or keeping workers longer."),
         stem="Based on the texts, how would Varga (Text 2) most likely respond to the argument in Text 1?",
         choices=["By noting that her findings do not show the drop in employment that the argument predicts",
                  "By agreeing that higher labor costs always cause businesses to cut workers' hours",
                  "By arguing that minimum wage increases mainly benefit business owners",
                  "By pointing out that the economists in Text 1 used the same county data that she used"],
         answer="A",
         solution_steps=["Text 1 predicts that a higher minimum wage reduces employment.",
                         "Varga found no significant difference in employment where the wage rose.",
                         "So she would say her evidence doesn't show the predicted drop."],
         distractor_notes={"B": "Varga's findings go against this; she found no significant employment difference.",
                           "C": "Neither text says who benefits most; this is not supported.",
                           "D": "Nothing says what data the economists in Text 1 used."}),
    dict(domain="Craft and Structure", skill="Cross-Text Connections", difficulty="easy",
         passage=("Text 1\nResearchers once described humans as the only tool-making species. The ability to shape objects for a purpose was "
                  "seen as a clear line separating people from all other animals.\n\n"
                  "Text 2\nField observations have complicated that view. Chimpanzees strip leaves from twigs to fish for termites, and some crows "
                  "bend twigs into hooks to pull insects from bark. Such behavior suggests that tool making is not unique to humans, even though "
                  "humans make tools of far greater complexity."),
         stem="Based on the texts, how would the author of Text 2 most likely respond to the view described in Text 1?",
         choices=["By agreeing that tool making clearly separates humans from all other animals",
                  "By arguing that observations of animals undermine the idea that only humans make tools",
                  "By claiming that chimpanzees and crows make tools as complex as those humans make",
                  "By suggesting that researchers should stop studying tool use in animals"],
         answer="B",
         solution_steps=["Text 1 describes the view that only humans make tools.",
                         "Text 2 gives examples of animals making tools and says tool making \"is not unique to humans.\"",
                         "So the author would say those observations undermine the view."],
         distractor_notes={"A": "Text 2 directly challenges this view.",
                           "C": "Text 2 says humans make tools of \"far greater complexity.\"",
                           "D": "Text 2 relies on studying animal tool use; it doesn't suggest stopping."}),
    # ---------------- Information and Ideas: Central Ideas and Details ----------------
    dict(domain="Information and Ideas", skill="Central Ideas and Details", difficulty="easy",
         passage=("Urban heat islands form when cities replace vegetation with pavement and buildings that absorb and hold heat. As a result, "
                  "downtown areas can be several degrees warmer than surrounding suburbs, especially at night. Some cities are responding by "
                  "planting street trees, painting roofs white, and replacing asphalt lots with surfaces that stay cooler. Early results suggest "
                  "that these changes, though modest on their own, can together lower neighborhood temperatures noticeably."),
         stem="Which choice best states the main idea of the text?",
         choices=["Painting roofs white is the most effective way to cool a city.",
                  "Suburbs are usually warmer than downtown areas, especially at night.",
                  "Cities are trying several measures to counter the extra heat caused by urban surfaces, and these measures appear to help.",
                  "Urban heat islands are caused mainly by heat from cars and air conditioners."],
         answer="C",
         solution_steps=["The text explains what causes urban heat islands, then describes how cities respond and that the responses appear to work.",
                         "The main idea must cover both the problem and the promising responses.",
                         "Choice C does that."],
         distractor_notes={"A": "White roofs are one of several measures; the text never ranks them.",
                           "B": "The text says downtown areas are warmer than suburbs, not the reverse.",
                           "D": "The text attributes the heat to pavement and buildings, not cars or air conditioners."}),
    dict(domain="Information and Ideas", skill="Central Ideas and Details", difficulty="medium",
         passage=("The following text is from a short story. Nadia has just moved to a new city.\n\n"
                  "Nadia unpacked the boxes slowly, as if each one might contain something she had forgotten to miss. Her grandmother's teapot, "
                  "chipped at the spout. A stack of postcards from friends who had promised to visit. At the bottom of the last box she found the key "
                  "to her old apartment, and she held it for a long moment before setting it on the windowsill, where the morning light caught its edges."),
         stem="Which choice best states the main idea of the text?",
         choices=["Nadia is eager to get rid of belongings from her old home.",
                  "Unpacking stirs up Nadia's memories of the life she has left behind.",
                  "Nadia is upset that her friends have not visited her new home yet.",
                  "Nadia realizes that she lost something valuable during the move."],
         answer="B",
         solution_steps=["Nadia unpacks \"slowly,\" and each object (teapot, postcards, old key) is tied to her past.",
                         "She holds the key \"for a long moment,\" showing reflection.",
                         "The main idea is that unpacking brings up memories of her old life."],
         distractor_notes={"A": "She handles the objects with care and keeps the key on the windowsill; nothing suggests getting rid of them.",
                           "C": "The friends \"promised to visit,\" but the text shows no frustration about it.",
                           "D": "Nothing is described as lost; she finds everything she unpacks."}),
    # ---------------- Information and Ideas: Command of Evidence (Textual) ----------------
    dict(domain="Information and Ideas", skill="Command of Evidence (Textual)", difficulty="medium",
         passage=("Biologist Teresa Lim hypothesizes that songbirds of a certain species sing at a higher pitch in cities than in the countryside "
                  "because low-pitched songs are drowned out by the low rumble of traffic."),
         stem="Which finding, if true, would most directly support Lim's hypothesis?",
         choices=["Rural birds of the species sing more often in the morning than in the evening.",
                  "In cities, birds of the species sang at a higher pitch on weekdays with heavy traffic than on quiet holidays.",
                  "Urban birds of the species tend to have slightly longer beaks than rural birds.",
                  "Some urban birds of the species sing at a lower pitch than rural birds of the species."],
         answer="B",
         solution_steps=["Lim's hypothesis links higher pitch to traffic noise.",
                         "The strongest support would show pitch rising when traffic noise rises, with other things held the same.",
                         "Choice B shows exactly that: same city birds, higher pitch on heavy-traffic days."],
         distractor_notes={"A": "Timing of rural singing has nothing to do with traffic or pitch.",
                           "C": "Beak length is not connected to the hypothesis about traffic noise.",
                           "D": "This would weaken the hypothesis, not support it."}),
    dict(domain="Information and Ideas", skill="Command of Evidence (Textual)", difficulty="hard",
         passage=("A team of education researchers claims that a new reading program raised students' test scores mainly because of its daily "
                  "small-group sessions, in which a teacher works closely with four or five students at a time."),
         stem="Which finding, if true, would most directly weaken the researchers' claim?",
         choices=["Students in the program said that they enjoyed the small-group sessions.",
                  "Test scores rose the most among students who attended the most small-group sessions.",
                  "Teachers needed two weeks of training before they could lead the small-group sessions.",
                  "Schools that used the program's books and lessons without the small-group sessions saw the same score gains."],
         answer="D",
         solution_steps=["The claim credits the small-group sessions for the gains.",
                         "To weaken it, show the gains happen even without those sessions.",
                         "Choice D shows equal gains without the small-group sessions, so something else must explain them."],
         distractor_notes={"A": "Enjoyment says nothing about whether the sessions caused the score gains.",
                           "B": "This supports the claim: more sessions, bigger gains.",
                           "C": "Training time is irrelevant to whether the sessions raised scores."}),
    # ---------------- Information and Ideas: Inferences ----------------
    dict(domain="Information and Ideas", skill="Inferences", difficulty="hard",
         passage=("Archaeologists excavating a coastal settlement found fish bones in nearly every household's trash pit from the period 800 to "
                  "1100 CE. In pits dating from after 1100 CE, however, fish bones are rare, while bones of sheep and goats become common. Pollen "
                  "samples from the same layers show no major change in the area's plant life. These findings suggest that ______"),
         stem="Which choice most logically completes the text?",
         choices=["the settlement was abandoned shortly after 1100 CE.",
                  "residents stopped eating fish because the local plants they depended on disappeared.",
                  "the change in diet after 1100 CE was probably not caused by a change in local vegetation.",
                  "sheep and goats were already common in the area before 800 CE."],
         answer="C",
         solution_steps=["The diet shifted from fish to sheep and goats after 1100 CE.",
                         "The pollen shows the plant life did not change much in that time.",
                         "So a change in vegetation is unlikely to explain the shift, which is choice C."],
         distractor_notes={"A": "Trash pits from after 1100 CE exist, so people were still living there.",
                           "B": "The pollen evidence says the plant life did not change.",
                           "D": "Nothing in the text describes animals before 800 CE; the early pits are full of fish bones."}),
    dict(domain="Information and Ideas", skill="Inferences", difficulty="medium",
         passage=("In a study of 120 houseplants, a researcher found that plants watered once a week grew taller than plants watered every day. "
                  "However, every plant in the study was a succulent, a type of plant that stores water in its leaves. The researcher therefore "
                  "cautioned that ______"),
         stem="Which choice most logically completes the text?",
         choices=["succulents should be watered every day to grow as tall as possible.",
                  "how often a plant is watered has no effect on how tall it grows.",
                  "plants that are watered once a week are more likely to be succulents.",
                  "the results may not apply to types of plants that do not store water in their leaves."],
         answer="D",
         solution_steps=["\"However\" introduces a limitation: every plant studied was a succulent.",
                         "A careful researcher would warn that the result might not hold for other kinds of plants.",
                         "Choice D states that limitation."],
         distractor_notes={"A": "This contradicts the finding that weekly watering produced taller plants.",
                           "B": "The study did find an effect of watering frequency.",
                           "C": "This reverses cause and effect; the plants were chosen as succulents, not made into them by watering."}),
]


def main():
    out = Path(__file__).with_name("rw_seed_items.jsonl")
    with out.open("w", encoding="utf-8") as f:
        for i, it in enumerate(ITEMS):
            assert len(it["choices"]) == 4 and it["answer"] in "ABCD"
            assert set(it["distractor_notes"]) == set("ABCD") - {it["answer"]}
            rec = dict(section=RW, format="mcq", source="seed-handwritten", id=f"seed:{i}",
                       template_id=f"seed.{it['skill']}", **it)
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(f"wrote {len(ITEMS)} items to {out}")


if __name__ == "__main__":
    main()

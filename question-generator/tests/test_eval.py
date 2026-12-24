#!/usr/bin/env python3
"""Checks for eval.py's scoring. Run from question-generator/:  python -m unittest discover tests

The last class replays the saved v2 results, whose answers were checked by hand, so a change to the
scoring rules can't silently change the published numbers.
"""
import csv
import io
import json
import sys
import threading
import unittest
from contextlib import redirect_stdout
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT.parent / "results"
sys.path.insert(0, str(ROOT))
import eval as ev  # noqa: E402


def grid(answer, accepted=None):
    return {"format": "spr", "answer": answer, "accepted_answers": accepted or [answer]}


def mcq(answer, choices=("$-6$", "$-3$", "$-2$", "$6$")):
    return {"format": "mcq", "answer": answer, "choices": list(choices)}


class ValueCorrect(unittest.TestCase):
    def ok(self, q, reply):
        self.assertTrue(ev.value_correct(q, reply), reply)

    def bad(self, q, reply):
        self.assertFalse(ev.value_correct(q, reply), reply)

    def test_clean_answer_line(self):
        self.ok(grid("15"), "f = 15\n\nAnswer: 15")
        self.bad(grid("15"), "f = 14\n\nAnswer: 14")

    def test_letter_on_a_grid_in_uses_the_value_in_the_work(self):
        self.ok(grid("4"), "The y-intercept is $ 4 $.\n\nAnswer: C")
        self.bad(grid("4"), "The y-intercept is $ 5 $.\n\nAnswer: C")

    def test_a_number_on_the_answer_line_beats_the_work(self):
        self.bad(grid("4"), "First I get 4.\n\nAnswer: 7")

    def test_variable_and_doubled_label(self):
        self.ok(grid("-1"), "Answer: $ b = -1 $")
        self.ok(grid("15"), "Answer: Answer: 15")

    def test_latex_fractions(self):
        self.ok(grid("9/40", ["9/40", "0.225", ".225"]), "Answer: A. $\\frac{9}{40}$")
        self.ok(grid("-9/40"), "Answer: $-\\frac{9}{40}$")

    def test_boxed_answers(self):
        self.ok(mcq("A"), "### Final Answer:\n$$\n\\boxed{\\text{A) } -6}\n$$")
        self.ok(mcq("C"), "$$\n\\boxed{C}\n$$")
        self.ok(mcq("A"), "$$\n\\boxed{-6}\n$$")
        self.bad(mcq("A"), "$$\n\\boxed{6}\n$$")
        self.ok(grid("7"), "The positive solution is \\boxed{7}, and the other is -4.")

    def test_wrong_letter_is_wrong_even_if_the_work_is_right(self):
        self.bad(mcq("A"), "So k = -6.\n\nAnswer: B")

    def test_longer_decimal_than_the_grid_allows_is_the_right_value(self):
        self.ok(grid("117/7", ["117/7", "16.71"]), "Answer: 16.714")
        self.bad(grid("117/7", ["117/7", "16.71"]), "Answer: 17")
        self.bad(grid("165/2", ["165/2", "82.5"]), "Answer: 0.825")

    def test_hidden_thinking_is_ignored(self):
        self.bad(grid("4"), "<think>it is 4\nAnswer: 4</think>")

    def test_empty_reply(self):
        self.bad(grid("4"), "")
        self.bad(mcq("A"), "")


class Sample(unittest.TestCase):
    def test_sample_is_fixed_and_keeps_every_hand_written_item(self):
        qs = [{"id": str(i), "source": "programmatic"} for i in range(400)]
        qs += [{"id": f"h{i}", "source": "seed-handwritten"} for i in range(12)]
        a, b = ev.pick_sample(qs, 100), ev.pick_sample(qs, 100)
        self.assertEqual([q["id"] for q in a], [q["id"] for q in b])
        self.assertEqual(len(a), 100)
        self.assertEqual(sum(q["id"].startswith("h") for q in a), 12)


class Request(unittest.TestCase):
    """Runs a real request against a tiny local server and looks at what was sent."""

    def ask(self, think):
        seen = {}

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                seen.update(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
                body = json.dumps({"choices": [{"finish_reason": "length",
                                                "message": {"content": "Answer: 4", "reasoning": "hmm"}}]}).encode()
                self.send_response(200)
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *a):
                pass

        srv = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            reply = ev.call(f"http://127.0.0.1:{srv.server_port}/v1@m", "hi", 50, think)
        finally:
            srv.shutdown()
            srv.server_close()
        return seen, reply

    def test_thinking_off(self):
        sent, reply = self.ask(False)
        self.assertEqual(sent["reasoning_effort"], "none")
        self.assertEqual(sent["temperature"], 0)
        self.assertEqual(reply, {"text": "Answer: 4", "thinking": "hmm", "cut_off": True})

    def test_thinking_on(self):
        sent, _ = self.ask(True)
        self.assertNotEqual(sent["reasoning_effort"], "none")
        self.assertGreater(sent["temperature"], 0)


@unittest.skipUnless((RESULTS / "base.json").exists(), "saved results not here")
class SavedResults(unittest.TestCase):
    def rows(self, name):
        qs = {q["id"]: q for q in ev.load_questions(ROOT / "data" / "questions_test.jsonl")}
        rows = json.loads((RESULTS / name).read_text(encoding="utf-8"))["rows"]
        return [(qs[r["id"]], r) for r in rows]

    def test_agrees_with_the_hand_check_of_the_base_model(self):
        by_hand = {r["id"] for r in csv.DictReader((RESULTS / "base-value-credit.csv").read_text(encoding="utf-8").splitlines())}
        found = {r["id"] for q, r in self.rows("base.json") if ev.value_correct(q, r["reply"]) and not r["correct"]}
        # The one extra item answered 16.714, which is right but one digit too long for the SAT grid.
        self.assertEqual(found - by_hand, {i for i in found if "center_spread" in i})
        self.assertEqual(by_hand - found, set())

    def test_right_answers_stay_right(self):
        for name in ("base.json", "finetuned-v2.json"):
            for q, r in self.rows(name):
                if r["correct"]:
                    self.assertTrue(ev.value_correct(q, r["reply"]), r["id"])

    def test_compare_rescores_old_files(self):
        out = io.StringIO()
        with redirect_stdout(out):
            ev.compare([RESULTS / "base.json", RESULTS / "finetuned-v2.json"], ROOT / "data" / "questions_test.jsonl")
        self.assertIn("RIGHT VALUE", out.getvalue())
        self.assertIn("91.0%", out.getvalue())


if __name__ == "__main__":
    unittest.main()

"""Checks for satgen/checks.py. The templates themselves don't all pass it yet (see the PR)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from satgen.checks import problems  # noqa: E402


class Checker(unittest.TestCase):
    def test_finds_wrong_arithmetic(self):
        self.assertTrue(problems(["So $3(4) + 2 = 15$."]))
        self.assertTrue(problems(["$\\frac{3}{4} \\times 8 = 5$"]))
        self.assertTrue(problems(["$\\sqrt{49} = 6$"]))
        self.assertTrue(problems(["$x = 6 - 2 = 3$"]))

    def test_accepts_right_arithmetic(self):
        for s in ["$3(4) + 2 = 12 + 2 = 14$", "$-\\frac{5}{3}(3) = -5$", "$(-2)^3 = -8$", "$x = 6 - 2 = 4$", "$1,200 + 60 = 1,260$",
                  "$2(3)\\pi = 6\\pi$", "$-3^2 = -9$", "$x \\le 5$", "$2x + 3 = 7$", "costs \\$5, then $2 + 2 = 4$"]:
            self.assertEqual(problems([s]), [], s)

    def test_finds_skipped_work(self):
        self.assertTrue(problems(["$(-2)^3 + 3(-2)^2 - 4(-2) + 5 = 17$"]))
        self.assertTrue(problems(["$27 \\times 14 = 378$"]))
        self.assertEqual(problems(["$27 \\times 14 = 27 \\times 10 + 27 \\times 4 = 270 + 108 = 378$"]), [])


if __name__ == "__main__":
    unittest.main()

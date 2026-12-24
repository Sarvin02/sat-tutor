// The eight areas the digital SAT tests. `weight` is the area's rough share of its section
// (in percent) and `tip` is study advice; both match question-generator/satgen/formats.py.
export const MATH = 'Math';
export const RW = 'Reading and Writing';

export const DOMAINS = [
  { name: 'Algebra', section: MATH, weight: 35, tip: 'Drill linear equations, systems, and turning word problems into equations.' },
  { name: 'Advanced Math', section: MATH, weight: 35, tip: 'Practice quadratics, exponential models and function notation.' },
  { name: 'Problem-Solving and Data Analysis', section: MATH, weight: 15, tip: 'Work on percentages, rates, unit conversions, tables and scatterplots.' },
  { name: 'Geometry and Trigonometry', section: MATH, weight: 15, tip: 'Review area and volume, right-triangle trig, and circle equations.' },
  { name: 'Information and Ideas', section: RW, weight: 26, tip: 'Practice finding the main idea and matching evidence to a claim.' },
  { name: 'Craft and Structure', section: RW, weight: 28, tip: 'Build vocabulary in context, and practice spotting a text’s purpose and structure.' },
  { name: 'Expression of Ideas', section: RW, weight: 20, tip: 'For transitions, name how the two sentences relate before you look at the choices.' },
  { name: 'Standard English Conventions', section: RW, weight: 26, tip: 'Learn the rules for joining clauses, subject-verb agreement and possessives.' },
];

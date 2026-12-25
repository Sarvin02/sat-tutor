// The models a student can download. To try a different one, change this file only.
//
//   id     the Hugging Face repo, which must hold ONNX files (the browser-ready format)
//   dtype  how tightly the numbers are packed: q4f16 = 4-bit weights with 16-bit math,
//          q4 = 4-bit weights with 32-bit math. Some graphics chips can't do 16-bit math, so
//          `fallback` names what they get instead; without one the model is hidden for them.
//   bytes  approximate download size, shown before anything is downloaded
//   stock  true while this is an untrained public model and not SAT Coach's own
export const MODELS = [
  {
    id: 'onnx-community/Qwen3-1.7B-ONNX',
    name: 'Standard',
    about: 'Qwen3 1.7B. The better tutor of the two. Needs about 2 GB of free graphics memory.',
    dtype: 'q4f16',
    bytes: 1.44e9,
    stock: true,
  },
  {
    id: 'onnx-community/Qwen3-0.6B-ONNX',
    name: 'Light',
    about: 'Qwen3 0.6B. Quicker to download and runs on more computers, but makes more mistakes.',
    dtype: 'q4f16',
    bytes: 0.58e9,
    fallback: { dtype: 'q4', bytes: 0.93e9 },
    stock: true,
  },
];

/** The models this computer can run, with the right format chosen for each. */
export function modelsFor({ halfPrecision }) {
  return MODELS.flatMap(({ fallback, ...model }) => {
    if (halfPrecision || model.dtype === 'q4') return [model];
    return fallback ? [{ ...model, ...fallback }] : [];
  });
}

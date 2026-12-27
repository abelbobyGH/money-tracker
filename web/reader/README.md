# The bill reader

These files read the text in a photo of a bill, on the phone. `js/reader.js` uses them. They are not changed from the originals, only renamed.

| File | Where it is from | SHA-256 |
| --- | --- | --- |
| `ort.wasm.min.mjs` | onnxruntime-web 1.22.0, `dist/ort.wasm.min.mjs` | `6ef726f355b791129f7ddf3f62e7877a16b9b777abe87004b8ab306e6b9cf265` |
| `ort-wasm-simd-threaded.mjs` | onnxruntime-web 1.22.0, `dist/ort-wasm-simd-threaded.mjs` | `30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8` |
| `ort-wasm-simd-threaded.wasm` | onnxruntime-web 1.22.0, `dist/ort-wasm-simd-threaded.wasm` | `71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4` |
| `find.onnx` | monkt/paddleocr-onnx, `detection/v3/det.onnx` | `ee40e80071ba3a320d4efda75f3e22047a7d049e9bf7bcaaf9daea23fc21b935` |
| `read.onnx` | monkt/paddleocr-onnx, `languages/english/rec.onnx` | `4e16deb22c4da6468bdca539b2cd3c8687825538b67109177c47d359ab994cd7` |
| `letters.txt` | monkt/paddleocr-onnx, `languages/english/dict.txt` | `e025a66d31f327ba0c232e03f407ae8d105e1e709e7ccb3f408aa778c24e70d6` |

ONNX Runtime (https://onnxruntime.ai, copyright Microsoft Corporation) is under the MIT licence: `LICENSE-onnxruntime.txt`.
The two models and the list of letters are from PaddleOCR (https://github.com/PaddlePaddle/PaddleOCR, copyright PaddlePaddle Authors), converted to ONNX by monkt (https://huggingface.co/monkt/paddleocr-onnx), under the Apache License 2.0: `LICENSE-paddleocr.txt`.

Phones load these 21 MB the first time a photo is read, then keep them. If a file changes, raise the number in `READER` in `sw.js`, and the sizes at the top of `js/reader.js`.

// Room for real hits, cut from a recording: softest first in every list, each brought to the same peak. The numbers are where a take starts, in
// seconds. The touch itself comes 2 ms later. DATA is that recording as base64 FLAC. Without it, as here, synth.js makes the hits.
// Your own go into hits.local.js, in the same form. build.mjs uses that file if it is there, but never for the web.
export const TAKE = 0.170, TOUCH = 0.0020;
export const TAKES = {"you": [0.01, 0.19, 0.37, 0.55, 0.73, 0.91, 1.09, 1.27, 1.45], "foe": [1.63, 1.81, 1.99, 2.17, 2.35, 2.53, 2.71, 2.89, 3.07], "tableNear": [3.25, 3.43, 3.61, 3.79, 3.97, 4.15, 4.33, 4.51, 4.69], "tableFar": [4.87, 5.05, 5.23, 5.41, 5.59, 5.77, 5.95, 6.13, 6.31]};
export const DATA = '';

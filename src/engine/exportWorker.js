import { encodeAnimatedGif } from './gifEncoder.js';

self.onmessage = (event) => {
  const { jobId, width, height, delayCs, frameBuffers, sequenceIndices } = event.data;
  try {
    const uniqueFramesRgba = frameBuffers.map((buf) => new Uint8Array(buf));
    const gifBytes = encodeAnimatedGif({
      width,
      height,
      uniqueFramesRgba,
      sequenceIndices,
      delayCs
    });

    self.postMessage(
      {
        ok: true,
        jobId,
        gifBuffer: gifBytes.buffer
      },
      [gifBytes.buffer]
    );
  } catch (err) {
    self.postMessage({
      ok: false,
      jobId,
      error: err?.message || 'GIF worker encoding failed'
    });
  }
};

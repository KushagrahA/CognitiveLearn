// Mono PCM at the AudioContext rate. Transfer ownership to avoid retaining a recording.
class PCM extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Int16Array(640);
    this.n = 0;
  }
  process(inputs) {
    const data = inputs[0]?.[0];
    if (data)
      for (const f of data) {
        this.buf[this.n++] = Math.round(Math.max(-1, Math.min(1, f)) * 32767);
        if (this.n === 640) {
          this.port.postMessage(this.buf, [this.buf.buffer]);
          this.n = 0;
          this.buf = new Int16Array(640);
        }
      }
    return true;
  }
}
registerProcessor("pcm", PCM);

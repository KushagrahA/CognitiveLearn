"""Private single-process speech engine. No microphones, audio files or network during use."""

import base64
import hashlib
import io
import json
import os
import sys
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[2] / "private/voice"
sources = {
    "model.onnx": (
        "onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/onnx/model.onnx",
        "8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb",
    ),
    "af_heart.bin": (
        "onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/voices/af_heart.bin",
        "d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b",
    ),
}
for name, sha in zip(
    ["config.json", "model.bin", "tokenizer.json", "vocabulary.txt"],
    [
        "f3bc3821e9fc76a27bae538e11ae5b677dcdd352b4600429ce7951d398569aeb",
        "2a166925539a16005f14ff328359f9b9adb9dc4fb631bb3b227526862e93e2ef",
        "929c5252409436dce1b38a75d1abbcb5e132d170d8e324e4e04ed915fa2d22df",
        "ff77588746d3a2595d32ab5b69ffd7b95ce2441ac57533cb66fc3eb575a115cf",
    ],
):
    sources["whisper/" + name] = (
        "Systran/faster-whisper-base.en/resolve/3d3d5dee26484f91867d81cb899cfcf72b96be6c/"
        + name,
        sha,
    )


def verified(p, h):
    if not p.is_file():
        return False
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() == h


def setup(download=False):
    import subprocess

    for filename, (url, sha) in sources.items():
        p = root / filename
        if verified(p, sha):
            continue
        if not download:
            raise RuntimeError("Install voice assets first")
        p.parent.mkdir(parents=True, exist_ok=True)
        tmp = p.with_suffix(".partial")
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "--proto",
                "=https",
                "--max-time",
                "240",
                "--retry",
                "2",
                "-o",
                str(tmp),
                "https://huggingface.co/" + url,
            ],
            check=True,
        )
        if not verified(tmp, sha):
            raise RuntimeError("Model integrity check failed")
        tmp.replace(p)
    envelope = root / "voices.npz"
    tmp = root / ("voices-" + str(os.getpid()) + ".npz")
    np.savez(
        tmp,
        af_heart=np.fromfile(root / "af_heart.bin", dtype="<f4").reshape(-1, 1, 256),
    )
    tmp.replace(envelope)


@lru_cache
def synthesizer():
    from kokoro_onnx import Kokoro

    return Kokoro(str(root / "model.onnx"), str(root / "voices.npz"))


@lru_cache
def recognizer():
    from faster_whisper import WhisperModel

    return WhisperModel(
        str(root / "whisper"),
        device="cpu",
        compute_type="int8",
        cpu_threads=4,
        local_files_only=True,
    )


def handle(data):
    if data["op"] == "speak":
        text = data["text"]
        if not 1 <= len(text) <= 340:
            raise ValueError
        samples, hz = synthesizer().create(
            text.replace("C++", "C plus plus"), voice="af_heart", speed=0.97
        )
        stream = io.BytesIO()
        with wave.open(stream, "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(hz)
            f.writeframes((samples.clip(-1, 1) * 32767).astype("<i2").tobytes())
        return base64.b64encode(stream.getvalue()).decode()
    if data["op"] != "listen":
        raise ValueError
    pcm = (
        np.frombuffer(
            base64.b64decode(data["audio"], validate=True), dtype="<i2"
        ).astype(np.float32)
        / 32768
    )
    if len(pcm) > 16000 * 60:
        raise ValueError
    if len(pcm) < 4000 or np.max(np.abs(pcm)) < 0.006:
        return ""
    segments, _ = recognizer().transcribe(
        pcm,
        language="en",
        beam_size=1,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 420},
        condition_on_previous_text=False,
    )
    return " ".join(s.text.strip() for s in segments if s.no_speech_prob < 0.8)[:2200]


if __name__ == "__main__":
    os.umask(0o077)
    setup("--install" in sys.argv)
    if "--install" in sys.argv:
        print("Local speech assets verified")
        sys.exit()
    for line in sys.stdin:
        try:
            print(json.dumps({"result": handle(json.loads(line))}), flush=True)
        except Exception:  # noqa: BLE001 - Redact all backend errors at the audio IPC boundary.
            print('{"error":"voice unavailable"}', flush=True)
        line = None

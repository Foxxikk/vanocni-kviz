"""Nahraje hlasy do public/hlas. Běží jen při výrobě, kvíz sám přehrává hotové soubory.

  node --experimental-strip-types scripts/hlas/seznam.mts > seznam.json
  python3 scripts/hlas/nahraj.py seznam.json ema omnivoice predloha.wav "přepis předlohy"
  python3 scripts/hlas/nahraj.py seznam.json klara supertonic F5

Hotové nahrávky přeskočí, takže po úpravě otázek stačí spustit znovu. Potřebuje ffmpeg a pip balíček omnivoice,
nebo supertonic. OmniVoice je pod licencí CC BY-NC (jen nekomerčně), Supertonic pod OpenRAIL.
"""
import json, os, re, subprocess, sys, time
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
SAY = json.load(open(os.path.join(ROOT, "scripts/hlas/vyslovnost.json"), encoding="utf8"))
LETTER = dict(A="Á", B="Bé", C="Cé", D="Dé", E="É", F="Ef")


ONES = "nula jeden dva tři čtyři pět šest sedm osm devět deset jedenáct dvanáct třináct čtrnáct patnáct šestnáct sedmnáct osmnáct devatenáct".split()
TENS = "_ _ dvacet třicet čtyřicet padesát šedesát sedmdesát osmdesát devadesát".split()


def number(n):
    return ONES[n] if n < 20 else TENS[n // 10] + (" " + ONES[n % 10] if n % 10 else "")


def spoken(t):
    t = re.sub(r"^Mají (\d+) ", lambda m: f"Mají {number(int(m[1]))} ", t)
    for a in sorted(SAY, key=len, reverse=True):
        t = t.replace(a, SAY[a])
    t = re.sub(r"(?<!\w)([A-F]): ", lambda m: LETTER[m[1]] + ", ", t)
    return re.sub("[„“]", "", t.replace("Správně je: ", "Správně je ")).replace("…", ".")


def save(wav, rate, path):
    wav = np.asarray(wav, np.float32).squeeze()
    loud = np.where(np.abs(wav) > 0.012 * np.abs(wav).max() + 1e-4)[0]
    wav = wav[max(0, loud[0] - rate // 20): loud[-1] + rate // 5]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                    "-ar", "44100", "-b:a", "80k", path], input=wav.tobytes(), check=True)


def main():
    lines, name, engine, *rest = sys.argv[1:]
    lines = json.load(open(lines, encoding="utf8"))
    out = os.path.join(ROOT, "public/hlas", name)
    os.makedirs(out, exist_ok=True)
    if engine == "supertonic":
        from supertonic import TTS
        tts = TTS()
        style = tts.get_voice_style(voice_name=rest[0])
        make = lambda t: (tts.synthesize(t, voice_style=style, lang="cs", total_steps=20, speed=0.98)[0], tts.sample_rate)
    else:
        import torch
        from omnivoice import OmniVoice
        torch.manual_seed(int(os.environ.get("SEED", 1)))
        model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cpu", dtype=torch.bfloat16)
        prompt = model.create_voice_clone_prompt(ref_audio=rest[0], ref_text=rest[1])
        make = lambda t: (model.generate(text=t, language="cs", voice_clone_prompt=prompt, num_step=32, speed=0.76 if ", " in t and "Bé, " in t else 0.84)[0], model.sampling_rate)
    for i, x in enumerate(lines):
        path = os.path.join(out, x["key"] + ".mp3")
        if os.path.exists(path):
            continue
        t = time.time()
        wav, rate = make(spoken(x["text"]))
        save(wav, rate, path)
        print(f"{i + 1}/{len(lines)} {time.time() - t:.0f}s {x['text'][:60]}", flush=True)
    if os.environ.get("BEZ_KLICU"):
        return
    json.dump([x["key"] for x in lines], open(os.path.join(ROOT, "public/hlas/klice.json"), "w"))


main()

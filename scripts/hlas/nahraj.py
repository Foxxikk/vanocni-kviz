"""Nahraje hlasy do public/hlas. Běží jen při výrobě, kvíz sám přehrává hotové soubory.

  node --experimental-strip-types scripts/hlas/seznam.mts > seznam.json
  python3 scripts/hlas/nahraj.py seznam.json ema omnivoice scripts/hlas/predloha-ema.wav "přepis předlohy"
  python3 scripts/hlas/nahraj.py seznam.json klara supertonic F5

Tempo i pauzy přebírá Ema z předlohy, proto je namluvená v klidu. Hotové nahrávky přeskočí, takže po úpravě otázek stačí spustit znovu. Potřebuje ffmpeg a pip balíček omnivoice,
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
    """Ořízne jen ticho na krajích a srovná hlasitost jedním zesílením. Do řeči se nesahá, jinak se seká."""
    wav = np.asarray(wav, np.float32).squeeze()
    win = rate // 50
    env = np.sqrt(np.convolve(wav * wav, np.ones(win) / win, "same"))
    loud = np.where(env > 0.012 * np.abs(wav).max() + 0.002)[0]
    wav = wav[max(0, loud[0] - rate // 10): loud[-1] + rate // 4].copy()
    env = env[max(0, loud[0] - rate // 10): loud[-1] + rate // 4]
    wav *= min(0.12 / np.sqrt(np.mean(wav[env > env.max() * 0.1] ** 2)), 0.89 / np.abs(wav).max())
    fade = min(rate // 40, len(wav) // 4)
    wav[:fade] *= np.linspace(0, 1, fade)
    wav[-fade:] *= np.linspace(1, 0, fade)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-ar", "44100", "-b:a", "128k", path], input=wav.astype(np.float32).tobytes(), check=True)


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
        make = lambda t: (model.generate(text=t, language="cs", voice_clone_prompt=prompt, num_step=32, postprocess_output=False, speed=0.93 if "Bé, " in t else 1.0)[0], model.sampling_rate)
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

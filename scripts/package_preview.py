"""Package the static page and only the media referenced by its sample manifests."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
SAMPLES = Path("assets/samples")


def files():
    for name in (".nojekyll", "index.html", "css/style.css", "js/main.js",
                 "js/results.js", "assets/mad.svg", "assets/explore/preview.js"):
        yield Path(name)
    for name in ("annotations.json", "labels.json", "video-labels.csv"):
        yield SAMPLES / name
    labels = json.loads((ROOT / SAMPLES / "labels.json").read_bytes())
    for pair in labels["pairs"]:
        for clip in pair:
            yield SAMPLES / "posters" / f"mad-{clip}.jpg"
            yield SAMPLES / "videos" / f"mad-{clip}.mp4"
    annotations = json.loads((ROOT / SAMPLES / "annotations.json").read_bytes())
    for image in annotations["images"]:
        yield SAMPLES / "frames" / Path(image["file_name"]).name


def package():
    target = ROOT / "dist" / "MAD-web-preview.zip"
    target.parent.mkdir(exist_ok=True)
    with ZipFile(target, "w") as archive:
        for path in files():
            method = ZIP_STORED if path.suffix in {".jpg", ".mp4"} else ZIP_DEFLATED
            archive.write(ROOT / path, path, compress_type=method)
    with ZipFile(target) as archive:
        corrupt = archive.testzip()
        if corrupt:
            raise ValueError(f"Archive check failed for {corrupt}")
        print(f"{target} ({len(archive.namelist())} files, {target.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    package()

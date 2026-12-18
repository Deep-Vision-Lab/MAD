"""Check that the browser index can reproduce each source frame's annotations."""

import csv
import hashlib
import json
import unittest
from collections import defaultdict

from scripts.prepare_preview import PREVIEW, ROOT, source_ranges


class PreviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = (ROOT / "annotations.json").read_bytes()
        cls.source = json.loads(cls.raw)
        script = PREVIEW.read_text(encoding="utf8")
        cls.preview = json.loads(script.split("const madPreview = ", 1)[1].strip().rstrip(";"))
        labels = json.loads((ROOT / "labels.json").read_bytes())
        cls.pairs = labels["pairs"]
        cls.videos = {v["id"]: v for v in labels["videos"]}

    def test_paired_clips(self):
        self.assertEqual(self.pairs, self.preview["pairs"])
        self.assertEqual({str(k): v for k, v in self.videos.items()}, self.preview["videos"])
        paired = [v for pair in self.pairs for v in pair]
        self.assertEqual(len(self.pairs), 10)
        self.assertEqual(len(set(paired)), 20)
        self.assertEqual(len({self.videos[v]["action"] for v in paired}), 10)
        for first, second in self.pairs:
            a, b = self.videos[first], self.videos[second]
            for key in ("action", "tool", "device"):
                self.assertEqual(a[key], b[key])
            self.assertEqual((a["hands"], b["hands"]), (1, 2))
        for clip in paired:
            self.assertGreater((ROOT / "videos" / f"mad-{clip}.mp4").stat().st_size, 0)
            self.assertGreater((ROOT / "posters" / f"mad-{clip}.jpg").stat().st_size, 0)
        with (ROOT / "video-labels.csv").open(newline="", encoding="utf8") as csvfile:
            records = list(csv.DictReader(csvfile))
        self.assertEqual(records, [{k: str(v) for k, v in self.videos[clip].items()} for clip in paired])

    def test_gallery(self):
        frames = self.preview["images"]
        self.assertEqual(len(frames), 505)
        by_clip = defaultdict(list)
        hashes = set()
        for frame in frames:
            jpeg = (ROOT / "frames" / frame["file_name"]).read_bytes()
            hashes.add(hashlib.sha256(jpeg).digest())
            by_clip[frame["video_id"]].append(frame["frame_index"])
        self.assertEqual(len(hashes), len(frames))
        self.assertEqual(len(by_clip), 45)
        paired = {v for pair in self.pairs for v in pair}
        self.assertEqual(len(paired.intersection(by_clip)), 15)
        self.assertEqual(paired.union(by_clip), set(self.videos))
        self.assertEqual({f["video_id"] for f in frames[:len(by_clip)]}, set(by_clip))
        for indices in by_clip.values():
            self.assertEqual(indices, sorted(set(indices)))

    def test_featured_annotations(self):
        expected = {19560089, 12920063, 48180025, 21770127, 66580041}
        frames = [f for f in self.preview["images"] if f["id"] in expected]
        self.assertEqual(len(frames), 5)
        categories = self.preview["categories"]
        for frame in frames:
            layers = frame["annotations"]
            masks = [categories[str(a["category"])]["role"] for a in layers if a["path"]]
            self.assertCountEqual(masks, ["hands", "tool", "device"])
            self.assertCountEqual([a["side"] for a in layers if "side" in a], ["left", "right"])

    def test_frame_exports(self):
        source, preview = self.source, self.preview
        images = {image["id"]: image for image in source["images"]}
        categories = {category["id"]: category for category in source["categories"]}
        by_image = defaultdict(list)
        self.assertEqual(len(images), len(source["images"]))
        self.assertEqual(len({a["id"] for a in source["annotations"]}), len(source["annotations"]))
        for row in source["annotations"]:
            by_image[row["image_id"]].append(row)

        self.assertEqual(set(images), set(by_image))
        self.assertCountEqual(images.keys(), [frame["id"] for frame in preview["images"]])
        for key, category in preview["categories"].items():
            public = {k: v for k, v in category.items() if k != "role"}
            self.assertEqual(public, categories[int(key)])

        palm_count = 0
        for frame in preview["images"]:
            image_id = frame["id"]
            with self.subTest(image_id=image_id):
                self.assertEqual({k: v for k, v in frame.items() if k not in ("annotations", "range")},
                                 images[image_id])
                start, end = frame["range"]
                records = json.loads(b"[" + self.raw[start:end + 1] + b"]")
                exported = [row for row in records if row["image_id"] == image_id]
                self.assertEqual(exported, by_image[image_id])
                self.assertEqual(
                    [row["category_id"] for row in exported],
                    [layer["category"] for layer in frame["annotations"]],
                )
                sides = []
                for row, layer in zip(exported, frame["annotations"]):
                    role = preview["categories"][str(row["category_id"])]["role"]
                    self.assertEqual([round(v, 1) for v in row["bbox"]], layer["box"])
                    if role != "palm":
                        self.assertTrue(row["segmentation"] and layer["path"])
                        continue
                    self.assertFalse(row["segmentation"] or layer["path"])
                    self.assertEqual(row["side"], layer["side"])
                    self.assertIn(row["side"], ("left", "right"))
                    sides.append(row["side"])
                    x, y, w, h = row["bbox"]
                    self.assertTrue(x >= 0 and y >= 0 and w > 0 and h > 0)
                    self.assertLessEqual(x + w, frame["width"] + 0.001)
                    self.assertLessEqual(y + h, frame["height"] + 0.001)
                self.assertEqual(len(sides), len(set(sides)))
                self.assertEqual(len(sides), self.videos[frame["video_id"]]["hands"])
                palm_count += len(sides)
        self.assertEqual(palm_count, 823)

    def test_alternate_serialization_uses_full_download(self):
        rows = [{"image_id": 1, "id": 1}]
        raw = json.dumps(rows, indent=2).encode()
        self.assertEqual(source_ranges(raw, rows), {})


if __name__ == "__main__":
    unittest.main()

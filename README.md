# MAD – Maintenance Actions Dataset

[MAD project page](https://deep-vision-lab.github.io/MAD/) for the egocentric video dataset of maintenance and repair actions.

## Website samples

The Dataset section compares ten matched pairs of full-length clips. Within each pair the action, tool and device labels match. One clip uses one hand and the other uses two. The web copies are silent 960 × 540 H.264 videos.

- [Video labels](assets/samples/video-labels.csv) lists the 20 clips in display order. [Sample metadata](assets/samples/labels.json) also covers the clips used only for frame annotations. Both use the five fields from `MaintenanceActions_metadata`, with `category` shown as `action` and empty tools displayed as `None`.
- [Frame annotations](assets/samples/annotations.json) cover 505 original JPEGs from 45 clips. The explorer includes 12 or 13 frames from each of 40 clips, including 15 of the paired videos. Five additional clips each contribute one featured frame with masks for the hands, active tool and serviced device, plus two palm boxes. Four show unused tools nearby. This gallery is curated for illustration. Use the published benchmark splits for evaluation.
- The original annotation folders and database use different IDs. The join uses the annotation path or, for clips 1540, 6411 and 6469, the unique source folder and video filename stem. Each frame records its database video ID, source image ID and frame index.
- Mask coordinates come from MAD-DetectionSegmentation. Categories are indexed across clips using the database tool and device names. Source category names and IDs remain in the JSON. Masks with an ambiguous object role are marked `Unclassified object`. Only the browser overlay uses simplified polygons.
- Palm annotations contain a side and a box in pixel coordinates `[x, y, width, height]`. The gallery uses valid entries from `hand_boxes_v1.pt` that overlap the hand mask. The number of visible palm boxes matches the clip label in these examples. A clip's hand count can differ from the visible hand count in other frames.

## Rebuild the preview

After updating the samples, regenerate the browser index and verify the media, labels and per-frame downloads with Python 3.

```sh
python3 scripts/prepare_preview.py
python3 -B -m unittest discover -s tests -v
```

Run `python3 scripts/package_preview.py` to create `dist/MAD-web-preview.zip` with the static page and its web assets. Extract the archive and serve it over HTTP to enable individual JSON downloads.

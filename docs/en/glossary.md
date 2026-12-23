# Glossary

[Italiano](../it/glossary.md)

The words of Dyadrr, in alphabetical order. In brackets the section of the
[feasibility study](../STUDIO-DI-FATTIBILITA.md) (in Italian) that defines
them; the study's short glossary is in §20.

| Word | Meaning |
|---|---|
| **Anchor** | A long audio window (30 s) in which the offset is searched over the whole search range: it gives the first S and the speed diagnosis (§4.4) |
| **Calibration** | The values of the thresholds, in the versioned file `src/calibration.json`; they don't change at every run. **Provisional:** a value still to be confirmed on the real pairs ([Calibration](calibration.md)) |
| **Checkpoint** | A short window (10 s) along the film where the offset is checked to still be S: at least 20 consistent points, well spread (§4.5) |
| **Checks** | The checks on the final file before handing it over: if a blocking one fails, no file and `VERIFY_FAILED` (§9.5) |
| **Choice** | A behavior decided by whoever uses Dyadrr (`--tail`, `--italian`…), with an option, a variable or a question; it is asked only when needed ([CLI](cli.md#choices)) |
| **Confirmed analysis** | The report of an `analyze` passed to the merge with `--expect`: the merge follows exactly that plan, or stops with `INPUT_CHANGED` (§10) |
| **Contradiction** | Checkpoints that match another offset: a different cut or master. Refusal `CHECKPOINT_CONTRADICTION` (§4.5) |
| **Coverage** | Material in common ÷ duration of the reference video. Too little: `LOW_COVERAGE` (§9.3) |
| **Donor** | The file with the Italian audio, from which Italian tracks and subtitles are taken (§3.2) |
| **Drift** | Slope of the offset along the film, in ms per hour. Refusal `DRIFT` (§4.5). Typical speed differences (1.001, PAL) don't give drift but `FPS_MISMATCH`, `PAL_SPEEDUP` or `NO_MATCH` (§4.4) |
| **Edges** | Start and end of the material in common between the two files: outside them there are different intros, logos or endings (§4.6) |
| **Forced** | Subtitles that appear only where another language is spoken or there is written text (§7) |
| **Full Vibe Coded** | The way Dyadrr is written: code, tests and documentation with an AI coding assistant, directed and reviewed by the maintainer ([How it's made](how-its-made.md)) |
| **Intermediate** | Temporary file with only the Italian tracks, already shifted and cut, then merged with the reference (§6.1) |
| **Job file** | A job written by Wayfinderr in the job folder, run by the runner ([Container](container.md#the-job-file)) |
| **Material in common** | The part of the film present in both files, between the edges (§4.6) |
| **Measurement language** | The language present in both files used to measure the offset: the original language, English or another one in common (§3.3) |
| **NCC** | Normalized correlation between two audio windows, from −1 to 1: how similar they are at the offset found. Below the `nccMin` threshold the peak doesn't count (§4.4) |
| **Pair** | The two rips of the same film; in `dyadrr-pairs` an entry of the list, with the expected outcome ([Pairs](pairs.md)) |
| **Peak ratio** | How much higher the correlation peak is than the second one: a sharp peak is unique. Below `peakRatioMin` it isn't safe (§4.4) |
| **PGS** | Image-based subtitles of Blu-rays; they are taken without re-encoding them (§7) |
| **Plan** | What to do at the start and the end: cuts, Italian tracks taken, choices needed with the effect of each value (§5) |
| **Reference** | The file whose video, chapters and tracks are kept, usually the better video (§3.2) |
| **Refusal** | The pair must not be merged, for a reason with a code; exit 20 ([Codes](codes.md#refusals)) |
| **Remux** | Rewriting the container by moving packets, without re-encoding: everything Dyadrr does (§2.1) |
| **Report** | The JSON file every run writes: decision, reasons, measurements, plan, warnings. It is the contract with Wayfinderr ([Report](report.md)) |
| **RPU** | The Dolby Vision metadata of a frame: brightness, corrections, black bars. `dyadrr dovi` carries them from one file to the other ([study](../STUDIO-DOLBY-VISION.md), in Italian) |
| **Runner** | `dyadrr-runner`, the process that in the container runs the job files one at a time ([Container](container.md)) |
| **S** | The offset, in milliseconds: position in the reference − position in the donor. Only one for the whole film (§4.1) |
| **Transfer check** | In the donor, the check that the Italian is aligned with the measurement language: if it is out of step, the right offset for English isn't right for Italian (§4.7) |
| **Verdict** | In `dyadrr-pairs`, the comparison between the decision and the expected outcome: `ok`, `good-refused`, `wrong-merge`… ([Pairs](pairs.md#verdicts)) |
| **Warning** | A fact worth knowing that doesn't stop the merge, with a code (`SDR_SUBS_ON_HDR`, `ITALIAN_TRANSFER_OFFSET`…; [Codes](codes.md#warnings)) |

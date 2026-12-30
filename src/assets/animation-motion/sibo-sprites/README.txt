SIBO | 10 transparent WebP loops

Unzip first. Open preview.html in your browser to compare all ten.
For the easiest setup, copy any single file from animated/ and use it as an image.
For manual control, use the matching file in sheets/ as a CSS background.
Every strip contains 12 frames in one row, left to right, 320 x 320 per frame.
Use manifest.json for timing. All paths below are relative to the pack root.

.sibo {
  width: 160px;
  aspect-ratio: 1;
  background: url("sheets/sibo-wave.webp") no-repeat 0 0 / 1200% 100%;
  animation: sibo-play 1140ms steps(12, end) infinite;
}
@keyframes sibo-play { to { background-position: 109.090909% 0; } }
@media (prefers-reduced-motion: reduce) {
  .sibo { animation: none; background: url("still/sibo-wave.webp") center / contain no-repeat; }
}

For another pose, change both filenames and use its loopMs duration.
Ship only the assets you use. No internet or animation library required.
The protractor is decorative. Use a calibrated diagram for teaching measurements.

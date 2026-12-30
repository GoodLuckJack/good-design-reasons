# Retina stage and clipboard

Draw marks and original example primitives into the visible stage at the
displayed physical-pixel dimensions. Keep a raster image in the document
for round trips, color sampling and portable exports. The image aspect
ratio determines the stage size. A memory cap protects extreme images.

Restore cached screenshots as stored. Only reactivate the original example
painter when the saved raster exactly matches the generated example.
Matching a title or an image description alone cannot replace user pixels.

Start the clipboard write in the click handler's activation window with
a promised PNG payload. Keep the regular download action available when
clipboard writes are unavailable.

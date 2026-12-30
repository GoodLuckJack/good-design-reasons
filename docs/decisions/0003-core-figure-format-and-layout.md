# Version 1 validation and layout

Use plain JSON with normalized regions. Permit zero-size point regions and
figures without embedded image bytes. Require nonblank observation and reason,
and a nonblank suggested change for Bad marks. The schema covers portable
structural rules. Runtime validation additionally checks unique mark IDs,
rectangle bounds, and base64 payload length. Raster decoding and resource
checks belong at the import boundary.

Keep geometry independent of fonts and browser APIs. The caller supplies
measured explanation heights at a common card width. Number marks by document
order. Side layout places explanations to the right. Around layout uses the
left or right column according to the region center. Cards layout uses rows
below the image and matches them by number. Side and around leaders travel
inside the image and then across the gutter to the relevant card edge.

Allow repeated or overlapping image regions when observations target the same
area. All explanation boxes remain disjoint. The layout expands its output
bounds to fit the explanations.

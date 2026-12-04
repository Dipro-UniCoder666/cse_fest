# Mobile Final Layout Fix

## Changes

- Modified `css/style.css`.
- Added a `max-width: 600px` portrait-only rule for `.final-copy`.
- Positioned the complete copy block below the existing artwork bounds using responsive viewport and artwork-size constraints, with a 30–50px gap. Desktop and landscape rules are unchanged.
- No artwork, animation, text, typography, or controls were changed.

## Mobile viewport checks

The reported gap is measured from the artwork box bottom to the top of the introductory line. All four branding elements were visible at each size; there was no horizontal or vertical page overflow, and the controls remained in the viewport below the copy.

| Requested viewport | Intro top | Artwork-to-copy gap | Controls visible |
| --- | ---: | ---: | --- |
| 360 × 800 | 411px | 49px | Yes |
| 390 × 844 | 430px | 39px | Yes |
| 393 × 873 | 433px | 39px | Yes |
| 430 × 932 | 471px | 42px | Yes |

The original 393 × 873 layout placed the copy at approximately 689px, leaving about 295px below the artwork box. The revised position places it approximately 256px higher.

## Screenshots

### 393 × 873 comparison

| Before | After |
| --- | --- |
| ![Before mobile layout](mobile-before-393x873.png) | ![After mobile layout](mobile-after-393x873.png) |

Additional after screenshots: [360 × 800](mobile-after-360x800.png), [390 × 844](mobile-after-390x844.png), and [430 × 932](mobile-after-430x932.png).

## Desktop comparison

Desktop CSS geometry was unchanged before and after: copy top `299.587px`, bottom `44px`, and controls top/bottom `413px`/`450px`. The new media query does not match desktop.

The browser viewport controller capped a requested 1440 × 900 desktop capture to 755 × 472; that effective viewport was used for the before/after geometry and screenshots.

| Before | After |
| --- | --- |
| ![Before desktop layout](desktop-before-1440x900.png) | ![After desktop layout](desktop-after-effective-755x472.png) |

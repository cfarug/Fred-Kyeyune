BOVLEM LANDWATCH - IMAGE LAB UPDATE

This update adds a browser-side image preparation and comparison prototype.

Files to replace:
  src/app/page.js
  src/components/ImageLab.js (new file)

Installation:
1. Stop LandWatch in CMD with Ctrl+C.
2. Extract this ZIP into C:\Projects, preserving the bovlem-landwatch folder structure.
3. Allow src/app/page.js to be replaced and ensure src/components/ImageLab.js is added.
4. In CMD run:
     cd /d C:\Projects\bovlem-landwatch
     npm run dev
5. Refresh http://localhost:3000 and scroll to LandWatch Image Lab & image comparison.

Included now:
- Upload previous and recent JPG/PNG/WebP images (up to 20 MB each).
- Record image dates and sources.
- Local browser previews; no image upload to a server.
- Basic brightness, contrast and saturation adjustments on the recent image.
- Download an adjusted JPEG copy while retaining the original file.
- Before/after visual slider.

Important limitations:
- This is not yet AI image enhancement or AI change detection.
- No automatic geographic registration/alignment is performed.
- The slider is visual only; differing camera angles, scale, rotation, seasons and shadows can mislead.
- No images are persisted, emailed, or uploaded; refresh/closing the page clears the session selections.
- No report is generated and no monitoring is activated.
- Production use requires secure storage, authentication/authorization, privacy controls, an image-processing/AI provider, and human review.

The existing coordinate, boundary, map and enquiry workflow is otherwise retained in the supplied page.js based on the latest LandWatch satellite-map update.

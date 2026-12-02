
'use client';

import { useEffect, useState } from 'react';
import {
  UploadCloud,
  Download,
  ScanLine,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

const MAX_BYTES = 20 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function useObjectUrl(file) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }

    const next = URL.createObjectURL(file);
    setUrl(next);

    return () => URL.revokeObjectURL(next);
  }, [file]);

  return url;
}

function ImageInput({
  title,
  image,
  setImage,
  reference,
  setReference,
  date,
  setDate,
  source,
  setSource,
}) {
  const imageUrl = useObjectUrl(image);

  return (
    <div className="min-w-0 space-y-3 rounded-xl border bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold">{title}</h4>
        <span className="text-xs text-slate-500">Max 20 MB per file</span>
      </div>

      <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 p-4 text-center">
        <UploadCloud className="text-emerald-700" size={26} />
        <span className="mt-2 text-sm font-semibold">Choose map PNG/JPG</span>
        <span className="text-xs text-slate-500">
          Select the image downloaded from LandWatch
        </span>

        <input
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={e => {
            setImage(e.target.files?.[0] || null);
            e.target.value = '';
          }}
        />
      </label>

      {image && (
        <>
          <img
            src={imageUrl}
            alt={`${title} preview`}
            className="h-40 w-full rounded-lg border bg-slate-100 object-contain"
          />

          <p className="truncate text-xs text-slate-600" title={image.name}>
            {image.name}
          </p>

          <a
            href={imageUrl}
            download={image.name}
            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold"
          >
            <Download size={15} />
            Download original image
          </a>
        </>
      )}

      <label className="block text-xs font-semibold text-slate-700">
        Matching geographic reference JSON

        <input
          className="mt-1 block w-full text-xs font-normal"
          type="file"
          accept="application/json,.json"
          onChange={e => {
            setReference(e.target.files?.[0] || null);
            e.target.value = '';
          }}
        />
      </label>

      {reference && (
        <p className="truncate text-xs text-emerald-800" title={reference.name}>
          Reference: {reference.name}
        </p>
      )}

      <label className="block text-xs font-semibold text-slate-700">
        Image date

        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="mt-1 w-full rounded-lg border p-2 text-sm font-normal"
        />
      </label>

      <label className="block text-xs font-semibold text-slate-700">
        Image source

        <select
          value={source}
          onChange={e => setSource(e.target.value)}
          className="mt-1 w-full rounded-lg border p-2 text-sm font-normal"
        >
          <option value="">Select source</option>
          <option>Satellite imagery</option>
          <option>Drone photograph</option>
          <option>Aerial photograph</option>
          <option>Other / unknown</option>
        </select>
      </label>
    </div>
  );
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not read ${file.name}.`));
    };

    image.src = url;
  });
}

async function readReference(file) {
  if (!file) {
    throw new Error(
      'Select the matching JSON reference file for each image.'
    );
  }

  let data;

  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error(
      `The reference file ${file.name} is not valid JSON.`
    );
  }

  if (data.format !== 'BOVLEM_LANDWATCH_GEOREFERENCE_V2') {
    throw new Error(
      `${file.name} is not a supported V2 LandWatch reference. Download a fresh map and JSON using the updated MapPreview.`
    );
  }

  const b = data.projectedBounds;

  if (
    data.crs !== 'EPSG:3857' ||
    !b ||
    ![b.minX, b.maxX, b.minY, b.maxY].every(Number.isFinite) ||
    b.maxX <= b.minX ||
    b.maxY <= b.minY
  ) {
    throw new Error(
      `${file.name} has incomplete or invalid EPSG:3857 map bounds.`
    );
  }

  if (!(data.imageWidth > 0) || !(data.imageHeight > 0)) {
    throw new Error(
      `${file.name} does not contain valid image dimensions.`
    );
  }

  return data;
}

function projectWebMercator(lat, lng) {
  const radius = 6378137;

  const safeLat = Math.max(
    -85.05112878,
    Math.min(85.05112878, lat)
  );

  return {
    x: radius * lng * Math.PI / 180,
    y: radius * Math.log(
      Math.tan(Math.PI / 4 + safeLat * Math.PI / 360)
    ),
  };
}

function alignAndMask(
  previousImage,
  recentImage,
  previousMeta,
  recentMeta,
  points
) {
  const width = recentImage.naturalWidth;
  const height = recentImage.naturalHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error(
      'Your browser could not create the comparison canvas.'
    );
  }

  const rb = recentMeta.projectedBounds;
  const pb = previousMeta.projectedBounds;

  const xScale = width / (rb.maxX - rb.minX);
  const yScale = height / (rb.maxY - rb.minY);

  const left = Math.max(rb.minX, pb.minX);
  const right = Math.min(rb.maxX, pb.maxX);
  const bottom = Math.max(rb.minY, pb.minY);
  const top = Math.min(rb.maxY, pb.maxY);

  if (right <= left || top <= bottom) {
    throw new Error(
      'The two maps do not overlap geographically. Download both maps with overlapping extents.'
    );
  }

  const polygon = points.map((point, index) => {
    const lat = Number(point.lat);
    const lng = Number(point.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error(
        `Survey boundary point ${index + 1} has invalid coordinates.`
      );
    }

    const projected = projectWebMercator(lat, lng);

    return {
      x: (projected.x - rb.minX) * xScale,
      y: (rb.maxY - projected.y) * yScale,
    };
  });

  if (polygon.length < 3) {
    throw new Error(
      'At least three valid survey boundary points are required.'
    );
  }

  ctx.save();
  ctx.beginPath();

  polygon.forEach((p, i) => {
    if (i === 0) {
      ctx.moveTo(p.x, p.y);
    } else {
      ctx.lineTo(p.x, p.y);
    }
  });

  ctx.closePath();
  ctx.clip();

  const sx =
    ((left - pb.minX) / (pb.maxX - pb.minX)) *
    previousImage.naturalWidth;

  const sy =
    ((pb.maxY - top) / (pb.maxY - pb.minY)) *
    previousImage.naturalHeight;

  const sw =
    ((right - left) / (pb.maxX - pb.minX)) *
    previousImage.naturalWidth;

  const sh =
    ((top - bottom) / (pb.maxY - pb.minY)) *
    previousImage.naturalHeight;

  const dx = (left - rb.minX) * xScale;
  const dy = (rb.maxY - top) * yScale;
  const dw = (right - left) * xScale;
  const dh = (top - bottom) * yScale;

  ctx.drawImage(
    previousImage,
    sx,
    sy,
    sw,
    sh,
    dx,
    dy,
    dw,
    dh
  );

  ctx.restore();

  return { canvas };
}

export default function ImageLab({
  points = [],
  boundaryConfirmed = false,
}) {
  const [previous, setPrevious] = useState(null);
  const [recent, setRecent] = useState(null);

  const [previousRef, setPreviousRef] = useState(null);
  const [recentRef, setRecentRef] = useState(null);

  const [previousDate, setPreviousDate] = useState('');
  const [recentDate, setRecentDate] = useState('');

  const [previousSource, setPreviousSource] =
    useState('Satellite imagery');

  const [recentSource, setRecentSource] =
    useState('Satellite imagery');

  const [split, setSplit] = useState(50);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');

  const [alignedUrl, setAlignedUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const previousUrl = useObjectUrl(previous);
  const recentUrl = useObjectUrl(recent);

  const canAlign = Boolean(
    previous &&
    recent &&
    previousRef &&
    recentRef &&
    points.length >= 3 &&
    boundaryConfirmed
  );

  useEffect(() => {
    return () => {
      if (alignedUrl) {
        URL.revokeObjectURL(alignedUrl);
      }
    };
  }, [alignedUrl]);

  function showMessage(text, type = 'info') {
    setMessage(text);
    setMessageType(type);
  }

  function acceptImage(file, setter) {
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      showMessage(
        'Choose a JPG, PNG or WebP image.',
        'error'
      );
      return;
    }

    if (file.size > MAX_BYTES) {
      showMessage(
        'Each image must be 20 MB or smaller.',
        'error'
      );
      return;
    }

    setter(file);
    setAlignedUrl('');

    showMessage(
      'Image selected locally. It has not been uploaded to a server.'
    );
  }

  function acceptReference(file, setter) {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.json')) {
      showMessage(
        'Choose the matching .json reference file.',
        'error'
      );
      return;
    }

    setter(file);
    setAlignedUrl('');

    showMessage(
      'Reference file selected. It will be checked when you run alignment.'
    );
  }

  async function runAlignment() {
    setAlignedUrl('');

    if (!boundaryConfirmed) {
      showMessage(
        'Boundary not confirmed. Return to the setup section and confirm the survey-plan boundary.',
        'error'
      );
      return;
    }

    if (points.length < 3) {
      showMessage(
        'At least three survey boundary points are required. Check the coordinate schedule above.',
        'error'
      );
      return;
    }

    if (!previous || !recent) {
      showMessage(
        'Select both the previous and recent map images first.',
        'error'
      );
      return;
    }

    if (!previousRef || !recentRef) {
      showMessage(
        'Select the matching JSON reference file for both images.',
        'error'
      );
      return;
    }

    try {
      setBusy(true);

      showMessage(
        'Checking reference files and aligning images...',
        'info'
      );

      const [pm, rm] = await Promise.all([
        readReference(previousRef),
        readReference(recentRef),
      ]);

      if (pm.imageFile && pm.imageFile !== previous.name) {
        throw new Error(
          `Previous JSON refers to "${pm.imageFile}", but the selected image is "${previous.name}". Select the matching pair.`
        );
      }

      if (rm.imageFile && rm.imageFile !== recent.name) {
        throw new Error(
          `Recent JSON refers to "${rm.imageFile}", but the selected image is "${recent.name}". Select the matching pair.`
        );
      }

      const [pi, ri] = await Promise.all([
        loadImage(previous),
        loadImage(recent),
      ]);

      if (
        Math.abs(pi.naturalWidth - pm.imageWidth) > 2 ||
        Math.abs(pi.naturalHeight - pm.imageHeight) > 2
      ) {
        throw new Error(
          `Previous image dimensions (${pi.naturalWidth} × ${pi.naturalHeight}) do not match its JSON (${pm.imageWidth} × ${pm.imageHeight}). Download the PNG and JSON together again.`
        );
      }

      if (
        Math.abs(ri.naturalWidth - rm.imageWidth) > 2 ||
        Math.abs(ri.naturalHeight - rm.imageHeight) > 2
      ) {
        throw new Error(
          `Recent image dimensions (${ri.naturalWidth} × ${ri.naturalHeight}) do not match its JSON (${rm.imageWidth} × ${rm.imageHeight}). Download the PNG and JSON together again.`
        );
      }

      const result = alignAndMask(
        pi,
        ri,
        pm,
        rm,
        points
      );

      const blob = await new Promise(resolve =>
        result.canvas.toBlob(resolve, 'image/png')
      );

      if (!blob) {
        throw new Error(
          'The browser could not create the aligned PNG.'
        );
      }

      setAlignedUrl(URL.createObjectURL(blob));

      showMessage(
        'Alignment completed. The previous image has been placed on the recent image grid and clipped to the supplied property polygon. This is a visual comparison, not verified change detection.',
        'success'
      );

    } catch (error) {
      console.error('LandWatch image alignment error:', error);

      showMessage(
        error?.message ||
          'Image alignment failed for an unknown reason.',
        'error'
      );

    } finally {
      setBusy(false);
    }
  }

  function clearWorkspace() {
    setPrevious(null);
    setRecent(null);
    setPreviousRef(null);
    setRecentRef(null);

    setPreviousDate('');
    setRecentDate('');

    setPreviousSource('Satellite imagery');
    setRecentSource('Satellite imagery');

    setSplit(50);
    setAlignedUrl('');

    showMessage(
      'The temporary image workspace has been cleared.'
    );
  }

  return (
    <section
      id="image-lab"
      className="mt-12 space-y-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 md:p-7"
    >
      <div>
        <p className="text-sm font-bold uppercase tracking-wide text-emerald-700">
          LandWatch image tools
        </p>

        <h2 className="mt-2 text-2xl font-bold">
          Image Lab & geographic comparison
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          Upload two LandWatch map exports. For each image,
          select its matching JSON reference file. Processing
          takes place locally in your browser.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ImageInput
          title="Previous image"
          image={previous}
          setImage={f => acceptImage(f, setPrevious)}
          reference={previousRef}
          setReference={f => acceptReference(f, setPreviousRef)}
          date={previousDate}
          setDate={setPreviousDate}
          source={previousSource}
          setSource={setPreviousSource}
        />

        <ImageInput
          title="Recent image"
          image={recent}
          setImage={f => acceptImage(f, setRecent)}
          reference={recentRef}
          setReference={f => acceptReference(f, setRecentRef)}
          date={recentDate}
          setDate={setRecentDate}
          source={recentSource}
          setSource={setRecentSource}
        />
      </div>

      <div className="space-y-3 rounded-xl border bg-white p-4">
        <div className="flex items-center gap-2">
          <ScanLine className="text-emerald-700" />
          <h3 className="font-bold">Geographic alignment</h3>
        </div>

        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
          <strong>Analysis area: Property only.</strong>
          The previous image is aligned to the recent image's
          EPSG:3857 map extent, then clipped to the supplied
          survey polygon.
        </div>

        <div className="space-y-1 text-xs text-slate-600">
          <p>
            {boundaryConfirmed
              ? '✓ Survey boundary confirmed'
              : '○ Survey boundary not yet confirmed'}
          </p>

          <p>
            {points.length >= 3
              ? `✓ ${points.length} survey points available`
              : `○ Need at least 3 survey points (currently ${points.length})`}
          </p>

          <p>
            {previous
              ? '✓ Previous image selected'
              : '○ Previous image missing'}
          </p>

          <p>
            {previousRef
              ? '✓ Previous JSON selected'
              : '○ Previous JSON missing'}
          </p>

          <p>
            {recent
              ? '✓ Recent image selected'
              : '○ Recent image missing'}
          </p>

          <p>
            {recentRef
              ? '✓ Recent JSON selected'
              : '○ Recent JSON missing'}
          </p>
        </div>

        <button
          type="button"
          onClick={runAlignment}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-50"
        >
          {busy
            ? 'Aligning images...'
            : 'Align images and apply property boundary'}
        </button>

        {!canAlign && !busy && (
          <p className="text-xs text-amber-800">
            Complete the items listed above. The button remains
            available so it can explain any missing requirement
            when clicked.
          </p>
        )}
      </div>

      {message && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
            messageType === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : messageType === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-slate-200 bg-slate-100 text-slate-700'
          }`}
        >
          {messageType === 'error' ? (
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0"
            />
          ) : messageType === 'success' ? (
            <CheckCircle2
              size={18}
              className="mt-0.5 shrink-0"
            />
          ) : null}

          <span>{message}</span>
        </div>
      )}

      <div className="space-y-3 rounded-xl border bg-white p-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="text-emerald-700" />
          <h3 className="font-bold">
            Aligned image and download
          </h3>
        </div>

        {!alignedUrl ? (
          <p className="text-sm text-slate-600">
            The aligned image and its download link will appear
            here after a successful alignment. Your original
            images remain available if alignment fails.
          </p>
        ) : (
          <>
            <p className="text-xs text-slate-600">
              The recent image is the background. The previous
              image is visible only inside the property polygon.
            </p>

            <div
              className="relative mx-auto aspect-video w-full max-w-4xl overflow-hidden rounded-xl border bg-slate-100 cursor-ew-resize select-none"
              style={{ touchAction: 'pan-y' }}
              onPointerDown={e => {
                if (e.button !== 0) return;
                const container = e.currentTarget;
                container.setPointerCapture(e.pointerId);
                const rect = container.getBoundingClientRect();
                const position = ((e.clientX - rect.left) / rect.width) * 100;
                setSplit(Math.max(0, Math.min(100, position)));
              }}
              onPointerMove={e => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const position = ((e.clientX - rect.left) / rect.width) * 100;
                setSplit(Math.max(0, Math.min(100, position)));
              }}
              onPointerUp={e => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }}
              onPointerCancel={e => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }}
            >
              {/* Recent image remains stationary underneath. */}
              {recentUrl && (
                <img
                  src={recentUrl}
                  alt="Recent satellite map"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                />
              )}

              {/* Previous image is revealed on the left of the divider. */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              >
                <img
                  src={alignedUrl}
                  alt="Previous image aligned and clipped to property boundary"
                  draggable={false}
                  className="h-full w-full object-fill"
                />
              </div>

              <div className="pointer-events-none absolute bottom-2 left-2 z-20 rounded bg-slate-950/80 px-2 py-1 text-xs text-white">
                Previous {previousDate || 'date not supplied'}
              </div>

              <div className="pointer-events-none absolute bottom-2 right-2 z-20 rounded bg-slate-950/80 px-2 py-1 text-xs text-white">
                Recent {recentDate || 'date not supplied'}
              </div>

              {/* Divider and handle follow the same split value. */}
              <div
                className="pointer-events-none absolute bottom-0 top-0 z-10 w-1 bg-white shadow-lg"
                style={{ left: `${split}%`, transform: 'translateX(-50%)' }}
              >
                <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-emerald-700 text-xl font-bold text-white shadow-lg">
                  ↔
                </div>
              </div>
            </div>

            <label className="block text-sm">
              Move comparison divider: {Math.round(split)}%

              <input
                type="range"
                min="0"
                max="100"
                value={split}
                onChange={e => setSplit(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-700"
              />
            </label>

            <a
              href={alignedUrl}
              download="landwatch-previous-aligned-property-only.png"
              className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold"
            >
              <Download size={16} />
              Download aligned previous image
            </a>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Interpretation caution:</strong>
              This is a visual alignment, not automated change
              detection. Imagery date, resolution, season,
              shadows and source differences can still create
              apparent changes.
            </div>
          </>
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-4">
        <p className="font-bold text-blue-950">
          Image processing and privacy
        </p>

        <p className="text-sm text-blue-900">
          Images and JSON files are read and processed locally
          in this browser. They are not uploaded to a LandWatch
          server or stored in a permanent image archive. Closing
          or refreshing the page clears the current image session.
        </p>

        <p className="text-xs text-blue-800">
          This stage supports matching V2 LandWatch PNG/JSON
          exports and property-only masking. Buffer analysis,
          automated change detection, AI enhancement and
          assessment reports are not connected yet.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Clear the temporary image workspace when finished.
        </p>

        <button
          type="button"
          onClick={clearWorkspace}
          disabled={
            !previous &&
            !recent &&
            !previousRef &&
            !recentRef &&
            !alignedUrl
          }
          className="inline-flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
        >
          <Trash2 size={16} />
          Clear images
        </button>
      </div>
    </section>
  );
}


'use client';

import {
  MapContainer,
  TileLayer,
  Polygon,
  CircleMarker,
  Popup,
  useMap,
  ScaleControl,
} from 'react-leaflet';

import { useEffect, useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { toPng } from 'html-to-image';
import 'leaflet/dist/leaflet.css';

const ESRI_IMAGERY =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

const ESRI_LABELS =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

const ESRI_TRANSPORT =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}';

const OSM_STREETS =
  'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

const EXPORT_PIXEL_RATIO = 2;

function FitBoundary({ points }) {
  const map = useMap();

  useEffect(() => {
    if (points.length >= 3) {
      map.fitBounds(
        points.map(point => [
          Number(point.lat),
          Number(point.lng),
        ]),
        {
          padding: [80, 80],
          maxZoom: 17,
          animate: false,
        }
      );
    }
  }, [map, points]);

  return null;
}

// The exported image is the Leaflet viewport itself.
// Its dimensions and geographic bounds therefore match.
function CaptureMapReference({ metadataRef, mapElementRef }) {
  const map = useMap();

  useEffect(() => {
    function updateReference() {
      const bounds = map.getBounds();
      const size = map.getSize();
      const container = map.getContainer();

      const northWest = map.options.crs.project(
        bounds.getNorthWest()
      );

      const southEast = map.options.crs.project(
        bounds.getSouthEast()
      );

      mapElementRef.current = container;

      metadataRef.current = {
        format: 'BOVLEM_LANDWATCH_GEOREFERENCE_V2',
        crs: 'EPSG:3857',
        geographicCrs: 'EPSG:4326',

        zoom: map.getZoom(),
        capturedAt: new Date().toISOString(),

        imageWidth: Math.round(
          size.x * EXPORT_PIXEL_RATIO
        ),

        imageHeight: Math.round(
          size.y * EXPORT_PIXEL_RATIO
        ),

        pixelRatio: EXPORT_PIXEL_RATIO,

        mapViewport: {
          widthCssPixels: size.x,
          heightCssPixels: size.y,
          exportedPixelRatio: EXPORT_PIXEL_RATIO,
        },

        geographicBounds: {
          north: bounds.getNorth(),
          south: bounds.getSouth(),
          east: bounds.getEast(),
          west: bounds.getWest(),
        },

        projectedBounds: {
          minX: northWest.x,
          maxX: southEast.x,
          minY: southEast.y,
          maxY: northWest.y,
        },
      };
    }

    updateReference();

    map.on('moveend zoomend resize', updateReference);

    return () => {
      map.off('moveend zoomend resize', updateReference);
    };
  }, [map, metadataRef, mapElementRef]);

  return null;
}

export default function MapPreview({ points = [] }) {
  const [view, setView] = useState('hybrid');
  const [downloading, setDownloading] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState('');

  const mapElementRef = useRef(null);
  const metadataRef = useRef(null);

  const validPoints = points.filter(point =>
    Number.isFinite(Number(point.lat)) &&
    Number.isFinite(Number(point.lng))
  );

  const center = validPoints.length
    ? [
        Number(validPoints[0].lat),
        Number(validPoints[0].lng),
      ]
    : [0.3476, 32.5825];

  async function downloadMapImage() {
    if (!mapElementRef.current || !metadataRef.current) {
      setDownloadMessage(
        'Map reference information is not ready. Please try again.'
      );
      return;
    }

    try {
      setDownloading(true);
      setDownloadMessage('');

      // Allow the map tiles and overlays to finish rendering.
      await new Promise(resolve => setTimeout(resolve, 1500));

      const mapElement = mapElementRef.current;

      // Capture only the map viewport, not the surrounding controls.
      const dataUrl = await toPng(mapElement, {
        cacheBust: true,
        pixelRatio: EXPORT_PIXEL_RATIO,
        backgroundColor: '#ffffff',
      });

      const date = new Date().toISOString().slice(0, 10);

      const baseName = `BOVLEM-LandWatch-${view}-${date}`;

      const metadata = {
        ...metadataRef.current,

        imageFile: `${baseName}.png`,

        imageWidth: Math.round(
          mapElement.clientWidth * EXPORT_PIXEL_RATIO
        ),

        imageHeight: Math.round(
          mapElement.clientHeight * EXPORT_PIXEL_RATIO
        ),

        mapView: view,

        boundary: validPoints.map((point, index) => ({
          point: point.point || `P${index + 1}`,
          lat: Number(point.lat),
          lng: Number(point.lng),
        })),

        boundaryDescription:
          'Survey coordinates supplied to BOVLEM LandWatch. This is an indicative map boundary, not cadastral certification.',

        imageryProvider:
          view === 'street'
            ? 'OpenStreetMap'
            : 'Esri World Imagery',

        imageryDate:
          'Not supplied by the map service in this export.',

        exportDescription:
          'PNG capture of the Leaflet map viewport. Geographic bounds describe this viewport, not the surrounding page.',
      };

      // Download PNG.
      const imageLink = document.createElement('a');
      imageLink.href = dataUrl;
      imageLink.download = `${baseName}.png`;

      document.body.appendChild(imageLink);
      imageLink.click();
      document.body.removeChild(imageLink);

      // Download matching JSON reference.
      const metadataBlob = new Blob(
        [JSON.stringify(metadata, null, 2)],
        { type: 'application/json' }
      );

      const metadataUrl = URL.createObjectURL(metadataBlob);

      const metadataLink = document.createElement('a');
      metadataLink.href = metadataUrl;
      metadataLink.download = `${baseName}.json`;

      document.body.appendChild(metadataLink);
      metadataLink.click();
      document.body.removeChild(metadataLink);

      setTimeout(() => {
        URL.revokeObjectURL(metadataUrl);
      }, 5000);

      setDownloadMessage(
        'Map PNG and matching geographic reference JSON downloaded. Keep both files together.'
      );

    } catch (error) {
      console.error('Map image export failed:', error);

      setDownloadMessage(
        'Could not export the map. Some imagery tiles may not permit image capture. Please try again.'
      );

    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-3">

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3">
        <div>
          <h3 className="text-sm font-bold text-slate-800">
            Download property map
          </h3>

          <p className="text-xs text-slate-500">
            Save the map viewport with its boundary and geographic reference.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadMapImage}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {downloading ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Download size={17} />
          )}

          {downloading ? 'Preparing image...' : 'Download map image'}
        </button>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white">

        <div className="absolute right-3 top-3 z-[1000] flex max-w-[calc(100%-65px)] flex-wrap justify-end gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-lg">

          <button
            type="button"
            onClick={() => setView('satellite')}
            aria-pressed={view === 'satellite'}
            className={`rounded-lg px-3 py-2 text-xs font-semibold ${
              view === 'satellite'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Satellite
          </button>

          <button
            type="button"
            onClick={() => setView('hybrid')}
            aria-pressed={view === 'hybrid'}
            className={`rounded-lg px-3 py-2 text-xs font-semibold ${
              view === 'hybrid'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Satellite + labels
          </button>

          <button
            type="button"
            onClick={() => setView('street')}
            aria-pressed={view === 'street'}
            className={`rounded-lg px-3 py-2 text-xs font-semibold ${
              view === 'street'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Street map
          </button>

        </div>

        <MapContainer
          center={center}
          zoom={15}
          minZoom={3}
          maxZoom={20}
          scrollWheelZoom={true}
          zoomControl={true}
        >

          <CaptureMapReference
            metadataRef={metadataRef}
            mapElementRef={mapElementRef}
          />

          {view === 'street' ? (
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
              url={OSM_STREETS}
              maxNativeZoom={19}
              maxZoom={20}
              crossOrigin="anonymous"
            />
          ) : (
            <>
              <TileLayer
                attribution='Imagery &copy; <a href="https://www.esri.com/">Esri</a> and its imagery providers'
                url={ESRI_IMAGERY}
                maxNativeZoom={19}
                maxZoom={20}
                crossOrigin="anonymous"
              />

              {view === 'hybrid' && (
                <>
                  <TileLayer
                    attribution="Labels &copy; Esri"
                    url={ESRI_LABELS}
                    maxNativeZoom={19}
                    maxZoom={20}
                    opacity={0.95}
                    crossOrigin="anonymous"
                  />

                  <TileLayer
                    attribution="Transportation references &copy; Esri"
                    url={ESRI_TRANSPORT}
                    maxNativeZoom={19}
                    maxZoom={20}
                    opacity={0.85}
                    crossOrigin="anonymous"
                  />
                </>
              )}
            </>
          )}

          {validPoints.length >= 3 && (
            <Polygon
              positions={validPoints.map(point => [
                Number(point.lat),
                Number(point.lng),
              ])}
              pathOptions={{
                color: '#00e0a4',
                weight: 3,
                fillColor: '#00a878',
                fillOpacity: 0.18,
                lineJoin: 'round',
              }}
            />
          )}

          {validPoints.map((point, index) => (
            <CircleMarker
              key={`${point.point || 'point'}-${index}`}
              center={[
                Number(point.lat),
                Number(point.lng),
              ]}
              radius={6}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: '#075985',
                fillOpacity: 1,
              }}
            >
              <Popup>
                <strong>
                  {point.point || `Point ${index + 1}`}
                </strong>
                <br />
                Latitude: {Number(point.lat).toFixed(6)}
                <br />
                Longitude: {Number(point.lng).toFixed(6)}
              </Popup>
            </CircleMarker>
          ))}

          <FitBoundary points={validPoints} />

          <ScaleControl position="bottomleft" />

        </MapContainer>

      </div>

      {downloadMessage && (
        <p
          role="status"
          className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700"
        >
          {downloadMessage}
        </p>
      )}

      <p className="text-xs text-slate-500">
        The PNG is a capture of the displayed map, not an original full-resolution
        satellite image. The companion JSON contains geographic reference
        information for subsequent image processing. Imagery dates, coverage
        and resolution vary by location.
      </p>

    </div>
  );
}

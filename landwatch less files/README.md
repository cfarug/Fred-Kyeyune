# BOVLEM LandWatch — standalone MVP

This is a separate Next.js project. It does not import BOVLEM core code, AppContext, staff login, parcel registry, or BOVLEM databases.

## Run
1. Install Node.js compatible with Next.js 16.
2. In this folder run `npm install`.
3. Run `npm run dev` and open http://localhost:3000.
4. For a production build run `npm run build`, then `npm start`.

## Included
- Public LandWatch landing page and no-staff-login setup flow.
- Contact details form.
- Local survey plan selection (PDF/JPG/PNG, max 15 MB); the file is not uploaded or retained in this starter.
- CSV coordinate schedule import and manual entry.
- Explicit WGS84 geographic / WGS84 UTM conversion only.
- Boundary preview with selectable Esri World Imagery satellite tiles, satellite imagery with place/boundary labels, and OpenStreetMap street-map layer.
- Boundary polygon, corner markers, map zoom and scale control; map initially frames the parcel with surrounding context.
- CRS guidance explaining datum, projection, UTM zone and the limits of using district/region to infer a CRS.
- Health endpoint and enquiry API returning a reference.

## Map imagery and licensing
The prototype requests Esri World Imagery and Esri World Boundaries and Places tiles. Imagery coverage, capture date, resolution and availability vary by location; some areas may not have sufficiently recent or detailed imagery. The map is not a live feed. Before commercial production, obtain and configure an imagery service/license whose terms explicitly permit the intended commercial use, traffic and caching. Keep required provider attribution visible. The OpenStreetMap street layer is provided for reference; review the OSM tile usage policy before production use.

## Not live / not included yet
AI/OCR survey-plan extraction; UGRF and Arc 1960 transformations; persistent database; private file storage; payment gateway; historical image comparisons; automated AI change detection; alert scheduling; human review operations; secure customer report portal. Satellite tiles in this prototype are a map display only; they do not provide historical image comparison or automatic change detection.

Do not accept customer payments or represent monitoring as active until these services are implemented, tested and configured. The API currently returns an enquiry reference only and deliberately does not persist personal details or survey files.

## Coordinate safety
The converter only supports explicitly selected WGS84 and WGS84 UTM. It does not infer datum from Easting/Northing or district. Do not choose WGS84 for plans marked UGRF or Arc 1960. Those require validated transformations against authoritative control data. Uganda's geographic location may help identify a likely UTM zone, but it does not establish the datum or the exact zone printed on a particular survey plan.

## Production isolation
Deploy this project separately with its own hosting project/account, database, private object storage, payment credentials, AI credentials, satellite provider credentials, backups and administrator access. Do not share secrets or databases with BOVLEM core.

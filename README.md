# Falmouth FTTH FAT Guide

A map-first field guide prototype for collecting and finding FAT locations across the FTTH plant in Falmouth.

## Run It

From this folder:

```sh
python3 -m http.server 4173
```

Open:

```text
http://localhost:4173
```

## What It Does

- Shows a Falmouth-centered map.
- Requires an access code before opening the field map.
- Supports Viewer, Technician, and Admin roles.
- Saves FAT records in the browser's local storage.
- Adds FATs by clicking the map or using phone GPS.
- Tracks FAT code, linked FDT, area, landmark, pole number, port counts, status, coordinates, and notes.
- Searches by FAT, FDT, area, landmark, pole, status, or notes.
- Filters by FDT and status.
- Opens Google Maps directions to any FAT.
- Exports all records to CSV.

## Prototype Access Codes

These codes are for the first prototype only:

```text
Viewer: view2026
Technician: tech2026
Admin: admin2026
```

Role behavior:

- Viewer: search and navigate only.
- Technician: add, edit, export, and navigate.
- Admin: add, edit, delete, export, and navigate.

Important: these access codes live in the front-end JavaScript. That is acceptable for a quick field prototype, but it is not secure enough for production. Before using this with sensitive plant data, connect real authentication and a shared database such as Supabase or Firebase.

## Field Workflow

1. Open the app on the technician's phone.
2. Press **Add FAT**.
3. Press the location button or tap the FAT position on the map.
4. Enter the field details and save.
5. Use **Export CSV** to back up collected plant data.

This is a local prototype. For multi-technician live sharing, the next step is connecting it to Supabase or Firebase.

## Publish

Fastest first publish:

1. Create a Netlify account.
2. Choose **Add new site**.
3. Upload this folder or connect a GitHub repository.
4. Netlify will use `netlify.toml` and publish the static site.

No build command is needed.
# falmouth-fat-guide-site
# falmouth-fat-guide-site

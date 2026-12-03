'use client';

import { useEffect, useMemo, useState } from 'react';
import { Archive, ClipboardList, Download, FilePlus2, MapPin, Printer, Search, ShieldCheck, Trash2 } from 'lucide-react';

const STORAGE_KEY = 'landwatch.workspace.v1';
const emptyForm = { name: '', reference: '', location: '', notes: '' };

function dateLabel(value) {
  if (!value) return 'Date not recorded';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00`));
}

function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspacePage() {
  const [parcels, setParcels] = useState([]);
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [observation, setObservation] = useState({ date: '', source: 'Satellite imagery', notes: '' });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(stored)) setParcels(stored);
    } catch {
      setNotice('Saved browser data could not be read. You can still create a fresh workspace.');
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parcels));
  }, [parcels, ready]);

  const selected = parcels.find(parcel => parcel.id === selectedId) || parcels[0] || null;
  const visibleParcels = useMemo(() => {
    const term = filter.trim().toLowerCase();
    return parcels.filter(parcel => !term || [parcel.name, parcel.reference, parcel.location].some(value => value.toLowerCase().includes(term)));
  }, [filter, parcels]);

  function createParcel(event) {
    event.preventDefault();
    if (!form.name.trim()) return;
    const parcel = {
      id: crypto.randomUUID(),
      ...Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])),
      createdAt: new Date().toISOString(),
      observations: [],
    };
    setParcels(current => [parcel, ...current]);
    setSelectedId(parcel.id);
    setForm(emptyForm);
    setNotice('Parcel saved in this browser. Export a backup before using another device.');
  }

  function addObservation(event) {
    event.preventDefault();
    if (!selected || !observation.date || !observation.notes.trim()) return;
    const entry = { id: crypto.randomUUID(), ...observation, notes: observation.notes.trim(), createdAt: new Date().toISOString() };
    setParcels(current => current.map(parcel => parcel.id === selected.id ? { ...parcel, observations: [entry, ...parcel.observations] } : parcel));
    setObservation({ date: '', source: 'Satellite imagery', notes: '' });
    setNotice('Monitoring record saved locally. This is a manual observation, not automated change detection.');
  }

  function removeParcel(id) {
    if (!window.confirm('Delete this parcel and its locally saved monitoring records?')) return;
    setParcels(current => current.filter(parcel => parcel.id !== id));
    if (selectedId === id) setSelectedId('');
    setNotice('Parcel deleted from this browser.');
  }

  function printReport() {
    if (!selected) return;
    const printable = window.open('', '_blank', 'noopener,noreferrer');
    if (!printable) { setNotice('Allow pop-ups to print the report.'); return; }
    const escape = value => String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const entries = selected.observations.map(item => `<article><h3>${escape(dateLabel(item.date))} · ${escape(item.source)}</h3><p>${escape(item.notes)}</p></article>`).join('') || '<p>No monitoring records have been added.</p>';
    printable.document.write(`<!doctype html><html><head><title>LandWatch report — ${escape(selected.name)}</title><style>body{font:16px/1.5 Arial,sans-serif;max-width:760px;margin:40px auto;color:#172033}h1,h2{color:#064e3b}article{border-top:1px solid #cbd5e1;padding:12px 0}.notice{background:#fef3c7;padding:12px;border-radius:8px;font-size:13px}@media print{body{margin:0}}</style></head><body><p>BOVLEM LANDWATCH · PARCEL SUMMARY</p><h1>${escape(selected.name)}</h1><p><b>Reference:</b> ${escape(selected.reference || 'Not supplied')}<br><b>Location:</b> ${escape(selected.location || 'Not supplied')}<br><b>Created:</b> ${escape(dateLabel(selected.createdAt.slice(0, 10)))}</p><p>${escape(selected.notes || '')}</p><h2>Monitoring history</h2>${entries}<p class="notice"><b>Important:</b> This report summarizes user-entered records only. It is not a cadastral certification, verified land title, or automated satellite change assessment.</p><script>window.onload=()=>window.print()</script></body></html>`);
    printable.document.close();
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 md:px-8">
          <a href="/" className="text-xl font-black tracking-tight">BOVLEM <span className="text-emerald-400">LandWatch</span></a>
          <span className="rounded-full border border-emerald-700 px-3 py-1 text-xs font-semibold text-emerald-200">MVP workspace · payments off</span>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-8 md:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-sm font-bold uppercase tracking-wider text-emerald-700">Parcel workspace</p><h1 className="mt-1 text-3xl font-black">Your monitoring records</h1><p className="mt-2 max-w-2xl text-slate-600">Keep parcel details and dated observations together. Records are saved only in this browser on this device.</p></div>
          <button type="button" onClick={() => downloadJson({ version: 1, exportedAt: new Date().toISOString(), parcels }, 'landwatch-backup.json')} disabled={!parcels.length} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-bold disabled:opacity-40"><Download size={17}/>Export backup</button>
        </div>
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"><ShieldCheck className="mt-0.5 shrink-0" size={19}/><p><b>Local demo storage:</b> no account, cloud database, private image storage, scheduled monitoring, or automated change detection is connected. Browser data can be lost when site data is cleared. Avoid storing sensitive documents here.</p></div>
        {notice && <p role="status" className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">{notice}</p>}
        <div className="grid gap-6 lg:grid-cols-[350px_minmax(0,1fr)]">
          <aside className="space-y-5">
            <form onSubmit={createParcel} className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2"><FilePlus2 className="text-emerald-700" size={20}/><h2 className="text-lg font-bold">Add a parcel</h2></div>
              <label className="block text-sm font-semibold">Parcel name *<input required maxLength={100} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-lg border p-2.5 font-normal" placeholder="e.g. Nakawa plot"/></label>
              <label className="block text-sm font-semibold">Survey / parcel reference<input maxLength={100} value={form.reference} onChange={event => setForm({ ...form, reference: event.target.value })} className="mt-1 w-full rounded-lg border p-2.5 font-normal" placeholder="Optional reference"/></label>
              <label className="block text-sm font-semibold">Location<input maxLength={160} value={form.location} onChange={event => setForm({ ...form, location: event.target.value })} className="mt-1 w-full rounded-lg border p-2.5 font-normal" placeholder="District, area or coordinates"/></label>
              <label className="block text-sm font-semibold">Private notes<textarea maxLength={1000} value={form.notes} onChange={event => setForm({ ...form, notes: event.target.value })} className="mt-1 w-full rounded-lg border p-2.5 font-normal" rows={3}/></label>
              <button className="w-full rounded-lg bg-emerald-800 px-4 py-3 font-bold text-white hover:bg-emerald-900">Save parcel</button>
            </form>
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="relative"><Search className="absolute left-3 top-3 text-slate-400" size={17}/><input aria-label="Search parcels" value={filter} onChange={event => setFilter(event.target.value)} className="w-full rounded-lg border py-2.5 pl-10 pr-3" placeholder="Find a parcel"/></div>
              <div className="mt-3 space-y-2">
                {visibleParcels.map(parcel => <button key={parcel.id} onClick={() => setSelectedId(parcel.id)} className={`w-full rounded-xl border p-3 text-left ${selected?.id === parcel.id ? 'border-emerald-600 bg-emerald-50' : 'hover:bg-slate-50'}`}><span className="block font-bold">{parcel.name}</span><span className="mt-1 block truncate text-xs text-slate-600">{parcel.location || parcel.reference || 'No location details'}</span><span className="mt-1 block text-xs text-slate-500">{parcel.observations.length} observation(s)</span></button>)}
                {!visibleParcels.length && <p className="py-4 text-center text-sm text-slate-500">{parcels.length ? 'No matching parcels.' : 'Your saved parcels will appear here.'}</p>}
              </div>
            </section>
          </aside>
          <section className="min-h-96 rounded-2xl border bg-white p-5 shadow-sm md:p-7">
            {!selected ? <div className="flex min-h-80 flex-col items-center justify-center text-center"><Archive className="text-emerald-700" size={38}/><h2 className="mt-4 text-xl font-bold">Start your parcel workspace</h2><p className="mt-2 max-w-md text-sm text-slate-600">Add a parcel to begin keeping dated monitoring notes and preparing a printable summary.</p></div> : <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Selected parcel</p><h2 className="mt-1 text-2xl font-black">{selected.name}</h2><p className="mt-2 flex items-center gap-1 text-sm text-slate-600"><MapPin size={15}/>{selected.location || 'Location not provided'}{selected.reference ? ` · Ref: ${selected.reference}` : ''}</p>{selected.notes && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{selected.notes}</p>}</div><div className="flex gap-2"><button onClick={printReport} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold"><Printer size={16}/>Print report</button><button aria-label="Delete parcel" onClick={() => removeParcel(selected.id)} className="rounded-lg border border-red-200 p-2 text-red-700" title="Delete parcel"><Trash2 size={17}/></button></div></div>
              <form onSubmit={addObservation} className="my-6 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"><h3 className="mb-3 flex items-center gap-2 font-bold"><ClipboardList className="text-emerald-800" size={18}/>Add a monitoring observation</h3><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Observation date<input required type="date" value={observation.date} onChange={event => setObservation({ ...observation, date: event.target.value })} className="mt-1 w-full rounded-lg border bg-white p-2.5 font-normal"/></label><label className="text-sm font-semibold">Image / information source<select value={observation.source} onChange={event => setObservation({ ...observation, source: event.target.value })} className="mt-1 w-full rounded-lg border bg-white p-2.5 font-normal"><option>Satellite imagery</option><option>Site visit</option><option>Drone photograph</option><option>Aerial photograph</option><option>Other / unknown</option></select></label></div><label className="mt-3 block text-sm font-semibold">What did you observe?<textarea required maxLength={2000} value={observation.notes} onChange={event => setObservation({ ...observation, notes: event.target.value })} rows={3} className="mt-1 w-full rounded-lg border bg-white p-2.5 font-normal" placeholder="Record observations and context; do not treat this as verified change detection."/></label><button className="mt-3 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white">Save observation</button></form>
              <h3 className="mb-3 font-bold">Monitoring history</h3>{selected.observations.length ? <ol className="space-y-3">{selected.observations.map(entry => <li key={entry.id} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><b>{dateLabel(entry.date)}</b><span className="text-xs text-slate-500">{entry.source}</span></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{entry.notes}</p></li>)}</ol> : <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No observations yet. Add a dated note to start the history.</p>}
            </>}
          </section>
        </div>
        <footer className="mt-8 border-t pt-4 text-xs text-slate-500">{ready ? `${parcels.length} parcel(s) stored in this browser` : 'Loading local workspace…'} · No payment processing is enabled.</footer>
      </div>
    </main>
  );
}

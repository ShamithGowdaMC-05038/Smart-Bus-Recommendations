import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { EnrichedBus, StopRecord } from '../../types/transit';

interface BangaloreBusMapProps {
  buses: EnrichedBus[];
  stops: StopRecord[];
  selectedBusId?: string | null;
  routeStopIds?: string[];
  onSelectBus?: (bus: EnrichedBus) => void;
  heightClass?: string;
}

function getMarkerColor(bus: EnrichedBus): string {
  if (bus.status === 'breakdown') return '#64748b';
  if (bus.crowd.level === 'low') return '#059669';
  if (bus.crowd.level === 'moderate') return '#0d9488';
  if (bus.crowd.level === 'high') return '#d97706';
  return '#dc2626';
}

function createSafePopupElement(bus: EnrichedBus): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'text-xs text-slate-800 space-y-1 min-w-[180px]';

  const title = document.createElement('div');
  title.className = 'font-bold text-slate-900 text-sm';
  title.textContent = `${bus.routeNumber} · ${bus.fleetCode}`;
  wrap.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'text-slate-600';
  meta.textContent = `${bus.busType} · Next: ${bus.nextStopName}`;
  wrap.appendChild(meta);

  const stats = document.createElement('div');
  stats.className = 'pt-1 border-t border-slate-200 flex justify-between font-mono text-[11px]';
  const etaSpan = document.createElement('span');
  etaSpan.textContent = `ETA ${bus.etaNextStopMin}m`;
  const crowdSpan = document.createElement('span');
  crowdSpan.textContent = `${bus.crowd.label} (${bus.crowd.occupancyPct}%)`;
  stats.appendChild(etaSpan);
  stats.appendChild(crowdSpan);
  wrap.appendChild(stats);

  const note = document.createElement('div');
  note.className = 'text-[10px] text-slate-500';
  note.textContent = `Reliability ${bus.crowd.reliabilityScore}% · Simulated GPS`;
  wrap.appendChild(note);

  return wrap;
}

function createStopPopupElement(stop: StopRecord): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'text-xs text-slate-800 space-y-0.5';

  const title = document.createElement('div');
  title.className = 'font-semibold text-slate-900';
  title.textContent = stop.name;
  wrap.appendChild(title);

  const sub = document.createElement('div');
  sub.className = 'text-slate-500';
  sub.textContent = `${stop.code} · ${stop.area} · ${stop.shelterType}`;
  wrap.appendChild(sub);

  return wrap;
}

export function BangaloreBusMap({
  buses,
  stops,
  selectedBusId,
  routeStopIds,
  onSelectBus,
  heightClass = 'h-[460px]',
}: BangaloreBusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectBusRef = useRef(onSelectBus);

  useEffect(() => {
    onSelectBusRef.current = onSelectBus;
  }, [onSelectBus]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [12.955, 77.62],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · NammaBus Demonstration Layer',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const stopMap = new Map(stops.map((s) => [s.id, s]));

    // Draw selected route polyline if specified
    if (routeStopIds && routeStopIds.length >= 2) {
      const latLngs = routeStopIds
        .map((id) => stopMap.get(id))
        .filter((s): s is StopRecord => Boolean(s))
        .map((s) => [s.lat, s.lng] as [number, number]);

      if (latLngs.length >= 2) {
        L.polyline(latLngs, {
          color: '#0f766e',
          weight: 4,
          opacity: 0.78,
          dashArray: '8 6',
        }).addTo(group);
      }
    }

    // Draw stops
    const visibleStops =
      routeStopIds && routeStopIds.length > 0
        ? routeStopIds
            .map((id) => stopMap.get(id))
            .filter((s): s is StopRecord => Boolean(s))
        : stops;

    for (const stop of visibleStops) {
      L.circleMarker([stop.lat, stop.lng], {
        radius: 5,
        fillColor: '#ffffff',
        color: '#0f172a',
        weight: 2,
        fillOpacity: 1,
      })
        .bindPopup(createStopPopupElement(stop))
        .addTo(group);
    }

    // Draw buses
    for (const bus of buses) {
      const color = getMarkerColor(bus);
      const isSelected = bus.id === selectedBusId;

      const icon = L.divIcon({
        className: 'nammabus-marker',
        html: `<div style="display:flex;align-items:center;justify-content:center;padding:3px 7px;border-radius:8px;background:${color};color:#ffffff;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:600;border:${
          isSelected ? '2.5px solid #0f172a' : '1.5px solid #ffffff'
        };box-shadow:0 3px 10px rgba(15,23,42,0.28);white-space:nowrap;">${bus.routeNumber.replace(
          /[^A-Za-z0-9-]/g,
          ''
        )}</div>`,
        iconSize: [54, 24],
        iconAnchor: [27, 12],
      });

      const marker = L.marker([bus.currentLat, bus.currentLng], { icon })
        .bindPopup(createSafePopupElement(bus))
        .on('click', () => {
          onSelectBusRef.current?.(bus);
        });

      marker.addTo(group);
      if (isSelected) {
        map.panTo([bus.currentLat, bus.currentLng], { animate: true });
      }
    }
  }, [buses, stops, selectedBusId, routeStopIds]);

  return (
    <div
      data-testid="bangalore-bus-map"
      className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" aria-label="Interactive Bangalore Bus Map" />
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-[11px] text-slate-700 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-slate-900">Crowd Legend:</span>
          <span className="text-emerald-700 font-medium">Low (&lt;38%)</span>
          <span className="text-teal-700 font-medium">Moderate</span>
          <span className="text-amber-700 font-medium">High</span>
          <span className="text-rose-700 font-medium">Very High</span>
        </div>
      </div>
    </div>
  );
}

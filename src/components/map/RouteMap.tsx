"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface LatLng {
  lat: number;
  lng: number;
}

function Fit({ points, follow }: { points: LatLng[]; follow: boolean }) {
  const map = useMap();
  const last = points[points.length - 1];
  const n = points.length;
  useEffect(() => {
    if (n === 0) return;
    if (follow || n === 1) {
      map.setView([last.lat, last.lng], Math.max(map.getZoom(), 17));
    } else {
      map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])), {
        padding: [24, 24],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, follow, map]);
  return null;
}

export default function RouteMap({
  points,
  follow = false,
}: {
  points: LatLng[];
  follow?: boolean;
}) {
  const center: [number, number] = points.length
    ? [points[points.length - 1].lat, points[points.length - 1].lng]
    : [19.4326, -99.1332];
  const line = points.map((p) => [p.lat, p.lng] as [number, number]);
  return (
    <MapContainer center={center} zoom={16} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {line.length > 1 && <Polyline positions={line} pathOptions={{ color: "#0f766e", weight: 5 }} />}
      {points.length > 0 && (
        <>
          <CircleMarker
            center={[points[0].lat, points[0].lng]}
            radius={7}
            pathOptions={{ color: "#fff", weight: 2, fillColor: "#16a34a", fillOpacity: 1 }}
          />
          <CircleMarker
            center={center}
            radius={8}
            pathOptions={{ color: "#fff", weight: 2, fillColor: "#dc2626", fillOpacity: 1 }}
          />
        </>
      )}
      <Fit points={points} follow={follow} />
    </MapContainer>
  );
}

import { IncidentCard } from "./IncidentCard.jsx";

export function IncidentList({ incidents, onUpdated }) {
  return (
    <ul className="incident-list">
      {incidents.map((incident) => (
        <IncidentCard key={incident._id} incident={incident} onUpdated={onUpdated} />
      ))}
    </ul>
  );
}

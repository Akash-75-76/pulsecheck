export function SummaryCards({ totals }) {
  const cards = [
    { label: "Monitors", value: totals.monitors },
    { label: "Up", value: totals.up },
    { label: "Down", value: totals.down },
    { label: "Paused", value: totals.paused },
    { label: "Open incidents", value: totals.openIncidents },
  ];

  return (
    <div className="summary-cards">
      {cards.map((card) => (
        <div className="summary-card" key={card.label}>
          <p className="summary-card-value">{card.value}</p>
          <p className="summary-card-label">{card.label}</p>
        </div>
      ))}
    </div>
  );
}

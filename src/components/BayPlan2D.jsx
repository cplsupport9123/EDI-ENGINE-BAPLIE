import React from 'react';


// Constants for SVG layout
const CELL_WIDTH = 24;
const CELL_HEIGHT = 24;
const CELL_GAP = 2;
const HATCH_LEVEL_Y = 180;
const HOLD_HEIGHT = 150;

// Row index calculation
function calculateRowIndex(rowNumber) {
  const num = parseInt(rowNumber, 10);
  if (num === 0) return 0;
  if (num % 2 === 0) return -(num / 2);
  return Math.ceil(num / 2);
}

function BayView2D({ bayContainers, highlightedId, onContainerClick, displayMode }) {
  // Map rows to grid indices
  const gridIndices = bayContainers.map(c => calculateRowIndex(c.row));
  const uniqueRows = Array.from(new Set(bayContainers.map(c => c.row))).sort((a, b) => parseInt(a) - parseInt(b));
  const uniqueTiers = Array.from(new Set(bayContainers.map(c => c.tier))).sort((a, b) => parseInt(a) - parseInt(b));
  const maxIndex = Math.max(...gridIndices.map(Math.abs));
  const totalColumns = (2 * maxIndex) + 1;
  const centerOffset = maxIndex;
  const svgWidth = totalColumns * (CELL_WIDTH + CELL_GAP) + 60; // extra for axis
  const svgHeight = HATCH_LEVEL_Y + HOLD_HEIGHT + 100;

  // Split containers into hold and deck
  const holdContainers = bayContainers.filter(c => parseInt(c.tier, 10) <= 40);
  const deckContainers = bayContainers.filter(c => parseInt(c.tier, 10) >= 80);

  // Find min/max tier for each stack
  function getMinTier(containers) {
    const byRow = {};
    containers.forEach(c => {
      const idx = calculateRowIndex(c.row);
      if (!byRow[idx] || parseInt(c.tier, 10) < byRow[idx]) {
        byRow[idx] = parseInt(c.tier, 10);
      }
    });
    return byRow;
  }
  function getMaxTier(containers) {
    const byRow = {};
    containers.forEach(c => {
      const idx = calculateRowIndex(c.row);
      if (!byRow[idx] || parseInt(c.tier, 10) > byRow[idx]) {
        byRow[idx] = parseInt(c.tier, 10);
      }
    });
    return byRow;
  }
  const minTierHold = getMinTier(holdContainers);
  const maxTierHold = getMaxTier(holdContainers);
  const minTierDeck = getMinTier(deckContainers);
  const maxTierDeck = getMaxTier(deckContainers);

  // Render containers
  function renderContainers(containers, isHold) {
    return containers.map(c => {
      const gridIdx = calculateRowIndex(c.row);
      const n = (parseInt(c.tier, 10) - (isHold ? minTierHold[gridIdx] : minTierDeck[gridIdx])) / 2;
      const x = 50 + (centerOffset + gridIdx) * (CELL_WIDTH + CELL_GAP);
      let y;
      if (isHold) {
        // Hold containers: build upward from hatch line
        const stackHeight = ((maxTierHold[gridIdx] - minTierHold[gridIdx]) / 2 + 1) * (CELL_HEIGHT + CELL_GAP);
        y = HATCH_LEVEL_Y + stackHeight - (n * (CELL_HEIGHT + CELL_GAP)) - CELL_HEIGHT;
      } else {
        // Deck containers: build upward from hatch line (SVG y decreases upward)
        y = HATCH_LEVEL_Y - (n * (CELL_HEIGHT + CELL_GAP)) - CELL_HEIGHT;
      }
      // Color logic
      let fill = '#e0e0e0';
      if (c.status === 'reefer') fill = '#90caf9';
      else if (c.imoClass && c.imoClass !== 'N/A') fill = '#ef9a9a';
      else if (c.status === 'empty') fill = '#fffde7';
      else fill = '#c8e6c9';
      const stroke = c.id === highlightedId ? '#1976d2' : '#333';
      const strokeWidth = c.id === highlightedId ? 3 : 1;
      return (
        <g key={c.id} onClick={() => onContainerClick(c.id)} style={{ cursor: 'pointer' }}>
          <rect
            x={x}
            y={y}
            width={CELL_WIDTH}
            height={CELL_HEIGHT}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            rx={4}
          />
          <title>{`ID: ${c.id}\nISO: ${c.isoCode}\nTier: ${c.tier}\nRow: ${c.row}`}</title>
        </g>
      );
    });
  }

  return (
    <svg width={svgWidth} height={svgHeight} style={{ background: '#fafafa', border: '1px solid #ccc', width: '100%' }}>
      {/* Row axis labels (X-axis) */}
      {uniqueRows.map(row => {
        const gridIdx = calculateRowIndex(row);
        const x = 50 + (centerOffset + gridIdx) * (CELL_WIDTH + CELL_GAP) + CELL_WIDTH / 2;
        // Place row label closer to the container bottom
        const y = HATCH_LEVEL_Y + HOLD_HEIGHT + 6;
        return (
          <text
            key={row}
            x={x}
            y={y-60}
            textAnchor="middle"
            fontSize={12}
            fill="#222"
            fontWeight="bold"
          >{row}</text>
        );
      })}
      {/* Tier axis labels (Y-axis) for hold */}
      {Object.entries(minTierHold).map(([gridIdx, minTier]) => {
        // For each row, get unique tier values and render only one label per (row, tier)
        const tiersForRow = Array.from(new Set(
          holdContainers
            .filter(c => calculateRowIndex(c.row) == gridIdx)
            .map(c => Number(c.tier))
        )).sort((a, b) => a - b);
        const stackHeight = tiersForRow.length * (CELL_HEIGHT + CELL_GAP);
        return tiersForRow.map((t, idx) => {
          // Y position based on sorted order, not arithmetic progression
          const y = HATCH_LEVEL_Y + stackHeight - (idx * (CELL_HEIGHT + CELL_GAP)) - CELL_HEIGHT + CELL_HEIGHT / 2;
          return (
            <text
              key={`hold-tier-${gridIdx}-${t}`}
              x={40}
              y={y}
              textAnchor="end"
              fontSize={11}
              fill="#444"
            >{t}</text>
          );
        });
      })}
      {/* Tier axis labels (Y-axis) for deck */}
      {Object.entries(minTierDeck).map(([gridIdx, minTier]) => {
        // Get all unique tier values for this row in deck
        const tiersForRow = deckContainers
          .filter(c => calculateRowIndex(c.row) == gridIdx)
          .map(c => c.tier)
          .sort((a, b) => a - b);
        return tiersForRow.map(t => {
          const n = (t - minTier) / 2;
          const y = HATCH_LEVEL_Y - (n * (CELL_HEIGHT + CELL_GAP)) - CELL_HEIGHT + CELL_HEIGHT / 2;
          return (
            <text
              key={`deck-tier-${gridIdx}-${t}`}
              x={40}
              y={y}
              textAnchor="end"
              fontSize={11}
              fill="#444"
            >{t}</text>
          );
        });
      })}
      {/* Hatch Cover Line */}
      <line x1={0} y1={HATCH_LEVEL_Y} x2={svgWidth} y2={HATCH_LEVEL_Y} stroke="#333" strokeWidth={2} />
      {/* Hold Containers */}
      {renderContainers(holdContainers, true)}
      {/* Deck Containers */}
      {renderContainers(deckContainers, false)}
    </svg>
  );
}

export default BayView2D;

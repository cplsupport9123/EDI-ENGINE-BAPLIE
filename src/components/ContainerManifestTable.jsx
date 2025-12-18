import React, { useState } from 'react';
import { TableContainer, Table, TableHead, TableRow, TableCell, TableBody, Paper, Chip } from '@mui/material';
import AlertTriangleIcon from '@mui/icons-material/Warning';

const columns = [
  { id: 'id', label: 'No.' },
  { id: 'contNo', label: 'Container Number' },
  { id: 'isoCode', label: 'ISO Code' },
  { id: 'grossWt', label: 'Weight (KGM)' },
  { id: 'status', label: 'Status' },
  { id: 'pol', label: 'Load Port' },
  { id: 'carrier', label: 'Carrier' },
  { id: 'pod', label: 'Delivery Port' },
  { id: 'imoClass', label: 'IMO Class' },
  { id: 'bay', label: 'Bay' },
  { id: 'row', label: 'Row' },
  { id: 'tier', label: 'Tier' },
  { id: 'fullLine', label: 'Cell Position' },
  { id: 'isReefer', label: 'Reefer' },
  { id: 'reeferTemp', label: 'Temperature' },
];

function descendingComparator(a, b, orderBy) {
  if (b[orderBy] < a[orderBy]) {
    return -1;
  }
  if (b[orderBy] > a[orderBy]) {
    return 1;
  }
  return 0;
}

function getComparator(order, orderBy) {
  return order === 'desc'
    ? (a, b) => descendingComparator(a, b, orderBy)
    : (a, b) => -descendingComparator(a, b, orderBy);
}

function stableSort(array, comparator) {
  const stabilizedThis = array.map((el, index) => [el, index]);
  stabilizedThis.sort((a, b) => {
    const order = comparator(a[0], b[0]);
    if (order !== 0) return order;
    return a[1] - b[1];
  });
  return stabilizedThis.map((el) => el[0]);
}

const ContainerManifestTable = ({ containerData, highlightedContainerId, handleTableRowClick }) => {
  const [order, setOrder] = useState('asc');
  const [orderBy, setOrderBy] = useState('id');
  const [filterText, setFilterText] = useState('');

  const handleRequestSort = (property) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };

  const handleFilterChange = (e) => {
    setFilterText(e.target.value);
  };

  // Filter logic: match any field containing filterText
  const filteredData = containerData.filter((row) =>
    columns.some((col) => {
      const val = row[col.id];
      if (val == null) return false;
      return String(val).toLowerCase().includes(filterText.toLowerCase());
    })
  );

  const sortedData = stableSort(filteredData, getComparator(order, orderBy));

  return (
    <Paper sx={{ width: '100%', maxWidth: '100vw', overflowX: 'auto', maxHeight: 400, p: 2 }}>
      <div style={{ marginBottom: 8 }}>
        <input
          type="text"
          placeholder="Filter..."
          value={filterText}
          onChange={handleFilterChange}
          style={{ padding: '4px 8px', fontSize: '1rem', width: 200 }}
        />
      </div>
      <TableContainer sx={{ minWidth: 1200, width: 'fit-content' }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              {columns.map((col) => (
                <TableCell
                  key={col.id}
                  sortDirection={orderBy === col.id ? order : false}
                  style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}
                  onClick={() => handleRequestSort(col.id)}
                >
                  {col.label}
                  {orderBy === col.id ? (order === 'desc' ? ' ▼' : ' ▲') : ''}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {sortedData.map((c) => (
              <TableRow
                key={c.id}
                onClick={() => handleTableRowClick(c.id)}
                hover
                selected={c.id === highlightedContainerId}
                sx={{ cursor: 'pointer', fontSize: '0.85rem' }}
              >
                <TableCell>{c.id}</TableCell>
                <TableCell>{c.contNo}</TableCell>
                <TableCell>{c.isoCode}</TableCell>
                <TableCell>{c.grossWt.toLocaleString()} {c.weightUnit || 'KGM'}</TableCell>
                <TableCell>
                  <Chip
                    label={
                      c.status && c.status.includes('Empty') ? 'Empty' :
                      (c.status && c.status.includes('LCL') ? 'LCL' : 'FCL')
                    }
                    color={
                      c.status && c.status.includes('Empty') ? 'default' :
                      (c.status && c.status.includes('LCL') ? 'warning' : 'success')
                    }
                    size="small"
                  />
                </TableCell>
                <TableCell>{c.pol || '-'}</TableCell>
                <TableCell>{c.carrier || '-'}</TableCell>
                <TableCell>{c.pod || '-'}</TableCell>
                <TableCell>
                  {c.imoClass !== 'N/A' ? (
                    <Chip icon={<AlertTriangleIcon sx={{ color: 'red' }} />} label={c.imoClass} color="error" size="small" />
                  ) : (
                    '-'
                  )}
                </TableCell>
                <TableCell>{c.bay}</TableCell>
                <TableCell>{c.row}</TableCell>
                <TableCell>{c.tier}</TableCell>
                <TableCell sx={{ maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.fullLine}</TableCell>
                <TableCell>{c.isReefer ? <Chip label="Reefer" color="primary" size="small" /> : ''}</TableCell>
                <TableCell>{c.isReefer && c.reeferTemp ? `${c.reeferTemp}°C` : (c.isReefer ? 'Reefer' : '')}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
};

// ...existing code...

export default ContainerManifestTable;

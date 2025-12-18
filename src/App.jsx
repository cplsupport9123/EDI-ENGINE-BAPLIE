import PublicIcon from '@mui/icons-material/Public';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import ArticleIcon from '@mui/icons-material/Article';
import FileUploader from './components/FileUploader';
import ContainerManifestTable from './components/ContainerManifestTable';
import BayView2D from './components/BayPlan2D';
import FloatingManifestCard from './components/FloatingManifestCard';
import NavBar from './components/NavBar';
import Footer from './components/Footer';
import HelpModal from './components/HelpModal';
import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import {
    ThemeProvider,
    CssBaseline,
    Box,
    Button,
    Paper,
    Typography,
    Chip,
    Divider,
    Card,
    CardHeader,
    CardContent,
    Grid,
    TableContainer,
    Table,
    TableHead,
    TableRow,
    TableCell,
    TableBody,
    CircularProgress
} from '@mui/material';
import DirectionsBoatIcon from '@mui/icons-material/DirectionsBoat';
import { getTheme } from './utils/themeHandler';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { parseBaplieData, parseBaplieData22, formatCompileTime } from './utils/baplieParser';
import { csvHeaders, getCsvRows, toCsvString } from './utils/csvExport';
import { initThreeJS, drawContainers } from './utils/threeStowage';

// Make THREE globally available for legacy code



// --- React Component ---

const App = () => {
    const [helpOpen, setHelpOpen] = useState(false);
    const [themeMode, setThemeMode] = React.useState('light');
    const [viewMode, setViewMode] = useState('3d'); // '3d' or '2d'
    const theme = getTheme(themeMode);
    const canvasRef = useRef(null);
    const [status, setStatus] = useState('initial'); // 'initial', 'loading', 'loaded', 'error'
    const [vesselInfo, setVesselInfo] = useState({ name: 'N/A', voyage: 'N/A', pol: 'N/A', pod: 'N/A' });
    const [containerData, setContainerData] = useState([]);
    const [headerInfo, setHeaderInfo] = useState({});
    const [highlightedContainerId, setHighlightedContainerId] = useState(null);
    const [error, setError] = useState(null);
    const [selectedBayFilter, setSelectedBayFilter] = useState('ALL');
    const [baplieVersion, setBaplieVersion] = useState('');
    // Get unique bay numbers for dropdown
    const bayOptions = Array.from(new Set(containerData.map(c => c.bay))).sort((a, b) => a - b);
            // Unique bay list for dropdown
            const uniqueBays = useMemo(() => {
                return Array.from(new Set(containerData.map(c => c.bay))).sort((a, b) => a - b);
            }, [containerData]);
    // Filter containers for selected bay
        // Group containers by bay for 2D view
        const filteredBaysFor2D = useMemo(() => {
            if (selectedBayFilter === 'ALL') {
                // Group all containers by bay
                const groups = {};
                containerData.forEach(c => {
                    if (!groups[c.bay]) groups[c.bay] = [];
                    groups[c.bay].push(c);
                });
                return Object.entries(groups).sort((a, b) => a[0] - b[0]);
            } else {
                // Only selected bay
                const bayNum = Number(selectedBayFilter);
                const group = containerData.filter(c => c.bay === bayNum);
                return [[bayNum, group]];
            }
        }, [containerData, selectedBayFilter]);

    // --- File Handling and Data Processing ---
    const handleFileChange = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        setStatus('loading');
        setError(null);

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const baplieText = e.target.result;
                // Detect BAPLIE version
                let version = '1.5';
                if (baplieText.includes('SMDG22')) {
                    version = '2.2';
                } else if (baplieText.includes('BAPLIE22')) {
                    version = '2.2';
                } else if (baplieText.includes('BAPLIE15')) {
                    version = '1.5';
                }

                setBaplieVersion(version);

                let containers, vesselInfo, headerInfo;
                if (version === '2.2') {
                    ({ containers, vesselInfo, headerInfo } = parseBaplieData22(baplieText));
                } else {
                    ({ containers, vesselInfo, headerInfo } = parseBaplieData(baplieText));
                }
                if (containers.length === 0) {
                    throw new Error("No container records found in the BAPLIE file.");
                }
                setVesselInfo(vesselInfo);
                setContainerData(containers);
                setHeaderInfo(headerInfo);
                setStatus('loaded');
                setHighlightedContainerId(null);
            } catch (e) {
                console.error("Error processing BAPLIE data:", e);
                setError(`Failed to parse BAPLIE data. Please check file format. Detail: ${e.message}`);
                setStatus('error');
                setContainerData([]);
                setBaplieVersion('');
            }
        };
        reader.onerror = () => {
            setError("Failed to read file.");
            setStatus('error');
            setBaplieVersion('');
        };
        reader.readAsText(file);
    };

    // CSV Export Headers
const csvHeaders = [
  'CONTAINER NO', 'ISO', 'FULL / EMPTY', 'GROSS WT', 'COMMODITY', 'TEMP REQUIRED',
  'IMO', 'UN', 'HC STATUS', 'OOG STATUS', 'CELL POSITION', 'AGENT', 'POL', 'POD'
];

// Map container data to CSV rows
const getCsvRows = (containerData) => {
  return containerData.map(c => {
      // FULL / EMPTY logic: use status as shown in UI
      console.log('Container status:', c.status);
      let fullEmpty = c.status || '';

    // IMO logic: blank if not present or 'N/A'
    let imo = '';
    if (c.imoClass && c.imoClass !== 'N/A') imo = c.imoClass;

    // Cell position logic: 2-digit bay, 2-digit row, 2-digit tier, no delimiter
    let cellPosition = '';
    if (typeof c.bay === 'number' && typeof c.row === 'number' && typeof c.tier === 'number') {
      const bayStr = c.bay.toString().padStart(2, '0');
      const rowStr = c.row.toString().padStart(2, '0');
      const tierStr = c.tier.toString().padStart(2, '0');
      cellPosition = `${bayStr}${rowStr}${tierStr}`;
    }

    return {
      'CONTAINER NO': c.contNo || '',
      'ISO': c.isoCode || '',
      'FULL / EMPTY': fullEmpty,
      'GROSS WT': c.grossWt || '',
      'COMMODITY': c.commodity || '',
      'TEMP REQUIRED': c.reeferTemp || '',
      'IMO': imo,
      'UN': c.unNumber || '',
      'HC STATUS': c.isHighCube ? 'HC' : '',
      'OOG STATUS': c.isOOG ? 'OOG' : '',
      'CELL POSITION': cellPosition,
      'AGENT': c.carrier || '',
      'POL': c.pol || '',
      'POD': c.pod || ''
    };
  });
};

// Convert rows to CSV string
const toCsvString = (rows) => {
  const headerLine = csvHeaders.join(',');
  const dataLines = rows.map(row => csvHeaders.map(h => `"${row[h] || ''}"`).join(','));
  return [headerLine, ...dataLines].join('\r\n');
};

// Export CSV handler
const handleExportCsv = () => {
  const rows = getCsvRows(containerData);
  const csv = toCsvString(rows);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'baplie_export.csv';
  a.click();
  URL.revokeObjectURL(url);
};

    // --- Three.js Initialization Effect ---
    // For 3D view, use bay-filtered containers
    const filteredContainers3D = useMemo(() => {
      if (selectedBayFilter === 'ALL') {
        return containerData;
      } else {
        const bayNum = Number(selectedBayFilter);
        return containerData.filter(c => c.bay === bayNum);
      }
    }, [containerData, selectedBayFilter]);

    useEffect(() => {
        // Only run initialization if data is loaded and dependencies are present
        if (status !== 'loaded' || filteredContainers3D.length === 0 || !canvasRef.current) {
            return;
        }

        const cleanup = initThreeJS(canvasRef, filteredContainers3D, selectedBayFilter === 'ALL' ? null : Number(selectedBayFilter));

        let lastHoveredId = null;
        const handlePointerMove = (event) => {
            if (!canvasRef.current || !window.raycaster || !window.camera || !window.containerMeshes) return;
            const mouse = { x: 0, y: 0 };
            mouse.x = (event.offsetX / canvasRef.current.clientWidth) * 2 - 1;
            mouse.y = -(event.offsetY / canvasRef.current.clientHeight) * 2 + 1;
            window.raycaster.setFromCamera(mouse, window.camera);
            const intersects = window.raycaster.intersectObjects(window.containerMeshes);
            if (intersects.length > 0) {
                const intersectedMesh = intersects[0].object;
                const containerId = intersectedMesh.userData.id;
                if (lastHoveredId !== containerId) {
                    drawContainers(filteredContainers3D, containerId, window.scene, window.camera, window.controls, window.containerMeshes);
                    lastHoveredId = containerId;
                }
            } else if (lastHoveredId !== null) {
                drawContainers(filteredContainers3D, highlightedContainerId, window.scene, window.camera, window.controls, window.containerMeshes);
                lastHoveredId = null;
            }
        };

        const handlePointerDown = (event) => {
            if (!canvasRef.current || !window.raycaster || !window.camera || !window.containerMeshes) return;
            const mouse = { x: 0, y: 0 };
            mouse.x = (event.offsetX / canvasRef.current.clientWidth) * 2 - 1;
            mouse.y = -(event.offsetY / canvasRef.current.clientHeight) * 2 + 1;
            window.raycaster.setFromCamera(mouse, window.camera);
            const intersects = window.raycaster.intersectObjects(window.containerMeshes);
            if (intersects.length > 0) {
                const intersectedMesh = intersects[0].object;
                const containerId = intersectedMesh.userData.id;
                setHighlightedContainerId(containerId);
            } else {
                setHighlightedContainerId(null);
            }
        };

        const canvas = canvasRef.current;
        canvas.addEventListener('pointerdown', handlePointerDown);
        canvas.addEventListener('pointermove', handlePointerMove);

        // Cleanup
        return () => {
            cleanup();
            canvas.removeEventListener('pointerdown', handlePointerDown);
            canvas.removeEventListener('pointermove', handlePointerMove);
        };
    }, [status, filteredContainers3D, selectedBayFilter]);

    // --- Highlight Effect (Re-render 3D scene when highlight changes) ---
    useEffect(() => {
        if (status === 'loaded' && window.THREE && window.scene && window.camera && window.controls && window.containerMeshes) {
            drawContainers(filteredContainers3D, highlightedContainerId, window.scene, window.camera, window.controls, window.containerMeshes);
        }
    }, [highlightedContainerId, filteredContainers3D, status]);


    // --- UI Logic ---
    const handleTableRowClick = useCallback((id) => {
        setHighlightedContainerId(id);
    }, []);

    const highlightedContainer = useMemo(() => {
        return containerData.find(c => c.id === highlightedContainerId);
    }, [containerData, highlightedContainerId]);

    const getStatusStyle = (status) => {
        if (status.includes('Empty')) return 'bg-gray-200 text-gray-800';
        if (status.includes('Laden')) return 'bg-green-100 text-green-800';
        return 'bg-yellow-100 text-yellow-800';
    }
    // --- Render JSX ---

    // Modularized: FileUploader.jsx

    // Keep as inline for now

    // Keep as inline for now

    return (
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <NavBar themeMode={themeMode} setThemeMode={setThemeMode} />
            <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', p: 2 }}>
                {/* Theme Toggle and Export CSV Buttons */}
                <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                    <Button variant="contained" color="primary" onClick={handleExportCsv} disabled={containerData.length === 0} sx={{ ml: 2 }}>
                        Export CSV
                    </Button>
                </Box>
                {/* Existing App UI below */}
                <Paper elevation={2} sx={{ mb: 3, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h5" color="primary" sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                        <DirectionsBoatIcon sx={{ mr: 1 }} /> BAPLIE Viewer
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Typography variant="body2" sx={{ fontWeight: 'bold', display: 'inline' }}>File Status:</Typography>
                        <Chip label={status.toUpperCase()} color={status === 'loaded' ? 'success' : status === 'error' ? 'error' : 'warning'} sx={{ ml: 1 }} />
                        <Button variant="outlined" color="primary" sx={{ ml: 2 }} onClick={() => {
                            setStatus('initial');
                            setVesselInfo({ name: 'N/A', voyage: 'N/A', pol: 'N/A', pod: 'N/A' });
                            setContainerData([]);
                            setHeaderInfo({});
                            setHighlightedContainerId(null);
                            setError(null);
                            setSelectedBay(null);
                            setBaplieVersion('');
                        }}>Reset</Button>
                                                {/* View Mode Toggle */}
                                                {status === 'loaded' && (
                                                    <Button variant="outlined" sx={{ ml: 2 }} onClick={() => setViewMode(viewMode === '3d' ? '2d' : '3d')}>
                                                        {viewMode === '3d' ? 'Show 2D Bay Plan' : 'Show 3D Stowage'}
                                                    </Button>
                                                )}
                    </Box>
                </Paper>
                {status === 'initial' && <FileUploader handleFileChange={handleFileChange} />}
                {status === 'loading' && (
                    <Paper elevation={3} sx={{ p: 4, mt: 4, textAlign: 'center', height: 220 }}>
                        <CircularProgress color="primary" sx={{ mb: 2 }} />
                        <Typography variant="h6" sx={{ mb: 1 }}>Parsing BAPLIE Data...</Typography>
                        <Typography variant="body2" color="text.secondary">
                            Processing {containerData.length} records found.
                        </Typography>
                    </Paper>
                )}
                {status === 'error' && (
                    <Paper elevation={3} sx={{ p: 3, mt: 4, textAlign: 'center', bgcolor: '#ffebee', color: '#b71c1c' }}>
                        <Typography variant="h6" sx={{ mb: 1 }}>Data Error</Typography>
                        <Typography variant="body2" sx={{ mb: 2 }}>{error}</Typography>
                        <Button variant="contained" color="error" onClick={() => setStatus('initial')}>Try Again</Button>
                    </Paper>
                )}
                {/* Bay selection dropdown outside main block */}
                                {status === 'loaded' && uniqueBays.length > 0 && (
                                    <Box sx={{ mb: 2 }}>
                                        <Typography variant="body2" sx={{ mr: 2, fontWeight: 'bold' }}>Select Bay:</Typography>
                                        <select value={selectedBayFilter} onChange={e => setSelectedBayFilter(e.target.value)} style={{ fontSize: 16, padding: '4px 12px' }}>
                                            <option value="ALL">All Bays</option>
                                            {uniqueBays.map(bay => (
                                                <option key={bay} value={bay}>{bay.toString().padStart(3, '0')}</option>
                                            ))}
                                        </select>
                                    </Box>
                                )}
                {(status === 'loaded' || status === 'loading') && (
                    <Box>
                        {/* Header Info Display */}
                        {headerInfo && Object.keys(headerInfo).length > 0 && (
                            <Paper elevation={1} sx={{ mb: 2, p: 2, bgcolor: 'background.paper' }}>
                                <Typography variant="subtitle1" color="text.primary" sx={{ fontWeight: 'bold', mb: 1 }}>BAPLIE Header Details</Typography>
                                <Grid container spacing={1}>
                                    <Grid item xs={12} sm={6} md={4}><b>Sender:</b> {headerInfo.sender}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>Recipient:</b> {headerInfo.recipient}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>Message Ref:</b> {headerInfo.msgRef}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>Vessel:</b> {headerInfo.vesselName}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>Voyage:</b> {headerInfo.dischargeVoyage}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>POL:</b> {headerInfo.pol}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>POD:</b> {headerInfo.pod}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>Document No:</b> {headerInfo.docNum}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>Compile Time:</b> {formatCompileTime(headerInfo.msgCompileTime)}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>Loading Voyage:</b> {headerInfo.loadingVoyage}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>Carrier Code:</b> {headerInfo.carrierCode}</Grid>
                                    <Grid item xs={12} sm={6} md={4}><b>BAPLIE Version:</b> {baplieVersion}</Grid>
                                </Grid>
                            </Paper>
                        )}
                        {/* Summary Table UI */}
                        {headerInfo && headerInfo.summary && (
                            <Paper elevation={2} sx={{ mb: 2, p: 2, bgcolor: 'background.paper' }}>
                                <Typography variant="subtitle1" color="text.primary" sx={{ fontWeight: 'bold', mb: 1 }}>Summary by Port</Typography>
                                <TableContainer>
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell>Port</TableCell>
                                                <TableCell>Units</TableCell>
                                                <TableCell>TEU</TableCell>
                                                <TableCell>Total Weight</TableCell>
                                                <TableCell>RF</TableCell>
                                                <TableCell>DRY</TableCell>
                                                <TableCell>Class</TableCell>
                                                <TableCell>Full</TableCell>
                                                <TableCell>Mt</TableCell>
                                                <TableCell>40'</TableCell>
                                                <TableCell>40' - Weight</TableCell>
                                                <TableCell>20'</TableCell>
                                                <TableCell>20' - Weight</TableCell>
                                                <TableCell>BB - Units</TableCell>
                                                <TableCell>BB - Weight</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            <TableRow>
                                                <TableCell>{headerInfo.summary.port}</TableCell>
                                                <TableCell>{headerInfo.summary.units}</TableCell>
                                                <TableCell>{headerInfo.summary.teu}</TableCell>
                                                <TableCell>{headerInfo.summary.totalWeight} {containerData && containerData.length > 0 ? (containerData[0].weightUnit || 'KGM') : 'KGM'}</TableCell>
                                                <TableCell>{headerInfo.summary.rf}</TableCell>
                                                <TableCell>{headerInfo.summary.dry}</TableCell>
                                                <TableCell>{headerInfo.summary.class}</TableCell>
                                                <TableCell>{headerInfo.summary.full}</TableCell>
                                                <TableCell>{headerInfo.summary.mt}</TableCell>
                                                <TableCell>{headerInfo.summary.fortyFt}</TableCell>
                                                <TableCell>{headerInfo.summary.fortyFtWeight} {containerData && containerData.length > 0 ? (containerData[0].weightUnit || 'KGM') : 'KGM'}</TableCell>
                                                <TableCell>{headerInfo.summary.twentyFt}</TableCell>
                                                <TableCell>{headerInfo.summary.twentyFtWeight} {containerData && containerData.length > 0 ? (containerData[0].weightUnit || 'KGM') : 'KGM'}</TableCell>
                                                <TableCell>{headerInfo.summary.bbUnits}</TableCell>
                                                <TableCell>{headerInfo.summary.bbWeight} {containerData && containerData.length > 0 ? (containerData[0].weightUnit || 'KGM') : 'KGM'}</TableCell>
                                            </TableRow>
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </Paper>
                        )}
                        <Paper elevation={1} sx={{ mb: 2, p: 2, bgcolor: 'background.paper' }}>
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6} md={3}>
                                    <Typography color="text.primary" sx={{ display: 'flex', alignItems: 'center' }}>
                                        <DirectionsBoatIcon sx={{ mr: 1 }} /> Vessel: <b>{vesselInfo.name}</b>
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} sm={6} md={3}>
                                    <Typography color="text.primary" sx={{ display: 'flex', alignItems: 'center' }}>
                                        <ArticleIcon sx={{ mr: 1 }} /> Voyage: <b>{vesselInfo.voyage}</b>
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} sm={6} md={3}>
                                    <Typography color="text.primary" sx={{ display: 'flex', alignItems: 'center' }}>
                                        <PublicIcon sx={{ mr: 1 }} /> POL: <b>{vesselInfo.pol}</b>
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} sm={6} md={3}>
                                    <Typography color="text.primary" sx={{ display: 'flex', alignItems: 'center' }}>
                                        <Inventory2Icon sx={{ mr: 1 }} /> Containers: <b>{containerData.length}</b>
                                    </Typography>
                                </Grid>
                            </Grid>
                        </Paper>
                        <Grid container spacing={2}>
                                                        {/* Visualization Pane: 3D or 2D */}
                                                        <Grid item xs={12} md={8}>
                                                            {viewMode === '3d' ? (
                                                                <Card sx={{ height: '100%', minHeight: 350, position: 'relative' }}>
                                                                    <CardHeader 
                                                                        title={<Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                                            <span style={{ marginRight: 8 }} role="img" aria-label="stowage">🗂️</span> 3D Stowage Plan
                                                                        </Box>} 
                                                                        subheader="Click container or Drag to Interact"
                                                                        action={
                                                                            <Button 
                                                                                size="small" 
                                                                                variant="outlined" 
                                                                                onClick={() => {
                                                                                    const el = document.getElementById('stowage-3d-fullscreen');
                                                                                    if (el) {
                                                                                        if (!document.fullscreenElement) {
                                                                                            el.requestFullscreen();
                                                                                        } else {
                                                                                            document.exitFullscreen();
                                                                                        }
                                                                                    }
                                                                                }}
                                                                            >
                                                                                Fullscreen
                                                                            </Button>
                                                                        }
                                                                    />
                                                                    <Divider />
                                                                    <CardContent sx={{ height: 300, p: 0 }}>
                                                                        <Box
                                                                            id="stowage-3d-fullscreen"
                                                                            sx={{ width: '100%', height: '100%' }}
                                                                            ref={el => {
                                                                                if (!el) return;
                                                                                // Add fullscreen event listeners only once
                                                                                if (!el._fullscreenListenerAdded) {
                                                                                    el._fullscreenListenerAdded = true;
                                                                                    const handleResize = () => {
                                                                                        if (canvasRef.current) {
                                                                                            // Set canvas size to match parent
                                                                                            const parent = canvasRef.current.parentElement;
                                                                                            if (parent) {
                                                                                                canvasRef.current.width = parent.offsetWidth;
                                                                                                canvasRef.current.height = parent.offsetHeight;
                                                                                                canvasRef.current.style.width = parent.offsetWidth + 'px';
                                                                                                canvasRef.current.style.height = parent.offsetHeight + 'px';
                                                                                            }
                                                                                            // If renderer exists, update its size
                                                                                            if (window._stowageRenderer) {
                                                                                                window._stowageRenderer.setSize(canvasRef.current.width, canvasRef.current.height, false);
                                                                                            }
                                                                                        }
                                                                                    };
                                                                                    document.addEventListener('fullscreenchange', handleResize);
                                                                                    window.addEventListener('resize', handleResize);
                                                                                }
                                                                            }}
                                                                        >
                                                                            <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
                                                                        </Box>
                                                                    </CardContent>
                                                                </Card>
                                                            ) : (
                                                                <Box sx={{ width: '100%', height: '100%', overflow: 'auto' }}>
                                                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'flex-start', alignItems: 'flex-start' }}>
                                                                        {filteredBaysFor2D.map(([bayNum, bayContainers], idx) => (
                                                                            <Card key={bayNum} sx={{ mb: 2, minHeight: 200, position: 'relative', flex: '1 1 350px', maxWidth: 400 }}>
                                                                                <CardHeader 
                                                                                    title={<Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                                                        <span style={{ marginRight: 8 }} role="img" aria-label="bayplan">🗂️</span> Bay {bayNum.toString().padStart(3, '0')}
                                                                                    </Box>} 
                                                                                    subheader="Click container to highlight"
                                                                                />
                                                                                <Divider />
                                                                                <CardContent sx={{ height: selectedBayFilter !== 'ALL' ? 350 : 220, p: 0, overflow: 'auto' }}>
                                                                                    <Box sx={{ minWidth: 320, width: '100%', overflow: 'auto' }}>
                                                                                        <BayView2D
                                                                                            bayContainers={bayContainers}
                                                                                            highlightedId={highlightedContainerId}
                                                                                            onContainerClick={setHighlightedContainerId}
                                                                                            displayMode={selectedBayFilter !== 'ALL' ? 'SINGLE' : 'OVERVIEW'}
                                                                                        />
                                                                                    </Box>
                                                                                </CardContent>
                                                                            </Card>
                                                                        ))}
                                                                    </Box>
                                                                </Box>
                                                            )}
                                                        </Grid>
                            {/* Data Table Pane */}
                            <Grid item xs={12} md={4}>
                                <Card sx={{ height: '100%', minHeight: 350 }}>
                                    <CardHeader title={<Box sx={{ display: 'flex', alignItems: 'center' }}><span style={{ marginRight: 8 }} role="img" aria-label="manifest">📋</span> Container Manifest Detail</Box>} />
                                    <Divider />
                                    <CardContent sx={{ p: 0 }}>
                                        <Box sx={{ overflowX: 'auto' }}>
                                            <ContainerManifestTable
                                                containerData={containerData}
                                                highlightedContainerId={highlightedContainerId}
                                                handleTableRowClick={handleTableRowClick}
                                            />
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        </Grid>
                    </Box>
                )}
                {/* Floating Detail Card for Highlighted Container */}
                {highlightedContainer && (
                    <FloatingManifestCard
                        highlightedContainer={highlightedContainer}
                        onClose={() => setHighlightedContainerId(null)}
                    />
                )}
            </Box>
            <Footer setHelpOpen={setHelpOpen} />
            <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
        </ThemeProvider>
    );
};


export default App;
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';

// Add raycaster for picking
// (moved inside initThreeJS below)
// src/utils/threeStowage.js
// Contains Three.js stowage visualization logic

// Core constants for 3D scale and vessel reference
export const UNIT_SCALE = 2.5; // meters for 20ft container
export const LOWEST_HOLD_TIER = 2;
export const LOWEST_DECK_TIER = 82;
export const HATCH_GAP_TIERS = 20;
export const VERTICAL_UNIT_SPACING = UNIT_SCALE * 1.05;

// ISO Length code mapping
export function getLengthMultiplier(isoCode) {
    // ISO code: 2 = 20ft, 4 = 40ft
    if (!isoCode) return 1.0;
    const code = isoCode.toString()[0];
    if (code === '2') return 1.0;
    if (code === '4') return 2.0;
    return 1.0;
}

// Container dimensions (L, W, H) in UNIT_SCALE
export function getContainerDimensions(isoCode) {
    const Lmult = getLengthMultiplier(isoCode);
    return {
        L: Lmult * UNIT_SCALE,
        W: UNIT_SCALE,
        H: UNIT_SCALE
    };
}

export function getContainerPosition(bay, row, tier, isoCode, maxHoldTier = 42) {
    // Geometry mapping and coordinate formulas
    const dims = getContainerDimensions(isoCode);
    const Lmult = getLengthMultiplier(isoCode);
    // X: Vessel length (bay)
    const x = (bay - 1) * ((Lmult * UNIT_SCALE) * 1.2) + (Lmult * UNIT_SCALE / 2);
    // Z: Vessel width (row)
    const rowIndex = Math.ceil(row / 2) * (row % 2 === 0 ? -1 : 1);
    const z = rowIndex * (UNIT_SCALE * 1.1);
    // Y: Vessel height (tier)
    let y;
    if (tier < 80) {
        // Hold
        y = ((tier - LOWEST_HOLD_TIER) / 2) * VERTICAL_UNIT_SPACING + UNIT_SCALE / 2;
    } else {
        // Deck
        const holdStackUnits = (maxHoldTier - LOWEST_HOLD_TIER) / 2 + 1;
        const maxHoldHeight = holdStackUnits * VERTICAL_UNIT_SPACING;
        const hatchBaseOffset = maxHoldHeight + (HATCH_GAP_TIERS * VERTICAL_UNIT_SPACING);
        y = ((tier - LOWEST_DECK_TIER) / 2) * VERTICAL_UNIT_SPACING + hatchBaseOffset - UNIT_SCALE / 2;
    }
    return { x, y, z };
}

export function getContainerColor(container) {
    // Color by type/status
    // Dangerous Goods: Red
    if (container.dg || container.imoClass) return 0xef4444;
    // Reefer: Green
    if (container.isReefer || (container.isoCode && container.isoCode.includes('R'))) return 0x22c55e;
    // Empty: Gray
    if (container.status === 'Empty') return 0x9ca3af;
    // General Cargo: Yellow
    return 0xfacc15;
}

export function drawContainers(containers, highlightedId, scene, camera, controls, containerMeshes) {
    // Remove old meshes
    while (containerMeshes.length > 0) {
        const mesh = containerMeshes.pop();
        scene.remove(mesh);
    }
    // Remove old labels
    if (scene._containerLabels) {
        scene._containerLabels.forEach(label => scene.remove(label));
    }
    scene._containerLabels = [];

    // Add new meshes and labels
    containers.forEach(container => {
        const { x, y, z } = getContainerPosition(container.bay, container.row, container.tier, container.isoCode);
        const dims = getContainerDimensions(container.isoCode);
        const geometry = new THREE.BoxGeometry(dims.L, dims.H, dims.W);
        const color = getContainerColor(container);
        const material = new THREE.MeshStandardMaterial({ color });
        if (container.id === highlightedId) {
            material.emissive = new THREE.Color(0xffff00);
            material.emissiveIntensity = 0.5;
        }
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.userData = { id: container.id };
        scene.add(mesh);
        containerMeshes.push(mesh);

        // Add black border (wireframe)
        const edges = new THREE.EdgesGeometry(geometry);
        const line = new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 })
        );
        line.position.copy(mesh.position);
        scene.add(line);
        containerMeshes.push(line);

        // Add container number label above each mesh
        const labelCanvas = document.createElement('canvas');
        labelCanvas.width = 256;
        labelCanvas.height = 64;
        const ctx = labelCanvas.getContext('2d');
        ctx.font = 'bold 24px Arial';
        ctx.fillStyle = container.id === highlightedId ? '#ffeb3b' : '#263238';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${container.contNo || ''} (${container.bay}-${container.row}-${container.tier})`, 128, 32);
        const texture = new THREE.CanvasTexture(labelCanvas);
        const labelMaterial = new THREE.SpriteMaterial({ map: texture, transparent: true });
        const labelSprite = new THREE.Sprite(labelMaterial);
        labelSprite.position.set(x, y + dims.H * 0.7, z);
        labelSprite.scale.set(8, 2, 1);
        scene.add(labelSprite);
        scene._containerLabels.push(labelSprite);
    });
    // Render
    if (controls) controls.update();
    if (camera && scene) {
        const renderer = window._stowageRenderer;
        if (renderer) renderer.render(scene, camera);
    }
}

export function initThreeJS(canvasRef, containerData, selectedBay, drawContainersFn) {
    // Setup Three.js scene
    const canvas = canvasRef.current;
    if (!canvas) return () => {};
    // Remove previous renderer if exists
    if (window._stowageRenderer) {
        window._stowageRenderer.dispose();
        window._stowageRenderer = null;
    }
        // Add raycaster for picking
        window.raycaster = new THREE.Raycaster();
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    window._stowageRenderer = renderer;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f5f5);
    const camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
    camera.position.set(40, 40, 80);
    camera.lookAt(0, 0, 0);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controls.screenSpacePanning = false;
    controls.minDistance = 10;
    controls.maxDistance = 500;
    controls.target.set(0, 0, 0);
    controls.update();
    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
    dirLight.position.set(50, 100, 50);
    scene.add(dirLight);
    // Container meshes
    const containerMeshes = [];
    drawContainers(containerData, null, scene, camera, controls, containerMeshes);

    // --- Deck/Hold separation: Add hatch cover mesh ---
    // Find max bay, row, and max hold tier for sizing
    const maxBay = Math.max(...containerData.map(c => c.bay));
    const maxRow = Math.max(...containerData.map(c => c.row));
    const maxHoldTier = Math.max(...containerData.filter(c => c.tier < 80).map(c => c.tier), 42);
    // Calculate hatch base offset
    const holdStackUnits = (maxHoldTier - LOWEST_HOLD_TIER) / 2 + 1;
    const maxHoldHeight = holdStackUnits * VERTICAL_UNIT_SPACING;
    const hatchBaseOffset = maxHoldHeight + (HATCH_GAP_TIERS * VERTICAL_UNIT_SPACING);
    // Hatch cover mesh dimensions
    const hatchLength = (maxBay + 1) * UNIT_SCALE * 2.4;
    const hatchWidth = (maxRow + 1) * UNIT_SCALE * 2.2;
    const hatchThickness = UNIT_SCALE * 0.15;
    const hatchGeometry = new THREE.BoxGeometry(hatchLength, hatchThickness, hatchWidth);
    const hatchMaterial = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const hatchMesh = new THREE.Mesh(hatchGeometry, hatchMaterial);
    hatchMesh.position.set(
        hatchLength / 2,
        hatchBaseOffset - (HATCH_GAP_TIERS * VERTICAL_UNIT_SPACING) / 2,
        0
    );
    hatchMesh.userData = { type: 'hatchCover' };
    scene.add(hatchMesh);
    // Expose for pointer events
    window.THREE = THREE;
    window.scene = scene;
    window.camera = camera;
    window.controls = controls;
    window.containerMeshes = containerMeshes;
    // Animation loop
    let running = true;
    function animate() {
        if (!running) return;
        controls.update();
        renderer.render(scene, camera);
        requestAnimationFrame(animate);
    }
    animate();
    // Cleanup
    return () => {
        running = false;
        controls.dispose();
        renderer.dispose();
        window._stowageRenderer = null;
        window.THREE = null;
        window.scene = null;
        window.camera = null;
        window.controls = null;
        window.containerMeshes = null;
    };
}

// Utility to verify ISO codes from BAPLIE against iso.text master file
// Usage: verifyIsoCodes(containerArray, isoMasterArray)

/**
 * Verifies ISO codes in container data against ISO master list.
 * @param {Array} containers - Array of container objects (from BAPLIE)
 * @param {Array} isoMaster - Array of ISO master objects (from iso.text)
 * @returns {Array} Array of objects: { contNo, isoCode, valid, details }
 */
export function verifyIsoCodes(containers, isoMaster) {
    // Build a lookup map for ISO codes
    const isoMap = new Map();
    isoMaster.forEach(entry => {
        if (entry.IsoCode) isoMap.set(entry.IsoCode, entry);
    });
    // Check each container
    return containers.map(c => {
        const details = isoMap.get(c.isoCode);
        return {
            contNo: c.contNo,
            isoCode: c.isoCode,
            valid: !!details,
            details: details || null
        };
    });
}

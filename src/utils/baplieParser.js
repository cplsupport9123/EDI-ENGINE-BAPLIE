// src/utils/baplieParser.js
// Contains BAPLIE parsing logic for both 1.5 and 2.2 formats

export function parseBaplieData(baplieText) {
  // Parses BAPLIE 1.5 format
  const lines = baplieText.split("'").map(line => line.trim()).filter(line => line.length > 0);
  const containers = [];
  let currentContainer = {};
  let vesselInfo = { name: 'N/A', voyage: 'N/A', pol: 'N/A', pod: 'N/A' };
  let headerInfo = {
    sender: '', recipient: '', prepTime: '', controlRef: '', msgRef: '', msgType: '', msgTypeVer: '', msgTypeRelease: '', agency: '', assocCode: '', docNum: '', msgTypeDesc: '', msgCompileTime: '', dischargeVoyage: '', eta: '', pol: '', etd: '', nextPort: '', carrierCode: '', vesselCallSign: '', vesselName: '', loadingVoyage: '',
    summary: {
      port: '', units: 0, teu: 0, totalWeight: 0, rf: 0, dry: 0, class: 0, full: 0, mt: 0,
      fortyFt: 0, fortyFtWeight: 0, twentyFt: 0, twentyFtWeight: 0, bbUnits: 0, bbWeight: 0
    }
  };
  let containerIndex = 0;
  let lastIsoCode = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('UNB+')) {
      const parts = line.split('+');
      headerInfo.sender = parts[2];
      headerInfo.recipient = parts[3];
      headerInfo.prepTime = parts[4];
      headerInfo.controlRef = parts[5];
    } else if (line.startsWith('UNH+')) {
      const parts = line.split('+');
      headerInfo.msgRef = parts[1];
      const typeParts = parts[2].split(':');
      headerInfo.msgType = typeParts[0];
      headerInfo.msgTypeVer = typeParts[1];
      headerInfo.msgTypeRelease = typeParts[2];
      headerInfo.agency = typeParts[3];
      headerInfo.assocCode = typeParts[4] || '';
    } else if (line.startsWith('BGM+')) {
      const parts = line.split('+');
      headerInfo.docNum = parts[2];
    } else if (line.startsWith('DTM+137:')) {
      headerInfo.msgTypeDesc = 'First or basic message';
      headerInfo.msgCompileTime = line.split(':')[1];
    } else if (line.startsWith('TDT+20+')) {
      const parts = line.split('+');
      headerInfo.dischargeVoyage = parts[2];
      headerInfo.carrierCode = parts[4] ? parts[4].split(':')[0] : '';
      headerInfo.vesselCallSign = parts[4] ? parts[4].split(':')[0] : '';
      let vesselName = '';
      if (parts[4] && parts[4].includes('::')) {
        vesselName = parts[4].split('::')[1].split(':')[0].trim();
      }
      headerInfo.vesselName = vesselName;
      vesselInfo.voyage = parts[2];
      vesselInfo.name = vesselName;
    } else if (line.startsWith('LOC+5+')) {
      headerInfo.pol = line.split('+')[2];
      vesselInfo.pol = line.split('+')[2];
    } else if (line.startsWith('LOC+61+')) {
      headerInfo.pod = line.split('+')[2];
      vesselInfo.pod = line.split('+')[2];
    } else if (line.startsWith('RFF+VON:')) {
      headerInfo.loadingVoyage = line.split(':')[1];
    }
    if (line.startsWith('LOC+147+')) {
      if (Object.keys(currentContainer).length > 0) {
        containers.push(currentContainer);
      }
      containerIndex++;
      const locationSegment = line.split('+')[2];
      const locationCode = locationSegment.split('::')[0];
      const bay = parseInt(locationCode.substring(0, 3), 10);
      const row = parseInt(locationCode.substring(3, 5), 10);
      const tier = parseInt(locationCode.substring(5, 7), 10);
      const bayStr = bay.toString().padStart(2, '0');
      const rowStr = row.toString().padStart(2, '0');
      const tierStr = tier.toString().padStart(2, '0');
      const fullLine = `${bayStr}${rowStr}${tierStr}`;
      currentContainer = {
        id: containerIndex,
        contNo: 'UNKNOWN',
        isoCode: 'N/A',
        status: 'N/A',
        grossWt: 0,
        pod: vesselInfo.pod,
        imoClass: 'N/A',
        location: locationCode,
        bay: bay, row: row, tier: tier,
        fullLine: fullLine,
        isReefer: false,
        reeferTemp: null
      };
      lastIsoCode = '';
    } else if (Object.keys(currentContainer).length > 0) {
      if (line.startsWith('EQD+CN+')) {
        const parts = line.split('+');
        currentContainer.contNo = parts[2] || '';
        currentContainer.isoCode = parts[3] ? parts[3].substring(0, 4) : '';
        lastIsoCode = currentContainer.isoCode;
        if (lastIsoCode.startsWith('R')) {
          currentContainer.isReefer = true;
        }
        currentContainer.status = '';
        if (parts.length > 5) {
          if (parts[5] === '5') currentContainer.status = 'Laden';
          else if (parts[5] === '4') currentContainer.status = 'Empty';
        }
      } else if (line.startsWith('TMP+')) {
        const tmpParts = line.split('+');
        if (tmpParts.length > 2) {
          const tempInfo = tmpParts[2].split(':');
          currentContainer.reeferTemp = tempInfo[0];
          currentContainer.isReefer = true;
        }
      } else if (line.startsWith('GDS+')) {
        currentContainer.status = line.split('+')[1] === 'LA' ? 'Laden' : 'Empty';
      } else if (line.startsWith('FTX+AAA++')) {
        currentContainer.status = line.includes('LADEN') ? 'Laden' : line.includes('EMPTY') ? 'Empty' : currentContainer.status;
      } else if (line.startsWith('MEA+WT++KGM:')) {
        const parts = line.split('+');
        let unit = 'KGM';
        let wt = 0;
        if (parts.length > 3 && parts[3].includes(':')) {
          const unitValue = parts[3].split(':');
          unit = unitValue[0] || 'KGM';
          wt = parseInt(unitValue[1], 10) || 0;
        }
        currentContainer.grossWt = wt;
        currentContainer.weightUnit = unit;
      } else if (line.startsWith('LOC+6+')) {
        // BAPLIE 1.5: Load port
        currentContainer.pol = line.split('+')[2];
      } else if (line.startsWith('LOC+12+')) {
        // BAPLIE 1.5: Delivery port
        currentContainer.pod = line.split('+')[2];
      } else if (line.startsWith('NAD+CA+')) {
        // Carrier code for 1.5 and 2.2: only code before colon
        const parts = line.split('+');
        currentContainer.carrier = parts[2] ? parts[2].split(':')[0] : '';
      } else if (line.startsWith('DGS+IMD+')) {
        // IMO class for 1.5
        const parts = line.split('+');
        currentContainer.imoClass = parts[2] || 'N/A';
      }
    }
  }
  if (Object.keys(currentContainer).length > 0) {
    if (typeof currentContainer.status !== 'string') {
      currentContainer.status = 'Empty';
    } else {
      const s = currentContainer.status.trim().toLowerCase();
      if (s === 'laden') currentContainer.status = 'Laden';
      else if (s === 'empty') currentContainer.status = 'Empty';
      else currentContainer.status = 'Empty';
    }
    containers.push(currentContainer);
  }
  const summary = {
    port: headerInfo.pol || '',
    units: containers.length,
    teu: containers.reduce((sum, c) => {
      if (c.isoCode.startsWith('22') || c.isoCode.startsWith('20')) return sum + 1;
      if (c.isoCode.startsWith('40')) return sum + 2;
      if (c.isoCode.startsWith('45')) return sum + 2.25;
      return sum + 1;
    }, 0),
    totalWeight: containers.reduce((sum, c) => sum + (c.grossWt || 0), 0),
    rf: containers.filter(c => c.isReefer).length,
    dry: containers.filter(c => !c.isReefer).length,
    class: containers.filter(c => c.imoClass !== 'N/A').length,
    full: containers.filter(c => c.status === 'Laden').length,
    mt: containers.filter(c => c.status === 'Empty').length,
    fortyFt: containers.filter(c => c.isoCode.startsWith('40') || c.isoCode.startsWith('45')).length,
    fortyFtWeight: containers.filter(c => c.isoCode.startsWith('40') || c.isoCode.startsWith('45')).reduce((sum, c) => sum + (c.grossWt || 0), 0),
    twentyFt: containers.filter(c => c.isoCode.startsWith('22') || c.isoCode.startsWith('20')).length,
    twentyFtWeight: containers.filter(c => c.isoCode.startsWith('22') || c.isoCode.startsWith('20')).reduce((sum, c) => sum + (c.grossWt || 0), 0),
    bbUnits: 0,
    bbWeight: 0
  };
  headerInfo.summary = summary;
  return { containers, vesselInfo, headerInfo };
}

export function parseBaplieData22(baplieText) {
  // Parses BAPLIE 2.2 format
  const lines = baplieText.split("'").map(line => line.trim()).filter(line => line.length > 0);
  const containers = [];
  let currentContainer = {};
  let vesselInfo = { name: 'N/A', voyage: 'N/A', pol: 'N/A', pod: 'N/A' };
  let headerInfo = {
    sender: '', recipient: '', prepTime: '', controlRef: '', msgRef: '', msgType: '', msgTypeVer: '', msgTypeRelease: '', agency: '', assocCode: '', docNum: '', msgTypeDesc: '', msgCompileTime: '', dischargeVoyage: '', eta: '', pol: '', etd: '', nextPort: '', carrierCode: '', vesselCallSign: '', vesselName: '', loadingVoyage: '',
    summary: {
      port: '', units: 0, teu: 0, totalWeight: 0, rf: 0, dry: 0, class: 0, full: 0, mt: 0,
      fortyFt: 0, fortyFtWeight: 0, twentyFt: 0, twentyFtWeight: 0, bbUnits: 0, bbWeight: 0
    }
  };
  let containerIndex = 0;
  let lastIsoCode = '';
  let containerPol = '';
  let containerPod = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('UNB+')) {
      const parts = line.split('+');
      headerInfo.sender = parts[2];
      headerInfo.recipient = parts[3];
      headerInfo.prepTime = parts[4];
      headerInfo.controlRef = parts[5];
    } else if (line.startsWith('UNH+')) {
      const parts = line.split('+');
      headerInfo.msgRef = parts[1];
      const typeParts = parts[2].split(':');
      headerInfo.msgType = typeParts[0];
      headerInfo.msgTypeVer = typeParts[1];
      headerInfo.msgTypeRelease = typeParts[2];
      headerInfo.agency = typeParts[3];
      headerInfo.assocCode = typeParts[4] || '';
    } else if (line.startsWith('BGM+')) {
      const parts = line.split('+');
      headerInfo.docNum = parts[2];
    } else if (line.startsWith('DTM+137:')) {
      headerInfo.msgTypeDesc = 'First or basic message';
      headerInfo.msgCompileTime = line.split(':')[1];
    } else if (line.startsWith('TDT+20+')) {
      const parts = line.split('+');
      headerInfo.dischargeVoyage = parts[2];
      headerInfo.carrierCode = parts[4] ? parts[4].split(':')[0] : '';
      headerInfo.vesselCallSign = parts[4] ? parts[4].split(':')[0] : '';
      let vesselName = '';
      if (parts[4] && parts[4].includes('::')) {
        vesselName = parts[4].split('::')[1].split(':')[0].trim();
      }
      headerInfo.vesselName = vesselName;
      vesselInfo.voyage = parts[2];
      vesselInfo.name = vesselName;
    } else if (line.startsWith('LOC+5+')) {
      headerInfo.pol = line.split('+')[2].split(':')[0];
      vesselInfo.pol = line.split('+')[2].split(':')[0];
    }
    if (line.startsWith('LOC+147+')) {
      if (Object.keys(currentContainer).length > 0) {
        if (containerPol) currentContainer.pol = containerPol;
        if (containerPod) currentContainer.pod = containerPod;
        containers.push(currentContainer);
      }
      containerIndex++;
      const locationSegment = line.split('+')[2];
      const locationCode = locationSegment.split('::')[0];
      const bay = parseInt(locationCode.substring(0, 3), 10);
      const row = parseInt(locationCode.substring(3, 5), 10);
      const tier = parseInt(locationCode.substring(5, 7), 10);
      const bayStr = bay.toString().padStart(2, '0');
      const rowStr = row.toString().padStart(2, '0');
      const tierStr = tier.toString().padStart(2, '0');
      const fullLine = `${bayStr}${rowStr}${tierStr}`;
      currentContainer = {
        id: containerIndex,
        contNo: 'UNKNOWN',
        isoCode: 'N/A',
        status: 'N/A',
        grossWt: 0,
        pod: vesselInfo.pod,
        pol: vesselInfo.pol,
        imoClass: 'N/A',
        location: locationCode,
        bay: bay, row: row, tier: tier,
        fullLine: fullLine,
        isReefer: false,
        reeferTemp: null
      };
      lastIsoCode = '';
      containerPol = '';
      containerPod = '';
    } else if (Object.keys(currentContainer).length > 0) {
      if (line.startsWith('EQD+CN+')) {
        const parts = line.split('+');
        currentContainer.contNo = parts[2] || '';
        currentContainer.isoCode = parts[3] ? parts[3].substring(0, 4) : '';
        lastIsoCode = currentContainer.isoCode;
        if (lastIsoCode.startsWith('R')) {
          currentContainer.isReefer = true;
        }
        currentContainer.status = '';
        if (parts.length > 5) {
          if (parts[5] === '5') currentContainer.status = 'Laden';
          else if (parts[5] === '4') currentContainer.status = 'Empty';
        }
      } else if (line.startsWith('TMP+')) {
        const tmpParts = line.split('+');
        if (tmpParts.length > 2) {
          const tempInfo = tmpParts[2].split(':');
          currentContainer.reeferTemp = tempInfo[0];
          currentContainer.isReefer = true;
        }
      } else if (line.startsWith('GDS+')) {
        currentContainer.status = line.split('+')[1] === 'LA' ? 'Laden' : 'Empty';
      } else if (line.startsWith('FTX+AAA++')) {
        currentContainer.status = line.includes('LADEN') ? 'Laden' : line.includes('EMPTY') ? 'Empty' : currentContainer.status;
      } else if (line.startsWith('MEA+WT++KGM:')) {
        const parts = line.split('+');
        let unit = 'KGM';
        let wt = 0;
        if (parts.length > 3 && parts[3].includes(':')) {
          const unitValue = parts[3].split(':');
          unit = unitValue[0] || 'KGM';
          wt = parseInt(unitValue[1], 10) || 0;
        }
        currentContainer.grossWt = wt;
        currentContainer.weightUnit = unit;
      } else if (line.startsWith('LOC+9+')) {
        // BAPLIE 2.2: Load port
        currentContainer.pol = line.split('+')[2].split(':')[0];
      } else if (line.startsWith('LOC+11+')) {
        // BAPLIE 2.2: Delivery port
        currentContainer.pod = line.split('+')[2].split(':')[0];
      } else if (line.startsWith('NAD+CA+')) {
        // Carrier code for 2.2: only code before colon
        const parts = line.split('+');
        currentContainer.carrier = parts[2] ? parts[2].split(':')[0] : '';
      } else if (line.startsWith('DGS+IMD+')) {
        // IMO class for 2.2
        const parts = line.split('+');
        currentContainer.imoClass = parts[2] || 'N/A';
      }
    }
  }
  if (Object.keys(currentContainer).length > 0) {
    if (typeof currentContainer.status !== 'string') {
      currentContainer.status = 'Empty';
    } else {
      const s = currentContainer.status.trim().toLowerCase();
      if (s === 'laden') currentContainer.status = 'Laden';
      else if (s === 'empty') currentContainer.status = 'Empty';
      else currentContainer.status = 'Empty';
    }
    containers.push(currentContainer);
  }
  const summary = {
    port: headerInfo.pol || '',
    units: containers.length,
    teu: containers.reduce((sum, c) => {
      if (c.isoCode.startsWith('22') || c.isoCode.startsWith('20')) return sum + 1;
      if (c.isoCode.startsWith('40')) return sum + 2;
      if (c.isoCode.startsWith('45')) return sum + 2.25;
      return sum + 1;
    }, 0),
    totalWeight: containers.reduce((sum, c) => sum + (c.grossWt || 0), 0),
    rf: containers.filter(c => c.isReefer).length,
    dry: containers.filter(c => !c.isReefer).length,
    class: containers.filter(c => c.imoClass !== 'N/A').length,
    full: containers.filter(c => c.status === 'Laden').length,
    mt: containers.filter(c => c.status === 'Empty').length,
    fortyFt: containers.filter(c => c.isoCode.startsWith('40') || c.isoCode.startsWith('45')).length,
    fortyFtWeight: containers.filter(c => c.isoCode.startsWith('40') || c.isoCode.startsWith('45')).reduce((sum, c) => sum + (c.grossWt || 0), 0),
    twentyFt: containers.filter(c => c.isoCode.startsWith('22') || c.isoCode.startsWith('20')).length,
    twentyFtWeight: containers.filter(c => c.isoCode.startsWith('22') || c.isoCode.startsWith('20')).reduce((sum, c) => sum + (c.grossWt || 0), 0),
    bbUnits: 0,
    bbWeight: 0
  };
  headerInfo.summary = summary;
  return { containers, vesselInfo, headerInfo };
}

export function formatCompileTime(raw) {
  if (!raw || raw.length < 10) return raw;
  const day = raw.slice(0, 2);
  const month = raw.slice(2, 4);
  const year = '20' + raw.slice(4, 6);
  const hour = raw.slice(6, 8);
  const minute = raw.slice(8, 10);
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

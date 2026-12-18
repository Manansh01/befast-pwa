import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultDatasetPath = path.resolve(
  __dirname,
  '../src/data/hospitals.json',
);
const datasetPath = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : defaultDatasetPath;

const PUNE_BOUNDS = {
  minLat: 18.3,
  maxLat: 18.75,
  minLng: 73.6,
  maxLng: 74.1,
};

const PHONE_REGEX = /^\+91\d{10}$/;

function checkNoEdgeWhitespace(value, label, errors) {
  if (typeof value !== 'string') {
    errors.push(`${label} must be a string`);
    return;
  }
  if (value.length === 0) {
    errors.push(`${label} must not be empty`);
    return;
  }
  if (value !== value.trim()) {
    errors.push(`${label} has leading or trailing whitespace`);
  }
}

let raw;
try {
  raw = fs.readFileSync(datasetPath, 'utf8');
} catch (error) {
  console.error(`Failed to read ${datasetPath}: ${error.message}`);
  process.exit(1);
}

let hospitals;
try {
  hospitals = JSON.parse(raw);
} catch (error) {
  console.error(`Invalid JSON in ${datasetPath}: ${error.message}`);
  process.exit(1);
}

const errors = [];

if (!Array.isArray(hospitals) || hospitals.length === 0) {
  errors.push('hospitals.json must be a non-empty array');
} else {
  const seenIds = new Set();

  hospitals.forEach((hospital, index) => {
    const prefix = `hospital[${index}] (${hospital?.id ?? 'unknown'})`;

    if (!hospital || typeof hospital !== 'object') {
      errors.push(`${prefix} must be an object`);
      return;
    }

    checkNoEdgeWhitespace(hospital.id, `${prefix}.id`, errors);
    if (typeof hospital.id === 'string' && hospital.id.length > 0) {
      if (seenIds.has(hospital.id)) {
        errors.push(`Duplicate hospital id: "${hospital.id}"`);
      }
      seenIds.add(hospital.id);
    }

    checkNoEdgeWhitespace(hospital.name, `${prefix}.name`, errors);
    if (hospital.name_hi !== undefined) {
      checkNoEdgeWhitespace(hospital.name_hi, `${prefix}.name_hi`, errors);
    }
    if (hospital.name_mr !== undefined) {
      checkNoEdgeWhitespace(hospital.name_mr, `${prefix}.name_mr`, errors);
    }

    checkNoEdgeWhitespace(hospital.area, `${prefix}.area`, errors);
    if (hospital.area_hi !== undefined) {
      checkNoEdgeWhitespace(hospital.area_hi, `${prefix}.area_hi`, errors);
    }
    if (hospital.area_mr !== undefined) {
      checkNoEdgeWhitespace(hospital.area_mr, `${prefix}.area_mr`, errors);
    }

    checkNoEdgeWhitespace(
      hospital.capabilities,
      `${prefix}.capabilities`,
      errors,
    );

    if (
      typeof hospital.lat !== 'number' ||
      Number.isNaN(hospital.lat) ||
      hospital.lat < PUNE_BOUNDS.minLat ||
      hospital.lat > PUNE_BOUNDS.maxLat
    ) {
      errors.push(
        `${prefix}.lat (${hospital.lat}) is outside Pune bounds [${PUNE_BOUNDS.minLat}, ${PUNE_BOUNDS.maxLat}]`,
      );
    }

    if (
      typeof hospital.lng !== 'number' ||
      Number.isNaN(hospital.lng) ||
      hospital.lng < PUNE_BOUNDS.minLng ||
      hospital.lng > PUNE_BOUNDS.maxLng
    ) {
      errors.push(
        `${prefix}.lng (${hospital.lng}) is outside Pune bounds [${PUNE_BOUNDS.minLng}, ${PUNE_BOUNDS.maxLng}]`,
      );
    }

    checkNoEdgeWhitespace(
      hospital.emergencyPhone,
      `${prefix}.emergencyPhone`,
      errors,
    );
    if (
      typeof hospital.emergencyPhone === 'string' &&
      !PHONE_REGEX.test(hospital.emergencyPhone)
    ) {
      errors.push(
        `${prefix}.emergencyPhone ("${hospital.emergencyPhone}") must match +91XXXXXXXXXX`,
      );
    }

    if (
      hospital.strokeTier !== 'comprehensive' &&
      hospital.strokeTier !== 'primary'
    ) {
      errors.push(
        `${prefix}.strokeTier ("${hospital.strokeTier}") must be "comprehensive" or "primary"`,
      );
    }

    if (typeof hospital.verified !== 'boolean') {
      errors.push(`${prefix}.verified must be a boolean`);
    }

    if (!Array.isArray(hospital.areas) || hospital.areas.length === 0) {
      errors.push(`${prefix}.areas must be a non-empty array`);
    } else {
      hospital.areas.forEach((areaObj, areaIdx) => {
        const areaPrefix = `${prefix}.areas[${areaIdx}]`;
        if (!areaObj || typeof areaObj !== 'object') {
          errors.push(`${areaPrefix} must be an object`);
          return;
        }
        checkNoEdgeWhitespace(areaObj.key, `${areaPrefix}.key`, errors);
        checkNoEdgeWhitespace(areaObj.en, `${areaPrefix}.en`, errors);
        checkNoEdgeWhitespace(areaObj.hi, `${areaPrefix}.hi`, errors);
        checkNoEdgeWhitespace(areaObj.mr, `${areaPrefix}.mr`, errors);
      });
    }
  });
}

if (errors.length > 0) {
  console.error(
    `Hospital dataset validation FAILED (${errors.length} error${errors.length === 1 ? '' : 's'}):`,
  );
  for (const err of errors) {
    console.error(`- ${err}`);
  }
  process.exit(1);
}

const phoneToIds = new Map();
for (const hospital of hospitals) {
  const list = phoneToIds.get(hospital.emergencyPhone) ?? [];
  list.push(hospital.id);
  phoneToIds.set(hospital.emergencyPhone, list);
}

for (const [phone, ids] of phoneToIds.entries()) {
  if (ids.length > 1) {
    console.warn(
      `WARNING: Duplicate emergencyPhone "${phone}" shared by: ${ids.join(', ')}`,
    );
  }
}

console.log(
  `Hospital dataset validation PASSED: ${hospitals.length} hospitals verified in Pune bounds [${PUNE_BOUNDS.minLat}-${PUNE_BOUNDS.maxLat}, ${PUNE_BOUNDS.minLng}-${PUNE_BOUNDS.maxLng}].`,
);

if (!process.argv[2]) {
  const indiaPath = path.resolve(__dirname, '../src/data/indiaHospitals.json');
  const indiaErrors = [];
  let indiaHospitals = [];
  try {
    indiaHospitals = JSON.parse(fs.readFileSync(indiaPath, 'utf8'));
  } catch (error) {
    console.error(`Failed to parse ${indiaPath}: ${error.message}`);
    process.exit(1);
  }

  if (!Array.isArray(indiaHospitals) || indiaHospitals.length === 0) {
    indiaErrors.push('indiaHospitals.json must be a non-empty array');
  } else {
    const seenIndiaIds = new Set();
    const validTiers = new Set([
      'tertiary_comprehensive',
      'district_secondary',
      'chc_phc_basic',
    ]);
    indiaHospitals.forEach((h, idx) => {
      const pfx = `india[${idx}] (${h?.id ?? 'unknown'})`;
      if (!h || typeof h !== 'object') {
        indiaErrors.push(`${pfx} must be an object`);
        return;
      }
      checkNoEdgeWhitespace(h.id, `${pfx}.id`, indiaErrors);
      if (typeof h.id === 'string' && h.id) {
        if (seenIndiaIds.has(h.id)) {
          indiaErrors.push(`Duplicate india hospital id: "${h.id}"`);
        }
        seenIndiaIds.add(h.id);
      }
      checkNoEdgeWhitespace(h.name, `${pfx}.name`, indiaErrors);
      checkNoEdgeWhitespace(h.area, `${pfx}.area`, indiaErrors);
      checkNoEdgeWhitespace(h.cityId, `${pfx}.cityId`, indiaErrors);
      checkNoEdgeWhitespace(h.districtCode, `${pfx}.districtCode`, indiaErrors);
      checkNoEdgeWhitespace(h.stateCode, `${pfx}.stateCode`, indiaErrors);
      if (
        typeof h.lat !== 'number' ||
        Number.isNaN(h.lat) ||
        h.lat < 6 ||
        h.lat > 38 ||
        typeof h.lng !== 'number' ||
        Number.isNaN(h.lng) ||
        h.lng < 68 ||
        h.lng > 98
      ) {
        indiaErrors.push(`${pfx} coords (${h.lat}, ${h.lng}) outside India`);
      }
      if (
        typeof h.emergencyPhone !== 'string' ||
        !/^\+?\d{3,15}$/.test(h.emergencyPhone)
      ) {
        indiaErrors.push(
          `${pfx}.emergencyPhone ("${h.emergencyPhone}") invalid`,
        );
      }
      if (!validTiers.has(h.facilityTier)) {
        indiaErrors.push(`${pfx}.facilityTier ("${h.facilityTier}") invalid`);
      }
      if (!Array.isArray(h.capabilityTags) || h.capabilityTags.length === 0) {
        indiaErrors.push(`${pfx}.capabilityTags must be non-empty`);
      }
    });
  }

  if (indiaErrors.length > 0) {
    console.error(
      `Pan-India dataset validation FAILED (${indiaErrors.length} error${indiaErrors.length === 1 ? '' : 's'}):`,
    );
    for (const err of indiaErrors.slice(0, 20)) {
      console.error(`- ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `Pan-India dataset validation PASSED: ${indiaHospitals.length} hospitals verified across India [6-38, 68-98].`,
  );
}

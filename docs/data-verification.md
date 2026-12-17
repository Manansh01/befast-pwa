# Pune Baseline Hospital Data Verification Log

> **Scope Note:** This table tracks the **10-hospital Pune baseline** (`src/data/hospitals.json`). The Pan-India `332`-hospital / `307`-city registry (`src/data/indiaHospitals.json`) uses split-authority `HV-Trust` verification (`er_verified` / `community_confirmed`); see [data-sources.md](data-sources.md).

All coordinates (`lat`, `lng`) and emergency desk phone numbers below match the Pune baseline dataset. Nothing in this table is marked verified here; each entry should be confirmed by calling the emergency desk and checking the GPS pin before production launch.

| Hospital ID                    | English Name                                              | Emergency Phone | Latitude    | Longitude   | Stroke Tier     | JSON `verified` Flag | Verified By | Date |
| ------------------------------ | --------------------------------------------------------- | --------------- | ----------- | ----------- | --------------- | -------------------- | ----------- | ---- |
| `manipal-kharadi`              | Manipal Hospital, Kharadi                                 | `+912061656666` | `18.54092`  | `73.93568`  | `comprehensive` | `false`              |             |      |
| `sahyadri-nagar-road`          | Sahyadri Super Speciality Hospital, Nagar Road (Yerawada) | `+912067213000` | `18.5532`   | `73.8931`   | `comprehensive` | `false`              |             |      |
| `ruby-hall-sassoon`            | Ruby Hall Clinic, Sassoon Road                            | `+917057700700` | `18.5334`   | `73.8772`   | `comprehensive` | `true`               |             |      |
| `jehangir-sassoon`             | Jehangir Hospital, Sassoon Road                           | `+912066819999` | `18.53028`  | `73.87667`  | `comprehensive` | `false`              |             |      |
| `noble-hadapsar`               | Noble Hospitals & Research Centre, Hadapsar               | `+912066285000` | `18.517702` | `73.927418` | `primary`       | `false`              |             |      |
| `sahyadri-hadapsar`            | Sahyadri Super Speciality Hospital, Hadapsar              | `+912067215000` | `18.4991`   | `73.9551`   | `primary`       | `false`              |             |      |
| `ruby-hall-wanowrie`           | Ruby Hall Clinic, Wanowrie                                | `+912066494949` | `18.4851`   | `73.8967`   | `primary`       | `true`               |             |      |
| `deccan-hardikar-shivajinagar` | Deccan Hardikar Hospital, Shivajinagar                    | `+912041095000` | `18.53022`  | `73.84754`  | `primary`       | `false`              |             |      |
| `sahyadri-deccan`              | Sahyadri Super Speciality Hospital, Deccan Gymkhana       | `+912067215000` | `18.5173`   | `73.8396`   | `comprehensive` | `false`              |             |      |
| `ruby-hall-hinjawadi`          | Ruby Hall Clinic, Hinjawadi                               | `+912066999930` | `18.5985`   | `73.7371`   | `comprehensive` | `true`               |             |      |

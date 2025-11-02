// healthRoutes.js
// import express from 'express';
// import {
//   uploadMedicalReport,
//   getMedicalReports,
//   getMedicalReportById,
//   updateMedicalReport,
//   deleteMedicalReport,
//   addHealthVitals,
//   getHealthVitals,
//   getHealthVitalById,
//   updateHealthVitals,
//   deleteHealthVitals,
//   getHealthDashboard
// } from '../../controller/MedicalRecordController.js';

// import { upload } from '../../middleware/uploads.js';

// const router = express.Router();

// // Medical Reports Routes
// router.post('/medical-reports', upload.array('files', 5), uploadMedicalReport);
// router.get('/medical-reports', getMedicalReports);
// router.get('/medical-reports/:id', getMedicalReportById);
// router.put('/medical-reports/:id', upload.array('files', 5), updateMedicalReport);
// router.delete('/medical-reports/:id', deleteMedicalReport);

// // Health Vitals Routes
// router.post('/health-vitals', addHealthVitals);
// router.get('/health-vitals', getHealthVitals);
// router.get('/health-vitals/:id', getHealthVitalById);
// router.put('/health-vitals/:id', updateHealthVitals);
// router.delete('/health-vitals/:id', deleteHealthVitals);

// // Dashboard Route
// router.get('/dashboard', getHealthDashboard);

// export default router;


// healthRoutes.js
import express from 'express';
import {
  uploadMedicalReport,
  getMedicalReports,
  getMedicalReportById,
  getMedicalReportAnalysis, // New route
  updateMedicalReport,
  deleteMedicalReport,
  addHealthVitals,
  getHealthVitals,
  getHealthVitalById,
  updateHealthVitals,
  deleteHealthVitals,
  getHealthDashboard
} from '../../controller/MedicalRecordController.js';

import { upload } from '../../middleware/uploads.js';

const router = express.Router();

// Medical Reports Routes
router.post('/medical-reports', upload.array('files', 5), uploadMedicalReport);
router.get('/medical-reports', getMedicalReports);
router.get('/medical-reports/:id', getMedicalReportById);
router.get('/medical-reports/:id/analysis', getMedicalReportAnalysis); // New AI analysis route
router.put('/medical-reports/:id', upload.array('files', 5), updateMedicalReport);
router.delete('/medical-reports/:id', deleteMedicalReport);

// Health Vitals Routes
router.post('/health-vitals', addHealthVitals);
router.get('/health-vitals', getHealthVitals);
router.get('/health-vitals/:id', getHealthVitalById);
router.put('/health-vitals/:id', updateHealthVitals);
router.delete('/health-vitals/:id', deleteHealthVitals);

// Dashboard Route
router.get('/dashboard', getHealthDashboard);

export default router;
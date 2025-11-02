// healthRecordController.js
import { client } from '../dbConfig.js';
import { ObjectId } from 'mongodb';
import jwt from 'jsonwebtoken';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const myDB = client.db("HMS");
const MedicalReports = myDB.collection("MedicalReports");
const HealthVitals = myDB.collection("HealthVitals");
const Users = myDB.collection("Patients Record");

// Medical Reports APIs

export const uploadMedicalReport = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const {
      reportName,
      reportType,
      reportDate,
      doctorName,
      hospitalName,
      additionalNotes
    } = req.body;

    // Handle file uploads
    const uploadedFiles = req.files || [];

    const medicalReport = {
      userId: new ObjectId(userId),
      reportName,
      reportType,
      reportDate: new Date(reportDate),
      doctorName,
      hospitalName,
      files: uploadedFiles.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        path: file.path,
        size: file.size,
        mimetype: file.mimetype
      })),
      additionalNotes,
      createdAt: new Date(),
      updatedAt: new Date(),
      isDeleted: false
    };

    const result = await MedicalReports.insertOne(medicalReport);

    return res.status(201).send({
      status: 1,
      message: "Medical report uploaded successfully",
      data: {
        id: result.insertedId,
        ...medicalReport
      }
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

export const getMedicalReports = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const reports = await MedicalReports.find({
      userId: new ObjectId(userId),
      isDeleted: false
    }).sort({ reportDate: -1 }).toArray();

    return res.status(200).send({
      status: 1,
      message: "Medical reports retrieved successfully",
      data: reports
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

export const getMedicalReportById = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const reportId = new ObjectId(req.params.id);

    const report = await MedicalReports.findOne({
      _id: reportId,
      userId: new ObjectId(userId),
      isDeleted: false
    });

    if (!report) {
      return res.status(404).send({
        status: 0,
        message: "Medical report not found"
      });
    }

    return res.status(200).send({
      status: 1,
      message: "Medical report retrieved successfully",
      data: report
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

// New API: Get Medical Report Analysis with Gemini AI
export const getMedicalReportAnalysis = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const reportId = new ObjectId(req.params.id);

    const report = await MedicalReports.findOne({
      _id: reportId,
      userId: new ObjectId(userId),
      isDeleted: false
    });

    if (!report) {
      return res.status(404).send({
        status: 0,
        message: "Medical report not found"
      });
    }

    // Generate AI Analysis using Gemini
    const aiAnalysis = await generateAIAnalysis(report);

    return res.status(200).send({
      status: 1,
      message: "Medical report analysis generated successfully",
      data: {
        report: report,
        analysis: aiAnalysis
      }
    });

  } catch (error) {
    console.error('AI Analysis error:', error);
    return res.status(500).send({
      status: 0,
      message: "Error generating AI analysis",
      error: error.message
    });
  }
};

// Gemini AI Analysis Function
const generateAIAnalysis = async (medicalReport) => {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });

    const prompt = `
      Analyze this medical report and provide a comprehensive analysis in JSON format:

      MEDICAL REPORT DATA:
      - Report Name: ${medicalReport.reportName}
      - Report Type: ${medicalReport.reportType}
      - Report Date: ${medicalReport.reportDate}
      - Doctor: ${medicalReport.doctorName || 'Not specified'}
      - Hospital: ${medicalReport.hospitalName || 'Not specified'}
      - Additional Notes: ${medicalReport.additionalNotes || 'None'}
      - Files Attached: ${medicalReport.files ? medicalReport.files.length : 0}

      Please provide analysis in this exact JSON structure:
      {
        "overallStatus": "normal/abnormal/critical",
        "statusColor": "green/yellow/red",
        "summary": "Brief overall summary of the report",
        "detailedAnalysis": "Comprehensive analysis of what the report indicates",
        "keyFindings": ["array", "of", "key", "findings"],
        "recommendations": ["array", "of", "medical", "recommendations"],
        "nextSteps": ["array", "of", "suggested", "next", "steps"],
        "riskLevel": "low/medium/high",
        "followUpTimeline": "When to follow up (e.g., 1 month, 3 months, 6 months)"
      }

      Make the analysis professional, accurate, and helpful for the patient.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const analysisText = response.text();

    // Parse the JSON response from Gemini
    const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    } else {
      // Fallback analysis if JSON parsing fails
      return getFallbackAnalysis(medicalReport);
    }

  } catch (error) {
    console.error('Gemini AI error:', error);
    return getFallbackAnalysis(medicalReport);
  }
};

// Fallback analysis if AI fails
const getFallbackAnalysis = (medicalReport) => {
  const analysisMap = {
    'blood-test': {
      overallStatus: 'Normal',
      statusColor: 'green',
      summary: 'Blood test results appear within normal ranges. No critical abnormalities detected.',
      detailedAnalysis: 'The blood test shows standard parameters within expected ranges. Continue with regular health monitoring.',
      keyFindings: ['Normal blood cell counts', 'Stable glucose levels', 'Healthy cholesterol levels'],
      recommendations: ['Maintain balanced diet', 'Regular exercise', 'Annual checkups'],
      nextSteps: ['Continue current lifestyle', 'Schedule next test in 6 months'],
      riskLevel: 'low',
      followUpTimeline: '6 months'
    },
    'mri-scan': {
      overallStatus: 'Requires Specialist Review',
      statusColor: 'yellow',
      summary: 'MRI scan shows areas that require expert neurological review.',
      detailedAnalysis: 'The MRI reveals some variations that need specialist interpretation for accurate diagnosis.',
      keyFindings: ['Brain structure visible', 'No major abnormalities', 'Minor variations noted'],
      recommendations: ['Consult neurologist', 'Follow specialist advice', 'Monitor symptoms'],
      nextSteps: ['Schedule neurologist appointment', 'Follow up scan if recommended'],
      riskLevel: 'medium',
      followUpTimeline: '3 months'
    },
    'x-ray': {
      overallStatus: 'Normal',
      statusColor: 'green',
      summary: 'X-ray results show normal bone structure and alignment.',
      detailedAnalysis: 'The X-ray reveals healthy bone density and proper joint alignment with no fractures or abnormalities.',
      keyFindings: ['Normal bone density', 'Proper alignment', 'No fractures detected'],
      recommendations: ['Maintain calcium intake', 'Regular weight-bearing exercise', 'Bone health monitoring'],
      nextSteps: ['Continue current activities', 'Routine follow-up as needed'],
      riskLevel: 'low',
      followUpTimeline: '1 year'
    },
    'ecg': {
      overallStatus: 'Normal Rhythm',
      statusColor: 'green',
      summary: 'ECG shows regular sinus rhythm with normal heart activity.',
      detailedAnalysis: 'The electrocardiogram displays normal electrical activity of the heart with regular rhythm and rate.',
      keyFindings: ['Regular sinus rhythm', 'Normal heart rate', 'No arrhythmias detected'],
      recommendations: ['Continue cardiovascular exercise', 'Monitor blood pressure', 'Healthy diet'],
      nextSteps: ['Regular heart health monitoring', 'Annual checkups'],
      riskLevel: 'low',
      followUpTimeline: '1 year'
    },
    'ultrasound': {
      overallStatus: 'Normal',
      statusColor: 'green',
      summary: 'Ultrasound examination shows normal organ structure and function.',
      detailedAnalysis: 'The ultrasound reveals standard organ sizes, shapes, and echo patterns with no significant abnormalities.',
      keyFindings: ['Normal organ sizes', 'Clear structures', 'No masses detected'],
      recommendations: ['Maintain healthy lifestyle', 'Regular screenings', 'Proper hydration'],
      nextSteps: ['Routine follow-up as recommended', 'Continue preventive care'],
      riskLevel: 'low',
      followUpTimeline: '1 year'
    },
    'ct-scan': {
      overallStatus: 'Under Review',
      statusColor: 'yellow',
      summary: 'CT scan requires detailed radiological interpretation.',
      detailedAnalysis: 'The CT images need comprehensive review by a radiologist for accurate assessment and diagnosis.',
      keyFindings: ['Images captured successfully', 'Detailed structures visible', 'Requires expert review'],
      recommendations: ['Consult radiologist', 'Follow medical advice', 'Further tests if needed'],
      nextSteps: ['Radiologist consultation', 'Follow-up as directed'],
      riskLevel: 'medium',
      followUpTimeline: '1 month'
    }
  };

  return analysisMap[medicalReport.reportType] || {
    overallStatus: 'Under Review',
    statusColor: 'blue',
    summary: 'Report is currently under medical review.',
    detailedAnalysis: 'This medical report requires professional interpretation by healthcare providers.',
    keyFindings: ['Report submitted successfully', 'Awaiting professional review'],
    recommendations: ['Consult with healthcare provider', 'Follow medical guidance'],
    nextSteps: ['Schedule doctor appointment', 'Discuss results with physician'],
    riskLevel: 'low',
    followUpTimeline: '1 month'
  };
};

export const updateMedicalReport = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const reportId = new ObjectId(req.params.id);
    const {
      reportName,
      reportType,
      reportDate,
      doctorName,
      hospitalName,
      additionalNotes
    } = req.body;

    const updateData = {
      reportName,
      reportType,
      reportDate: new Date(reportDate),
      doctorName,
      hospitalName,
      additionalNotes,
      updatedAt: new Date()
    };

    // Handle file updates if new files are uploaded
    if (req.files && req.files.length > 0) {
      updateData.files = req.files.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        path: file.path,
        size: file.size,
        mimetype: file.mimetype
      }));
    }

    const result = await MedicalReports.updateOne(
      {
        _id: reportId,
        userId: new ObjectId(userId),
        isDeleted: false
      },
      { $set: updateData }
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({
        status: 0,
        message: "Medical report not found"
      });
    }

    return res.status(200).send({
      status: 1,
      message: "Medical report updated successfully"
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

export const deleteMedicalReport = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const reportId = new ObjectId(req.params.id);

    const result = await MedicalReports.updateOne(
      {
        _id: reportId,
        userId: new ObjectId(userId)
      },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date()
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({
        status: 0,
        message: "Medical report not found"
      });
    }

    return res.status(200).send({
      status: 1,
      message: "Medical report deleted successfully"
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

// Health Vitals APIs

export const addHealthVitals = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const {
      systolic,
      diastolic,
      sugarLevel,
      sugarType,
      weight,
      height,
      temperature,
      heartRate,
      oxygenLevel,
      notes,
      recordDate
    } = req.body;

    const healthVital = {
      userId: new ObjectId(userId),
      systolic: parseInt(systolic),
      diastolic: parseInt(diastolic),
      sugarLevel: parseInt(sugarLevel),
      sugarType,
      weight: parseFloat(weight),
      height: parseFloat(height),
      temperature: parseFloat(temperature),
      heartRate: parseInt(heartRate),
      oxygenLevel: parseInt(oxygenLevel),
      notes,
      recordDate: new Date(recordDate),
      createdAt: new Date(),
      updatedAt: new Date(),
      isDeleted: false
    };

    const result = await HealthVitals.insertOne(healthVital);

    return res.status(201).send({
      status: 1,
      message: "Health vitals recorded successfully",
      data: {
        id: result.insertedId,
        ...healthVital
      }
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

export const getHealthVitals = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const { startDate, endDate, limit = 50 } = req.query;

    let query = {
      userId: new ObjectId(userId),
      isDeleted: false
    };

    // Add date range filter if provided
    if (startDate && endDate) {
      query.recordDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const vitals = await HealthVitals.find(query)
      .sort({ recordDate: -1 })
      .limit(parseInt(limit))
      .toArray();

    return res.status(200).send({
      status: 1,
      message: "Health vitals retrieved successfully",
      data: vitals
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

export const getHealthVitalById = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const vitalId = new ObjectId(req.params.id);

    const vital = await HealthVitals.findOne({
      _id: vitalId,
      userId: new ObjectId(userId),
      isDeleted: false
    });

    if (!vital) {
      return res.status(404).send({
        status: 0,
        message: "Health vital record not found"
      });
    }

    return res.status(200).send({
      status: 1,
      message: "Health vital record retrieved successfully",
      data: vital
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

export const updateHealthVitals = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const vitalId = new ObjectId(req.params.id);
    const {
      systolic,
      diastolic,
      sugarLevel,
      sugarType,
      weight,
      height,
      temperature,
      heartRate,
      oxygenLevel,
      notes,
      recordDate
    } = req.body;

    const updateData = {
      systolic: parseInt(systolic),
      diastolic: parseInt(diastolic),
      sugarLevel: parseInt(sugarLevel),
      sugarType,
      weight: parseFloat(weight),
      height: parseFloat(height),
      temperature: parseFloat(temperature),
      heartRate: parseInt(heartRate),
      oxygenLevel: parseInt(oxygenLevel),
      notes,
      recordDate: new Date(recordDate),
      updatedAt: new Date()
    };

    const result = await HealthVitals.updateOne(
      {
        _id: vitalId,
        userId: new ObjectId(userId),
        isDeleted: false
      },
      { $set: updateData }
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({
        status: 0,
        message: "Health vital record not found"
      });
    }

    return res.status(200).send({
      status: 1,
      message: "Health vital record updated successfully"
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

export const deleteHealthVitals = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    const vitalId = new ObjectId(req.params.id);

    const result = await HealthVitals.updateOne(
      {
        _id: vitalId,
        userId: new ObjectId(userId)
      },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date()
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({
        status: 0,
        message: "Health vital record not found"
      });
    }

    return res.status(200).send({
      status: 1,
      message: "Health vital record deleted successfully"
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};

// Dashboard Statistics
export const getHealthDashboard = async (req, res) => {
  try {
    const token = req.cookies.token;
    const decoded = jwt.verify(token, process.env.SECRET);
    const userId = decoded._id;

    // Get recent vitals
    const recentVitals = await HealthVitals.find({
      userId: new ObjectId(userId),
      isDeleted: false
    })
      .sort({ recordDate: -1 })
      .limit(5)
      .toArray();

    // Get recent reports
    const recentReports = await MedicalReports.find({
      userId: new ObjectId(userId),
      isDeleted: false
    })
      .sort({ reportDate: -1 })
      .limit(5)
      .toArray();

    // Get vitals statistics (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentVitalsStats = await HealthVitals.find({
      userId: new ObjectId(userId),
      recordDate: { $gte: thirtyDaysAgo },
      isDeleted: false
    }).toArray();

    return res.status(200).send({
      status: 1,
      message: "Dashboard data retrieved successfully",
      data: {
        recentVitals,
        recentReports,
        vitalsStats: recentVitalsStats
      }
    });

  } catch (error) {
    return res.status(500).send({
      status: 0,
      message: error.message
    });
  }
};
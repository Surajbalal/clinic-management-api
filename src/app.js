import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { globalLimiter } from './middleware/rateLimit.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import doctorRoutes from './routes/doctor.routes.js';
import patientRoutes from './routes/patient.routes.js';
import appointmentRoutes from './routes/appointment.routes.js';
import noteRoutes from './routes/note.routes.js';
import reportRoutes from './routes/report.routes.js';

const app = express();

// Trust the single Nginx reverse proxy hop so req.ip reflects the real client IP
// from X-Forwarded-For without triggering permissive trust-proxy warnings.
app.set('trust proxy', 1);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api', globalLimiter);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/reports', reportRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;

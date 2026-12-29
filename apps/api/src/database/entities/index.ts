import { Bookmark, Download, PaperView } from './activity.js';
import { AuthToken, Permission, Role, Session, User, UserProfile } from './identity.js';
import { MarkingScheme, Paper, PaperFile } from './papers.js';
import { AuditLog, SystemSetting } from './system.js';
import {
  Category,
  Curriculum,
  EducationalBoard,
  Examination,
  ExaminationYear,
  Grade,
  Subject,
} from './taxonomy.js';

export * from './activity.js';
export * from './identity.js';
export * from './papers.js';
export * from './system.js';
export * from './taxonomy.js';

export const entities = [
  Permission,
  Role,
  User,
  UserProfile,
  Session,
  AuthToken,
  Subject,
  Category,
  Grade,
  EducationalBoard,
  Curriculum,
  Examination,
  ExaminationYear,
  Paper,
  PaperFile,
  MarkingScheme,
  Bookmark,
  PaperView,
  Download,
  AuditLog,
  SystemSetting,
];

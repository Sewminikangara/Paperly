import type {
  AdminPaperDetail,
  AdminPaperSummary,
  PaperFileInfo,
  PaperSummary,
  Ref,
} from '@paperly/shared';
import type { Paper, PaperFile } from '../../database/entities/index.js';

const ref = ({ id, name, slug }: Ref): Ref => ({ id, name, slug });
const iso = (date: Date | null) => date?.toISOString() ?? null;

export function toSummary(paper: Paper): PaperSummary {
  return {
    id: paper.id,
    slug: paper.slug,
    title: paper.title,
    paperCode: paper.paperCode,
    language: paper.language,
    subject: ref(paper.subject),
    grade: ref(paper.grade),
    board: ref(paper.board),
    curriculum: ref(paper.curriculum),
    examination: ref(paper.examination),
    category: ref(paper.category),
    year: paper.examinationYear.year,
    session: paper.examinationYear.session,
    hasMarkingScheme: Boolean(paper.markingScheme?.releasedAt),
    publishedAt: iso(paper.publishedAt),
  };
}

export function toFileInfo(file: PaperFile): PaperFileInfo {
  return {
    id: file.id,
    kind: file.kind,
    originalName: file.originalName,
    size: file.size,
    sha256: file.sha256,
    scanStatus: file.scanStatus,
    uploadedBy: file.uploadedBy?.profile.displayName ?? null,
    createdAt: file.createdAt.toISOString(),
  };
}

export function toAdminSummary(paper: Paper): AdminPaperSummary {
  return {
    ...toSummary(paper),
    status: paper.status,
    reviewStatus: paper.reviewStatus,
    visibility: paper.visibility,
    updatedAt: paper.updatedAt.toISOString(),
    uploadedBy: { id: paper.uploadedBy.id, displayName: paper.uploadedBy.profile.displayName },
  };
}

export function toAdminDetail(paper: Paper): AdminPaperDetail {
  return {
    ...toAdminSummary(paper),
    description: paper.description,
    examinationYearId: paper.examinationYearId,
    version: paper.version,
    reviewNotes: paper.reviewNotes,
    reviewedBy: paper.reviewedBy?.profile.displayName ?? null,
    reviewedAt: iso(paper.reviewedAt),
    files: paper.files.map(toFileInfo),
    markingSchemeReleased: Boolean(paper.markingScheme?.releasedAt),
  };
}

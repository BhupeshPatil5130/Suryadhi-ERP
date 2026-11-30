import prisma from '../../config/database';
import { AppError } from '../../middleware/errorHandler';
import { UploadDocumentInput, VerifyDocumentInput } from './schema';

export class StudentService {
  private async assertStudentInSchool(studentId: string, schoolId?: string) {
    if (!schoolId) return;
    const exists = await prisma.student.findFirst({
      where: {
        id: studentId,
        OR: [
          { admissions: { some: { schoolId, deletedAt: null } } },
          { enquiries: { some: { schoolId, deletedAt: null } } },
        ],
      },
      select: { id: true },
    });
    if (!exists) {
      throw new AppError('Student not found or access denied for this school', 404);
    }
  }

  async uploadDocument(data: UploadDocumentInput, schoolId?: string) {
    await this.assertStudentInSchool(data.studentId, schoolId);
    return prisma.studentDocument.create({
      data: {
        studentId: data.studentId,
        documentType: data.documentType,
        fileUrl: data.fileUrl,
      },
    });
  }

  async getDocuments(studentId: string, schoolId?: string) {
    await this.assertStudentInSchool(studentId, schoolId);
    return prisma.studentDocument.findMany({
      where: { studentId },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  async verifyDocument(documentId: string, data: VerifyDocumentInput, schoolId?: string) {
    const doc = await prisma.studentDocument.findUnique({ where: { id: documentId } });
    if (!doc) {
      throw new AppError('Document not found', 404);
    }
    await this.assertStudentInSchool(doc.studentId, schoolId);
    return prisma.studentDocument.update({
      where: { id: documentId },
      data: { verified: data.verified },
    });
  }

  async getStudentProfile(studentId: string, schoolId?: string) {
    await this.assertStudentInSchool(studentId, schoolId);
    return prisma.student.findUnique({
      where: { id: studentId },
      include: {
        parent: true,
        admissions: {
          include: { program: true, batch: true },
        },
        documents: true,
      },
    });
  }
}

export const studentService = new StudentService();

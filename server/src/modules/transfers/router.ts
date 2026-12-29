import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../../config/database';
import { authenticate, authorize, schoolScope } from '../../middleware';

const router = Router();
router.use(authenticate);
router.use(schoolScope);

// GET /api/transfers/in - Get all incoming transfer students
router.get('/in', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schoolId = req.user!.schoolId!;
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true, code: true, city: true },
    });
    const schoolName = school?.name || 'SK-Dhule-Deopur';

    // Find transfers where destination is this school
    const transfers = await prisma.transferOutRequest.findMany({
      where: {
        OR: [
          { toSchoolName: { contains: schoolName, mode: 'insensitive' } },
          { toSchoolName: { contains: school?.code || '', mode: 'insensitive' } },
          { toSchoolName: { contains: 'Dhule', mode: 'insensitive' } },
        ],
      },
      include: {
        admission: {
          include: {
            student: { select: { firstName: true, lastName: true, uin: true, dateOfBirth: true } },
            program: { select: { name: true, shortName: true } },
            school: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const mapped = transfers.map((t: any) => ({
      id: t.id,
      studentName: `${t.admission?.student?.firstName || ''} ${t.admission?.student?.lastName || ''}`.trim() || 'N/A',
      uin: t.admission?.student?.uin,
      fromSchool: t.fromSchoolName || t.admission?.school?.name || 'N/A',
      toSchool: t.toSchoolName || schoolName,
      programName: t.admission?.program?.name || 'N/A',
      transferInDate: t.transferDate ? new Date(t.transferDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : '—',
      status: t.status,
    }));

    res.json({ success: true, data: mapped, total: mapped.length });
  } catch (error) { next(error); }
});

// GET /api/transfers/out - Get all outgoing transfer students
router.get('/out', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schoolId = req.user!.schoolId!;
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true, code: true },
    });
    const schoolName = school?.name || 'SK-Dhule-Deopur';

    const transfers = await prisma.transferOutRequest.findMany({
      where: { admission: { schoolId } },
      include: {
        admission: {
          include: {
            student: { select: { firstName: true, lastName: true, uin: true, dateOfBirth: true } },
            program: { select: { name: true, shortName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const mapped = transfers.map((t: any) => ({
      id: t.id,
      studentName: `${t.admission?.student?.firstName || ''} ${t.admission?.student?.lastName || ''}`.trim() || 'N/A',
      uin: t.admission?.student?.uin,
      fromSchool: t.fromSchoolName || schoolName,
      toSchool: t.toSchoolName,
      programName: t.admission?.program?.name || 'N/A',
      transferInDate: t.transferDate ? new Date(t.transferDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : '—',
      status: t.status,
    }));

    res.json({ success: true, data: mapped, total: mapped.length });
  } catch (error) { next(error); }
});

// GET /api/transfers/requests - Get all transfer requests for this school
router.get('/requests', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schoolId = req.user!.schoolId!;
    const { status } = req.query;

    const where: any = { admission: { schoolId } };
    if (status) where.status = status;

    const transfers = await prisma.transferOutRequest.findMany({
      where,
      include: {
        admission: {
          include: {
            student: { select: { firstName: true, lastName: true, uin: true, dateOfBirth: true } },
            program: { select: { name: true, shortName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: transfers, total: transfers.length });
  } catch (error) { next(error); }
});

// POST /api/transfers/request - Create transfer out request
router.post('/request', authorize('SUPER_ADMIN', 'SCHOOL_ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { admissionId, toSchoolName, reason, transferDate } = req.body;
    const schoolId = req.user!.schoolId!;

    if (!admissionId || !toSchoolName) {
      res.status(400).json({ success: false, error: 'admissionId and toSchoolName are required' });
      return;
    }

    const admission = await prisma.admission.findFirst({
      where: { id: admissionId, schoolId, status: 'ACTIVE', deletedAt: null },
      include: { student: true, school: { select: { name: true } } },
    });

    if (!admission) {
      res.status(404).json({ success: false, error: 'Active admission not found' });
      return;
    }

    // Create transfer request in PENDING state without prematurely marking the student as transferred
    const transfer = await prisma.transferOutRequest.create({
      data: {
        admissionId,
        fromSchoolName: admission.school?.name || 'Current School',
        toSchoolName,
        reason: reason || null,
        transferDate: transferDate ? new Date(transferDate) : new Date(),
        status: 'PENDING',
      },
    });

    res.json({ success: true, data: transfer });
  } catch (error) { next(error); }
});

// PUT /api/transfers/:id/status - Approve/Reject/Update transfer status (with school ownership check)
router.put('/:id/status', authorize('SUPER_ADMIN', 'SCHOOL_ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const status = String(req.body.status || '').toUpperCase();
    const allowedStatuses = ['PENDING', 'REQUESTED', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED'];
    if (!allowedStatuses.includes(status)) {
      res.status(400).json({ success: false, error: `Invalid transfer status. Allowed: ${allowedStatuses.join(', ')}` });
      return;
    }

    const schoolId = req.user!.schoolId;

    const existing = await prisma.transferOutRequest.findFirst({
      where: {
        id,
        ...(req.user!.role !== 'SUPER_ADMIN' && schoolId ? { admission: { schoolId } } : {}),
      },
    });

    if (!existing) {
      res.status(404).json({ success: false, error: 'Transfer request not found' });
      return;
    }

    const transfer = await prisma.$transaction(async (tx: any) => {
      const updated = await tx.transferOutRequest.update({
        where: { id },
        data: { status },
      });

      if (status === 'APPROVED' || status === 'COMPLETED') {
        await tx.admission.update({
          where: { id: existing.admissionId },
          data: { status: 'TRANSFERRED_OUT' },
        });
      } else if (status === 'REJECTED' || status === 'CANCELLED' || status === 'PENDING' || status === 'REQUESTED') {
        await tx.admission.update({
          where: { id: existing.admissionId },
          data: { status: 'ACTIVE' },
        });
      }

      return updated;
    });

    res.json({ success: true, data: transfer });
  } catch (error) { next(error); }
});

export default router;
